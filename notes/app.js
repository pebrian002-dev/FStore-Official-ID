import { supabase } from './supabase.js';

// Token tautan dibuat dengan generator acak kriptografis.
function generateToken() {
    const bytes = new Uint8Array(18);
    crypto.getRandomValues(bytes);
    return bytesToBase64Url(bytes);
}

function bytesToBase64Url(bytes) {
    let binary = '';
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function bytesToBase64(bytes) {
    let binary = '';
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary);
}

// Catatan berpassword dienkripsi di browser sebelum dikirim ke Supabase.
// Password tidak pernah disimpan, dan server hanya menerima ciphertext.
async function encryptNote(title, content, password) {
    const encoder = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        'PBKDF2',
        false,
        ['deriveKey']
    );
    const key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt']
    );
    const plaintext = encoder.encode(JSON.stringify({ title, content }));
    const ciphertext = new Uint8Array(
        await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext)
    );
    return 'ENC1:' + JSON.stringify({
        v: 1,
        salt: bytesToBase64(salt),
        iv: bytesToBase64(iv),
        data: bytesToBase64(ciphertext)
    });
}


// --- Alur baru: coba simpan ke server (batas 8 detik), bila server tidak
// merespons catatan tetap bisa dibagikan lewat link yang membawa isinya
// sendiri di bagian # (tidak terkirim ke server), seperti Privnote.
const $ = (id) => document.getElementById(id);
const statusMsg = $('statusMsg');

function setStatus(text) { statusMsg.textContent = text || ''; }

async function compressText(text) {
    if (!window.CompressionStream) return null;
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function buildEmbeddedLink(title, content, password) {
    let mode, payload;
    if (password) {
        mode = 'e';
        payload = await encryptNote(title, content, password);
    } else {
        mode = 'p';
        payload = JSON.stringify({ title, content });
    }
    const compressed = await compressText(payload);
    const encoded = compressed
        ? 'z.' + bytesToBase64Url(compressed)
        : 'r.' + bytesToBase64Url(new TextEncoder().encode(payload));
    return new URL(`view.html#n=${mode}.${encoded}`, window.location.href).href;
}

function withTimeout(promise, ms) {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))
    ]);
}

// Draf otomatis + hitung karakter
const draftKey = 'fstore_notes_draft';
try {
    const draft = JSON.parse(localStorage.getItem(draftKey) || 'null');
    if (draft) { $('title').value = draft.title || ''; $('content').value = draft.content || ''; }
} catch (e) {}
function refreshCount() { $('charCount').textContent = $('content').value.length; }
['title', 'content'].forEach((id) => $(id).addEventListener('input', () => {
    refreshCount();
    localStorage.setItem(draftKey, JSON.stringify({ title: $('title').value, content: $('content').value }));
}));
refreshCount();

$('togglePw').addEventListener('click', () => {
    const input = $('password');
    input.type = input.type === 'password' ? 'text' : 'password';
    $('togglePw').textContent = input.type === 'password' ? 'Lihat' : 'Sembunyi';
});

