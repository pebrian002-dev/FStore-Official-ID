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

document.getElementById('saveBtn').addEventListener('click', async () => {
    const title = document.getElementById('title').value.trim();
    const content = document.getElementById('content').value;
    const password = document.getElementById('password').value || null;

    if (!title || !content.trim()) {
        alert('Judul dan isi catatan tidak boleh kosong!');
        return;
    }

    const btn = document.getElementById('saveBtn');
    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    try {
        const token = generateToken();
        const storedContent = password
            ? await encryptNote(title, content, password)
            : content;
        const storedTitle = password ? 'Catatan terenkripsi' : title;

        const { error } = await supabase
            .from('notes')
            .insert([{ token, title: storedTitle, content: storedContent, password: null }]);

        if (error) throw error;

        const shareUrl = new URL(
            `view.html?token=${encodeURIComponent(token)}`,
            window.location.href
        ).href;
        document.getElementById('resultBox').classList.remove('hidden');
        document.getElementById('shareLink').value = shareUrl;

        document.getElementById('title').value = '';
        document.getElementById('content').value = '';
        document.getElementById('password').value = '';
    } catch (error) {
        console.error(error);
        alert('Gagal menyimpan catatan: ' + error.message);
    } finally {
        btn.disabled = false;
        btn.innerText = 'Simpan & Dapatkan Link';
    }
});

document.getElementById('copyBtn').addEventListener('click', async () => {
    const linkInput = document.getElementById('shareLink');
    linkInput.select();
    try {
        await navigator.clipboard.writeText(linkInput.value);
    } catch (e) {
        document.execCommand('copy');
    }
    alert('Link berhasil disalin!');
});
