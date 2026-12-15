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

async function fetchNote() {
    if (!token) {
        showError('Token tidak ditemukan di URL.');
        return;
    }

    const { data, error } = await supabase
        .from('notes')
        .select('token,title,content,password')
        .eq('token', token)
        .single();

    if (error || !data) {
        showError('Catatan tidak ditemukan atau sudah dihapus.');
        return;
    }

    noteData = data;

    if (isEncrypted(noteData) || noteData.password) {
        document.getElementById('passwordSection').classList.remove('hidden');
        document.getElementById('viewPassword').focus();
    } else {
        displayNote(noteData.title, noteData.content);
    }
}

function isEncrypted(note) {
    return typeof note.content === 'string' && note.content.startsWith('ENC1:');
}

function displayNote(title, content) {
    document.getElementById('passwordSection').classList.add('hidden');
    document.getElementById('noteSection').classList.remove('hidden');
    document.getElementById('noteTitle').innerText = title;
    document.getElementById('noteContent').innerText = content;
}

function showError(message) {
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
            displayNote(decrypted.title, decrypted.content);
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