$('saveBtn').addEventListener('click', async () => {
    const title = $('title').value.trim() || 'Catatan tanpa judul';
    const content = $('content').value;
    const password = $('password').value || null;
    if (!content.trim()) {
        setStatus('Isi catatan masih kosong. Tulis dulu isinya, lalu buat link.');
        $('content').focus();
        return;
    }
    const btn = $('saveBtn');
    btn.disabled = true;
    btn.innerText = 'Membuat link…';
    setStatus('');
    let shareUrl = null;
    let embedded = false;
    try {
        const token = generateToken();
        const storedContent = password ? await encryptNote(title, content, password) : content;
        const storedTitle = password ? 'Catatan terenkripsi' : title;
        const { error } = await withTimeout(
            supabase.from('notes').insert([{ token, title: storedTitle, content: storedContent, password: null }]),
            8000
        );
        if (error) throw error;
        shareUrl = new URL(`view.html?token=${encodeURIComponent(token)}`, window.location.href).href;
    } catch (error) {
        console.warn('Server catatan tidak merespons, memakai link mandiri.', error);
        shareUrl = await buildEmbeddedLink(title, content, password);
        embedded = true;
    } finally {
        btn.disabled = false;
        btn.innerText = 'Buat Link Catatan';
    }
    $('resultBox').classList.remove('hidden');
    $('shortenBtn').textContent = 'Perpendek Link'; $('shortenBtn').disabled = false;
    $('shareLink').value = shareUrl;
    $('openLink').href = shareUrl;
    $('waLink').href = 'https://wa.me/?text=' + encodeURIComponent(shareUrl);
    $('linkNote').textContent = embedded
        ? 'Server catatan sedang tidak merespons, jadi isi catatan dibawa langsung di dalam link ini. Link tetap bisa dibuka penerima seperti biasa' + (shareUrl.length > 6000 ? ', tetapi linknya panjang karena catatannya panjang — sebagian aplikasi chat bisa memotongnya.' : '.')
        : (password ? 'Catatan terkunci password. Kirim passwordnya lewat jalur lain, jangan bersama link.' : 'Siapa pun yang punya link ini bisa membaca catatannya.');
    $('resultBox').scrollIntoView({ behavior: 'smooth', block: 'center' });
    localStorage.removeItem(draftKey);
});

$('copyBtn').addEventListener('click', async () => {
    const linkInput = $('shareLink');
    linkInput.select();
    try { await navigator.clipboard.writeText(linkInput.value); }
    catch (e) { document.execCommand('copy'); }
    $('copyBtn').textContent = 'Link Tersalin';
    setTimeout(() => { $('copyBtn').textContent = 'Salin Link'; }, 2000);
});

$('newNoteBtn').addEventListener('click', () => {
    $('title').value = ''; $('content').value = ''; $('password').value = '';
    $('resultBox').classList.add('hidden');
    setStatus(''); refreshCount();
    localStorage.removeItem(draftKey);
    $('content').focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

$('shortenBtn').addEventListener('click', async () => {
    const longUrl = $('shareLink').value;
    if (!longUrl || longUrl.length < 60) { setStatus('Link ini sudah pendek.'); return; }
    const btn = $('shortenBtn');
    btn.disabled = true; btn.textContent = 'Memperpendek…';
    let shortUrl = null;
    // 1) Shortlink domain sendiri lewat Supabase: fstore.web.id/s/xxxxxx
    for (let attempt = 0; attempt < 3 && !shortUrl; attempt++) {
        const code = generateToken().slice(0, 6);
        try {
            const { error } = await withTimeout(
                supabase.from('shortlinks').insert([{ code, url: longUrl }]), 8000);
            if (!error) shortUrl = new URL('../s/' + code, window.location.href).href;
        } catch (e) { break; }
    }
    // 2) Cadangan layanan pihak ketiga bila server sendiri tidak merespons
    if (!shortUrl) {
        try {
            const res = await withTimeout(fetch('https://shrtr.top/api/v1/shorten', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: longUrl })
            }), 10000);
            const data = await res.json();
            shortUrl = data.short_url || null;
        } catch (e) {}
    }
    btn.disabled = false;
    if (shortUrl) {
        $('shareLink').value = shortUrl;
        $('openLink').href = shortUrl;
        $('waLink').href = 'https://wa.me/?text=' + encodeURIComponent(shortUrl);
        btn.textContent = 'Link Sudah Pendek';
        $('linkNote').textContent = shortUrl.includes('fstore.web.id/s/')
            ? 'Link pendek domain Anda sendiri. Siapa pun yang punya link ini bisa membuka catatannya.'
            : 'Link diperpendek lewat layanan shortlink pihak ketiga, yang menyimpan alamat tujuan link ini. Untuk catatan sensitif, gunakan password dan kirim passwordnya lewat jalur lain.';
    } else {
        btn.textContent = 'Perpendek Link';
        setStatus('Layanan perpendek link sedang tidak merespons. Link panjang tetap bisa dibagikan.');
    }
});
