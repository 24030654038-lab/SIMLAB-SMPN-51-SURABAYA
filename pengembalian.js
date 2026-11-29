const RETURN_DB = 'laboratorium-ipa-db';
const RETURN_VERSION = 2;
function openReturnDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(RETURN_DB, RETURN_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('peminjaman')) { const loans = db.createObjectStore('peminjaman', { keyPath: 'id', autoIncrement: true }); loans.createIndex('jenis', 'jenis', { unique: false }); }
      if (!db.objectStoreNames.contains('users')) db.createObjectStore('users', { keyPath: 'email' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function getApprovedEquipment(db) {
  return new Promise((resolve, reject) => {
    const request = db.transaction('peminjaman', 'readonly').objectStore('peminjaman').getAll();
    request.onsuccess = () => resolve(request.result.filter(item => item.jenis === 'alat' && item.status === 'disetujui').sort((a, b) => b.dibuat - a.dibuat));
    request.onerror = () => reject(request.error);
  });
}
function saveReturn(db, id, condition, note) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('peminjaman', 'readwrite');
    const store = transaction.objectStore('peminjaman');
    const request = store.get(id);
    request.onsuccess = () => {
      const loan = request.result;
      if (!loan || loan.jenis !== 'alat' || loan.status !== 'disetujui') { transaction.abort(); reject(new Error('Peminjaman yang disetujui tidak ditemukan.')); return; }
      loan.pengembalian = { dikembalikan: true, kondisi: condition, keterangan: condition === 'rusak' ? note : '', tanggal: new Date().toISOString(), dibuat: Date.now() };
      store.put(loan);
    };
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Pengembalian dibatalkan.'));
  });
}
function appendReturnText(parent, tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value; parent.append(element); return element;
}
function formatReturnDate(value) {
  const [year, month, day] = String(value || '').split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : value;
}
function renderReturns(records) {
  const list = document.querySelector('#return-list'); list.replaceChildren();
  if (!records.length) { appendReturnText(list, 'p', 'records-empty', 'Belum ada peminjaman alat yang disetujui.'); return; }
  records.forEach(loan => {
    const card = document.createElement('article'); card.className = 'return-card';
    const top = document.createElement('div'); top.className = 'return-card-top';
    appendReturnText(top, 'h2', '', loan.nama); appendReturnText(top, 'span', 'record-class', 'Kelas ' + loan.kelas); card.append(top);
    appendReturnText(card, 'p', 'record-schedule', 'Tanggal Penggunaan: ' + formatReturnDate(loan.tanggal));
    appendReturnText(card, 'p', 'record-time', 'Waktu: ' + loan.waktu);
    const tools = Array.isArray(loan.alatList) && loan.alatList.length ? loan.alatList.map(item => item.nama + ' (' + item.jumlah + ' unit)').join(', ') : (loan.alat ? loan.alat + (loan.jumlah ? ' (' + loan.jumlah + ' unit)' : '') : 'Alat tidak tercatat');
    appendReturnText(card, 'p', 'record-tools', 'Alat: ' + tools);
    appendReturnText(card, 'p', 'record-purpose', loan.keperluan);
    if (loan.pengembalian?.dikembalikan) {
      const rawCondition = String(loan.pengembalian.kondisi || '').trim();
      const condition = rawCondition ? rawCondition.charAt(0).toLocaleUpperCase('id') + rawCondition.slice(1) : 'Tidak dicatat';
      appendReturnText(card, 'p', 'return-status returned', 'Sudah dikembalikan · Kondisi: ' + condition);
      if (rawCondition.toLocaleLowerCase('id') === 'rusak' && loan.pengembalian.keterangan) appendReturnText(card, 'p', 'return-note-text', 'Keterangan: ' + loan.pengembalian.keterangan);
    } else {
      appendReturnText(card, 'p', 'return-status not-returned', 'Belum dikembalikan');
      const form = document.createElement('form'); form.className = 'return-form'; form.dataset.loanId = loan.id;
      const label = document.createElement('label'); label.textContent = 'Kondisi alat saat dikembalikan';
      const conditionInput = document.createElement('input'); conditionInput.name = 'kondisi'; conditionInput.type = 'text'; conditionInput.required = true; conditionInput.maxLength = 30; conditionInput.placeholder = 'Contoh: Baik atau Rusak'; label.append(conditionInput);
      const noteLabel = document.createElement('label'); noteLabel.className = 'return-note-field'; noteLabel.textContent = 'Keterangan Kerusakan'; noteLabel.hidden = true;
      const note = document.createElement('textarea'); note.name = 'keterangan'; note.rows = 3; note.maxLength = 500; note.placeholder = 'Jelaskan kondisi atau kerusakan alat'; noteLabel.append(note);
      conditionInput.addEventListener('input', () => { const damaged = conditionInput.value.trim().toLocaleLowerCase('id') === 'rusak'; noteLabel.hidden = !damaged; note.required = damaged; if (!damaged) note.value = ''; });
      const submit = document.createElement('button'); submit.type = 'submit'; submit.className = 'btn'; submit.textContent = 'Konfirmasi Pengembalian';
      form.append(label, noteLabel, submit); card.append(form);
    }
    list.append(card);
  });
}
document.addEventListener('DOMContentLoaded', async () => {
  const list = document.querySelector('#return-list');
  async function load() {
    try { const db = await openReturnDb(); renderReturns(await getApprovedEquipment(db)); db.close(); }
    catch (error) { console.error('Data pengembalian gagal dimuat:', error); list.innerHTML = '<p class="records-empty">Database peminjaman belum tersedia.</p>'; }
  }
  list.addEventListener('submit', async event => {
    const form = event.target.closest('.return-form'); if (!form) return;
    event.preventDefault(); if (!form.reportValidity()) return;
    const button = form.querySelector('button[type="submit"]'); button.disabled = true;
    const data = new FormData(form);
    try { const db = await openReturnDb(); await saveReturn(db, Number(form.dataset.loanId), data.get('kondisi').trim().toLocaleLowerCase('id'), data.get('keterangan').trim()); db.close(); await load(); }
    catch (error) { console.error('Pengembalian gagal disimpan:', error); button.disabled = false; alert('Pengembalian gagal disimpan. Silakan coba kembali.'); }
  });
  window.LabDatabaseSync?.subscribe(message => { if (message.type === 'loan-deleted') load(); });
  await load();
});

