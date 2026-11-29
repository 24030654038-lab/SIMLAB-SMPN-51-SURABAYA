const HISTORY_DB = 'laboratorium-ipa-db';
const HISTORY_VERSION = 2;
let historyType = 'semua';
let historyOrder = 'asc';
let historyMonth = '';
function openHistoryDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(HISTORY_DB, HISTORY_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('peminjaman')) { const loans = db.createObjectStore('peminjaman', { keyPath: 'id', autoIncrement: true }); loans.createIndex('jenis', 'jenis', { unique: false }); }
      if (!db.objectStoreNames.contains('users')) db.createObjectStore('users', { keyPath: 'email' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function getHistory(db) {
  return new Promise((resolve, reject) => {
    const request = db.transaction('peminjaman', 'readonly').objectStore('peminjaman').getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function historyText(parent, tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = value;
  parent.append(node);
  return node;
}
function historyDate(value) {
  const [year, month, day] = String(value || '').split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : (value || 'Tanggal tidak tercatat');
}
function renderHistory(records) {
  const list = document.querySelector('#history-list');
  list.replaceChildren();
  const rows = records.filter(item => (historyType === 'semua' || item.jenis === historyType) && (!historyMonth || String(item.tanggal || '').startsWith(historyMonth))).sort((a, b) => historyOrder === 'asc' ? (a.dibuat || 0) - (b.dibuat || 0) : (b.dibuat || 0) - (a.dibuat || 0));
  if (!rows.length) { historyText(list, 'p', 'records-empty', 'Belum ada riwayat peminjaman.'); return; }
  const labels = { menunggu: 'Menunggu Persetujuan', disetujui: 'Disetujui', ditolak: 'Ditolak' };
  rows.forEach(record => {
    const card = document.createElement('article'); card.className = 'history-card';
    const heading = document.createElement('div'); heading.className = 'dashboard-record-heading';
    historyText(heading, 'h2', '', record.nama || 'Nama tidak tercatat');
    historyText(heading, 'span', 'loan-type-badge', record.jenis === 'smartboard' ? 'Peminjaman Smartboard' : 'Peminjaman Alat');
    card.append(heading);
    historyText(card, 'p', 'history-meta', 'Kelas ' + (record.kelas || '—'));
    historyText(card, 'p', 'dashboard-date', 'Tanggal Penggunaan: ' + historyDate(record.tanggal));
    historyText(card, 'p', 'dashboard-time', 'Waktu: ' + (record.waktu || 'Tidak tercatat'));
    const tools = Array.isArray(record.alatList) && record.alatList.length ? record.alatList.map(item => item.nama + ' (' + item.jumlah + ' unit)').join(', ') : (record.alat ? record.alat + (record.jumlah ? ' (' + record.jumlah + ' unit)' : '') : '');
    if (tools) historyText(card, 'p', 'dashboard-tools', 'Alat: ' + tools);
    if (record.kondisiAwal) historyText(card, 'p', 'dashboard-condition', 'Kondisi awal alat: ' + record.kondisiAwal);
    historyText(card, 'p', 'dashboard-purpose', record.keperluan || 'Keperluan tidak tercatat');
    const status = record.status || 'menunggu';
    card.dataset.approved = String(status === 'disetujui');
    historyText(card, 'p', 'decision-status status-' + status, 'Status: ' + (labels[status] || labels.menunggu));
    if (record.jenis === 'alat' && status === 'disetujui') {
      const returned = Boolean(record.pengembalian?.dikembalikan);
      historyText(card, 'p', returned ? 'return-status returned' : 'return-status not-returned', returned ? 'Sudah dikembalikan' : 'Belum dikembalikan');
      if (returned && record.pengembalian.kondisi) historyText(card, 'p', 'history-return-detail', 'Kondisi saat dikembalikan: ' + record.pengembalian.kondisi);
      if (returned && record.pengembalian.keterangan) historyText(card, 'p', 'history-return-detail', 'Keterangan kerusakan: ' + record.pengembalian.keterangan);
    }
    const created = record.dibuat ? new Date(record.dibuat).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : 'Tidak tercatat';
    historyText(card, 'small', 'history-created', 'Diajukan: ' + created);
    list.append(card);
  });
}
document.addEventListener('DOMContentLoaded', async () => {
  const list = document.querySelector('#history-list');
  let records = [];
  async function load() {
    try { const db = await openHistoryDb(); records = await getHistory(db); db.close(); renderHistory(records); }
    catch (error) { console.error('Riwayat gagal dimuat:', error); list.replaceChildren(); historyText(list, 'p', 'records-empty', 'Database peminjaman belum tersedia di browser ini.'); }
  }
  document.querySelectorAll('.history-filter').forEach(button => button.addEventListener('click', () => {
    historyType = button.dataset.historyType;
    document.querySelectorAll('.history-filter').forEach(item => { const active = item === button; item.classList.toggle('active', active); item.setAttribute('aria-pressed', String(active)); });
    renderHistory(records);
  }));
  document.querySelector('#history-month').addEventListener('input', event => { historyMonth = event.target.value; renderHistory(records); });
  document.querySelector('#history-order').addEventListener('change', event => { historyOrder = event.target.value; renderHistory(records); });
  document.querySelector('#export-history-pdf').addEventListener('click', () => {
    if (!historyMonth) { alert('Pilih bulan penggunaan terlebih dahulu sebelum membuat PDF.'); return; }
    const filtered = records.filter(item => (historyType === 'semua' || item.jenis === historyType) && String(item.tanggal || '').startsWith(historyMonth) && item.status === 'disetujui');
    if (!filtered.length) { alert('Tidak ada peminjaman yang disetujui pada bulan yang dipilih.'); return; }
    const [year, month] = historyMonth.split('-').map(Number);
    const monthLabel = new Date(year, month - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    const typeLabel = historyType === 'semua' ? 'Semua jenis peminjaman' : historyType === 'alat' ? 'Peminjaman Alat' : 'Peminjaman Smartboard';
    document.querySelector('#history-print-summary').textContent = 'Bulan penggunaan: ' + monthLabel + ' · ' + typeLabel + ' · ' + filtered.length + ' pengajuan disetujui';
    document.body.classList.add('pdf-approved-only');
    window.print();
  });
  window.addEventListener('afterprint', () => document.body.classList.remove('pdf-approved-only'));
  document.querySelector('#refresh-history').addEventListener('click', load);
  window.LabDatabaseSync?.subscribe(message => { if (message.type === 'loan-deleted') load(); });
  await load();
});