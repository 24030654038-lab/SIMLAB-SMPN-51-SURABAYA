const AUTH_DB = 'laboratorium-ipa-db';
const AUTH_VERSION = 2;
const AUTH_STORE = 'users';
const SESSION_KEY = 'laboratorium-ipa-session';
function openAuthDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(AUTH_DB, AUTH_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('peminjaman')) { const loans = db.createObjectStore('peminjaman', { keyPath: 'id', autoIncrement: true }); loans.createIndex('jenis', 'jenis', { unique: false }); }
      if (!db.objectStoreNames.contains(AUTH_STORE)) db.createObjectStore(AUTH_STORE, { keyPath: 'email' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function accountGet(db, key) {
  return new Promise((resolve, reject) => { const req = db.transaction(AUTH_STORE, 'readonly').objectStore(AUTH_STORE).get(key); req.onsuccess = () => resolve(req.result || null); req.onerror = () => reject(req.error); });
}
function accountDelete(db, key) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(AUTH_STORE, 'readwrite');
    transaction.objectStore(AUTH_STORE).delete(key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}function accountAdd(db, value) {
  return new Promise((resolve, reject) => { const tx = db.transaction(AUTH_STORE, 'readwrite'); tx.objectStore(AUTH_STORE).add(value); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
}
async function passwordHash(value, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(value), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 180000, hash: 'SHA-256' }, key, 256));
}
function sameHash(a, b) { if (a.length !== b.length) return false; let diff = 0; for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]; return diff === 0; }
function feedback(message, error = false) { const el = document.querySelector('#auth-feedback'); el.hidden = false; el.textContent = message; el.classList.toggle('error', error); }
async function ensureAccount(db, username, name, role, password) {
  if (await accountGet(db, username)) return;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  await accountAdd(db, { email: username, nama: name, role, salt, hash: await passwordHash(password, salt) });
}
document.addEventListener('DOMContentLoaded', async () => {
  const form = document.querySelector('#login-form');
  let db;
  try {
    db = await openAuthDb();
    await ensureAccount(db, 'guru1', 'Guru 1', 'admin', '1234');
    await accountDelete(db, 'murid1');
  } catch { feedback('Database akun tidak tersedia. Buka situs melalui browser modern.', true); return; }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(form);
    const username = data.get('identifier').trim().toLocaleLowerCase('id');
    if (username !== 'guru1') { feedback('Akun murid tidak diperlukan. Hanya akun guru1 yang dapat masuk sebagai admin.', true); return; }
    const account = await accountGet(db, username);
    if (!account) { feedback('Akun tidak ditemukan.', true); return; }
    const savedHash = account.hash || account.passwordHash;
    if (!savedHash || !sameHash(await passwordHash(data.get('password'), account.salt), savedHash)) { feedback('Kata sandi tidak sesuai.', true); return; }
    const role = username === 'guru1' ? 'admin' : (account.role || 'murid');
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ email: account.email, nama: account.nama, role }));
    window.location.assign(role === 'admin' ? 'dashboard.html' : 'index.html');
  });
});
