const DASHBOARD_DB = 'laboratorium-ipa-db';
const DASHBOARD_DB_VERSION = 2;
function openDashboardDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DASHBOARD_DB, DASHBOARD_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('peminjaman')) {
        const loans = db.createObjectStore('peminjaman', { keyPath: 'id', autoIncrement: true });
        loans.createIndex('jenis', 'jenis', { unique: false });
      }
      if (!db.objectStoreNames.contains('users')) db.createObjectStore('users', { keyPath: 'email' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function readAllLoans(db) {
  return new Promise((resolve, reject) => {
    const request = db.transaction('peminjaman', 'readonly').objectStore('peminjaman').getAll();
    request.onsuccess = () => resolve(request.result.sort((a, b) => b.dibuat - a.dibuat));
    request.onerror = () => reject(request.error);
  });
}
function updateLoanStatus(db, id, status) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('peminjaman', 'readwrite');
    const store = transaction.objectStore('peminjaman');
    const request = store.get(id);
    request.onsuccess = () => {
      if (!request.result) { transaction.abort(); reject(new Error('Pengajuan tidak ditemukan.')); return; }
      request.result.status = status; request.result.statusUpdatedAt = Date.now(); store.put(request.result);
    };
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Perubahan status dibatalkan.'));
  });
}
function deleteLoan(db, id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('peminjaman', 'readwrite');
    transaction.objectStore('peminjaman').delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Penghapusan dibatalkan.'));
  });
}function appendText(parent, tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value; parent.append(element); return element;
}
let activeLoanType = 'semua';
let activeLoanStatus = 'semua';
function formatLoanDate(value) {
  const [year, month, day] = String(value || '').split('-').map(Number);
  if (!year || !month || !day) return value || '';
  return new Date(year, month - 1, day).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}function renderDashboard(records) {
  document.querySelector('#total-count').textContent = records.length;
  document.querySelector('#smartboard-count').textContent = records.filter(item => item.jenis === 'smartboard').length;
  document.querySelector('#tool-count').textContent = records.filter(item => item.jenis === 'alat').length;
  const unreadCount = records.filter(item => (item.status || 'menunggu') === 'menunggu').length;
  const notification = document.querySelector('#pending-notification');
  notification.hidden = unreadCount === 0;
  document.querySelector('#pending-notification-count').textContent = unreadCount;
  const filtered = records.filter(record => (activeLoanType === 'semua' || record.jenis === activeLoanType) && (activeLoanStatus === 'semua' || (record.status || 'menunggu') === activeLoanStatus));
  document.querySelector('#loan-list-title').textContent = activeLoanType === 'semua' ? 'Pengajuan Semua Peminjaman' : activeLoanType === 'alat' ? 'Pengajuan Peminjaman Alat' : 'Pengajuan Peminjaman Smartboard';
  const container = document.querySelector('#dashboard-records'); container.replaceChildren();
  if (!filtered.length) {
    const kind = activeLoanType === 'alat' ? 'alat' : activeLoanType === 'smartboard' ? 'Smartboard' : 'alat atau Smartboard';
    const statusNames = { semua: '', menunggu: ' dengan status Menunggu Persetujuan', disetujui: ' dengan status Disetujui', ditolak: ' dengan status Ditolak' };
    appendText(container, 'p', 'records-empty', `Belum ada pengajuan peminjaman ${kind}${statusNames[activeLoanStatus]}.`); return;
  }
  filtered.forEach(record => {
    const card = document.createElement('article'); card.className = 'dashboard-record';
    const heading = document.createElement('div'); heading.className = 'dashboard-record-heading';
    appendText(heading, 'h3', '', record.nama);
    appendText(heading, 'span', 'loan-type-badge', record.jenis === 'smartboard' ? 'Peminjaman Smartboard' : 'Peminjaman Alat'); card.append(heading);
    const meta = document.createElement('p'); meta.className = 'dashboard-record-meta'; meta.textContent = 'Kelas ' + record.kelas; card.append(meta);
    appendText(card, 'p', 'dashboard-date', 'Tanggal Penggunaan: ' + formatLoanDate(record.tanggal));
    appendText(card, 'p', 'dashboard-time', 'Waktu: ' + record.waktu);
    const tools = Array.isArray(record.alatList) && record.alatList.length ? record.alatList.map(item => item.nama + ' (' + item.jumlah + ' unit)').join(', ') : (record.alat ? record.alat + (record.jumlah ? ' (' + record.jumlah + ' unit)' : '') : '');
    if (tools) appendText(card, 'p', 'dashboard-tools', 'Alat: ' + tools);
    if (record.kondisiAwal) appendText(card, 'p', 'dashboard-condition', 'Kondisi awal alat: ' + record.kondisiAwal);
    appendText(card, 'p', 'dashboard-purpose', record.keperluan);
    const received = new Date(record.dibuat).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
    appendText(card, 'small', 'dashboard-received', `Dikirim: ${received}`);
    const state = record.status || 'menunggu';
    if (record.jenis === 'alat' && state === 'disetujui') {
      const returned = Boolean(record.pengembalian?.dikembalikan);
      const savedCondition = String(record.pengembalian?.kondisi || '').trim();
      const conditionLabel = savedCondition ? savedCondition.charAt(0).toLocaleUpperCase('id') + savedCondition.slice(1) : '';
      const returnLabel = returned ? 'Sudah dikembalikan' + (conditionLabel ? ' · Kondisi: ' + conditionLabel : '') : 'Belum dikembalikan';
      appendText(card, 'p', returned ? 'return-status returned' : 'return-status not-returned', returnLabel);
      if (returned && String(record.pengembalian.kondisi).toLocaleLowerCase('id') === 'rusak' && record.pengembalian.keterangan) appendText(card, 'p', 'dashboard-return-note', 'Keterangan: ' + record.pengembalian.keterangan);
    }
    const labels = { menunggu: 'Menunggu Persetujuan', disetujui: 'Disetujui', ditolak: 'Ditolak' };
    appendText(card, 'p', `decision-status status-${state}`, `Status: ${labels[state] || labels.menunggu}`);
    const actions = document.createElement('div'); actions.className = 'decision-actions';
    const approve = appendText(actions, 'button', 'decision-button approve', 'Setuju'); approve.type = 'button'; approve.dataset.id = record.id; approve.dataset.decision = 'disetujui'; approve.disabled = state === 'disetujui';
    const reject = appendText(actions, 'button', 'decision-button reject', 'Tolak'); reject.type = 'button'; reject.dataset.id = record.id; reject.dataset.decision = 'ditolak'; reject.disabled = state === 'ditolak';
    const remove = appendText(actions, 'button', 'decision-button delete', 'Hapus'); remove.type = 'button'; remove.dataset.id = record.id; remove.dataset.delete = 'true'; remove.setAttribute('aria-label', 'Hapus pengajuan ' + record.nama);
    card.append(actions); container.append(card);
  });
}
document.addEventListener('DOMContentLoaded', async () => {
  let session;
  try { session = JSON.parse(sessionStorage.getItem('laboratorium-ipa-session') || 'null'); } catch { session = null; }
  if (!session || session.role !== 'admin') { window.location.replace('login.html'); return; }
  const container = document.querySelector('#dashboard-records');
  const typeTabs = [...document.querySelectorAll('.request-tab')];
  const statusFilters = [...document.querySelectorAll('.status-filter')];
  typeTabs.forEach(tab => tab.addEventListener('click', async () => {
    activeLoanType = tab.dataset.loanType;
    typeTabs.forEach(item => { const active = item === tab; item.classList.toggle('active', active); item.setAttribute('aria-selected', String(active)); });
    await load();
  }));
  statusFilters.forEach(filter => filter.addEventListener('click', async () => {
    activeLoanStatus = filter.dataset.loanStatus;
    statusFilters.forEach(item => { const active = item === filter; item.classList.toggle('active', active); item.setAttribute('aria-pressed', String(active)); });
    await load();
  }));
  document.querySelector('#refresh-dashboard').addEventListener('click', load);
  container.addEventListener('click', async event => {
    const remove = event.target.closest('button[data-delete]');
    if (remove) {
      const card = remove.closest('.dashboard-record');
      const name = card?.querySelector('h3')?.textContent || 'pengajuan ini';
      if (!window.confirm(`Hapus riwayat pengajuan atas nama ${name}? Tindakan ini tidak dapat dibatalkan.`)) return;
      remove.disabled = true;
      try { const deletedId = Number(remove.dataset.id); const db = await openDashboardDatabase(); await deleteLoan(db, deletedId); db.close(); window.LabDatabaseSync?.publish('loan-deleted', { id: deletedId }); await load(); }
      catch (error) { console.error('Pengajuan gagal dihapus:', error); remove.disabled = false; window.alert('Riwayat gagal dihapus. Silakan coba lagi.'); }
      return;
    }
    const button = event.target.closest('button[data-decision]'); if (!button) return;
    button.disabled = true;
    try { const db = await openDashboardDatabase(); await updateLoanStatus(db, Number(button.dataset.id), button.dataset.decision); db.close(); await load(); }
    catch (error) { console.error('Status pengajuan gagal diperbarui:', error); button.disabled = false; button.closest('.dashboard-record').querySelector('.decision-status').textContent = 'Status gagal diperbarui. Coba lagi.'; }
  });  async function load() {
    try { const db = await openDashboardDatabase(); renderDashboard(await readAllLoans(db)); db.close(); }
    catch (error) { console.error('Dashboard gagal membaca database:', error); container.innerHTML = '<p class="records-empty">Database peminjaman belum tersedia di browser ini.</p>'; }
  }
  window.LabDatabaseSync?.subscribe(message => { if (message.type === 'loan-deleted') load(); });
  await load();
});












