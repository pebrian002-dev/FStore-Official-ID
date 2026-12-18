import { supabase } from './supabase.js';

// Ambil token dari URL (misal: view.html?token=...)
const urlParams = new URLSearchParams(window.location.search);
const token = urlParams.get('token');

let noteData = null;

function base64ToBytes(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

async function decryptNote(storedContent, password) {
    const payload = JSON.parse(storedContent.slice('ENC1:'.length));
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        'PBKDF2',
        false,
        ['deriveKey']
    );
    const key = await crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: base64ToBytes(payload.salt),
            iterations: 210000,
            hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt']
    );
    const plaintext = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: base64ToBytes(payload.iv) },
        key,
        base64ToBytes(payload.data)
    );
    return JSON.parse(new TextDecoder().decode(plaintext));
}

async function decompressBytes(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new TextDecoder().decode(await new Response(stream).arrayBuffer());
}

function base64UrlToBytes(text) {
    const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
    return base64ToBytes(base64 + '='.repeat((4 - base64.length % 4) % 4));
}


function metaBlocked(meta) {
    if (!meta) return false;
    if (meta.exp && Date.now() > meta.exp) { showError('Catatan ini sudah kedaluwarsa dan tidak dapat dibuka lagi.'); return true; }
    if (meta.burn) {
        const key = 'fstore-burn-' + (token || location.hash.slice(0, 64));
        if (localStorage.getItem(key)) { showError('Catatan ini sudah hangus setelah dibaca.'); return true; }
        localStorage.setItem(key, '1');
    }
    return false;
}

async function fetchEmbeddedNote() {
    const match = window.location.hash.match(/^#n=([pe])\.([zr])\.(.+)$/);
    if (!match) return false;
    try {
        const bytes = base64UrlToBytes(match[3]);
        const payload = match[2] === 'z'
            ? await decompressBytes(bytes)
            : new TextDecoder().decode(bytes);
        if (match[1] === 'e') {
            noteData = { title: 'Catatan terenkripsi', content: payload, password: null };
            document.getElementById('loadingSection').classList.add('hidden');
            document.getElementById('passwordSection').classList.remove('hidden');
            document.getElementById('viewPassword').focus();
        } else {
            const note = JSON.parse(payload);
            if (!metaBlocked(note.meta)) displayNote(note.title || 'Catatan tanpa judul', note.content || '');
        }
    } catch (e) {
        showError('Link catatan ini rusak atau terpotong. Minta pengirim mengirim ulang link lengkapnya.');
    }
    return true;
}

async function fetchNote() {
    if (await fetchEmbeddedNote()) return;
    if (!token) {
        showError('Link catatan tidak lengkap. Minta pengirim mengirim ulang linknya.');
        return;
    }

    let data = null, error = null;
    try {
        const result = await Promise.race([
            supabase.rpc('get_note', { p_token: token }).single(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 10000))
        ]);
        data = result.data; error = result.error;
    } catch (e) { error = e; }

    if (error || !data) {
        showError('Catatan tidak ditemukan, sudah dihapus, atau server sedang tidak merespons. Coba muat ulang halaman ini.');
        return;
    }

    noteData = data;

    document.getElementById('loadingSection').classList.add('hidden');
    if (isEncrypted(noteData) || noteData.password) {
        document.getElementById('passwordSection').classList.remove('hidden');
        document.getElementById('viewPassword').focus();
    } else {
        if (typeof noteData.content === 'string' && noteData.content.startsWith('META1:')) {
            const wrapped = JSON.parse(noteData.content.slice(6));
            if (!metaBlocked(wrapped.meta)) displayNote(noteData.title, wrapped.content);
        } else displayNote(noteData.title, noteData.content);
    }
}

function isEncrypted(note) {
    return typeof note.content === 'string' && note.content.startsWith('ENC1:');
}

function displayNote(title, content) {
    document.getElementById('loadingSection').classList.add('hidden');
    document.getElementById('passwordSection').classList.add('hidden');
    document.getElementById('noteSection').classList.remove('hidden');
    document.getElementById('noteTitle').innerText = title;
    document.getElementById('noteContent').innerText = content;
}

function showError(message) {
    document.getElementById('loadingSection').classList.add('hidden');
    document.getElementById('passwordSection').classList.add('hidden');
    document.getElementById('noteSection').classList.remove('hidden');
    document.getElementById('noteTitle').innerText = message;
    document.getElementById('noteContent').innerText = '';
}

async function unlockNote() {
    const inputPass = document.getElementById('viewPassword').value;
    const errorMsg = document.getElementById('errorMsg');
    errorMsg.innerText = '';

    if (isEncrypted(noteData)) {
        try {
            const decrypted = await decryptNote(noteData.content, inputPass);
            if (!metaBlocked(decrypted.meta)) displayNote(decrypted.title, decrypted.content);
        } catch (e) {
            errorMsg.innerText = 'Password salah!';
        }
        return;
    }

    // Kompatibilitas catatan lama. Format lama menyimpan password apa adanya,
    // jadi catatan lama sebaiknya dihapus dan dibuat ulang dengan format baru.
    if (inputPass === noteData.password) {
        displayNote(noteData.title, noteData.content);
    } else {
        errorMsg.innerText = 'Password salah!';
    }
}

document.getElementById('unlockBtn')?.addEventListener('click', unlockNote);
document.getElementById('viewPassword')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') unlockNote();
});

fetchNote();

document.getElementById('toggleViewPw')?.addEventListener('click', () => {
    const input = document.getElementById('viewPassword');
    input.type = input.type === 'password' ? 'text' : 'password';
    document.getElementById('toggleViewPw').textContent = input.type === 'password' ? 'Lihat' : 'Sembunyi';
});
document.getElementById('copyContentBtn')?.addEventListener('click', async () => {
    const text = document.getElementById('noteContent').innerText;
    try { await navigator.clipboard.writeText(text); } catch (e) {}
    document.getElementById('copyStatus').textContent = 'Isi catatan tersalin.';
});
