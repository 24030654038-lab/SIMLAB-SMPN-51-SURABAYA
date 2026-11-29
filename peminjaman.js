const DATABASE_NAME = 'laboratorium-ipa-db';
const DATABASE_VERSION = 2;
const STORE_NAME = 'peminjaman';

function openLoanDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        store.createIndex('jenis', 'jenis', { unique: false });
      }
      if (!database.objectStoreNames.contains('users')) database.createObjectStore('users', { keyPath: 'email' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function saveLoan(database, entry) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const request = transaction.objectStore(STORE_NAME).add(entry);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function getLoans(database, jenis) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).index('jenis').getAll(jenis);
    request.onsuccess = () => resolve(request.result.sort((a, b) => b.dibuat - a.dibuat));
    request.onerror = () => reject(request.error);
  });
}

function addTextElement(parent, tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text;
  parent.append(element);
  return element;
}

function formatLoanDate(value) {
  const [year, month, day] = String(value || '').split('-').map(Number);
  if (!year || !month || !day) return value || '';
  return new Date(year, month - 1, day).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}function renderLoans(records) {
  const list = document.querySelector('#records-list');
  const count = document.querySelector('#record-count');
  list.replaceChildren();
  count.textContent = `${records.length} pengajuan`;
  if (records.length === 0) {
    addTextElement(list, 'p', 'records-empty', 'Belum ada pengajuan tersimpan.');
    return;
  }
  records.forEach(record => {
    const card = document.createElement('article');
    card.className = 'record-card';
    const top = document.createElement('div');
    top.className = 'record-top';
    addTextElement(top, 'h3', '', record.nama);
    addTextElement(top, 'span', 'record-class', `Kelas ${record.kelas}`);
    card.append(top);
    addTextElement(card, 'p', 'record-schedule', 'Tanggal Penggunaan: ' + formatLoanDate(record.tanggal));
    addTextElement(card, 'p', 'record-time', 'Waktu: ' + record.waktu);
    const tools = Array.isArray(record.alatList) && record.alatList.length ? record.alatList.map(item => item.nama + ' (' + item.jumlah + ' unit)').join(', ') : (record.alat ? record.alat + (record.jumlah ? ' (' + record.jumlah + ' unit)' : '') : '');
    if (tools) addTextElement(card, 'p', 'record-tools', 'Alat: ' + tools);
    if (record.kondisiAwal) addTextElement(card, 'p', 'record-condition', 'Kondisi awal alat: ' + record.kondisiAwal);
    addTextElement(card, 'p', 'record-purpose', record.keperluan);
    const status = record.status || 'menunggu';
    const statusNames = { menunggu: 'Menunggu Persetujuan', disetujui: 'Disetujui', ditolak: 'Ditolak' };
    addTextElement(card, 'p', 'record-status status-' + status, 'Status: ' + (statusNames[status] || statusNames.menunggu));
    list.append(card);
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  const form = document.querySelector('.loan-form');
  const feedback = document.querySelector('.loan-feedback');
  const loanType = document.body.dataset.loanType;
  const additionalTools = document.querySelector('#additional-tools');
  document.querySelector('#add-tool')?.addEventListener('click', () => {
    const row = document.createElement('div'); row.className = 'tool-row extra-tool-row';
    const toolLabel = document.createElement('label'); toolLabel.append(document.createTextNode('Alat yang akan dipinjam'));
    const toolInput = document.createElement('input'); toolInput.name = 'alatTambahan'; toolInput.dataset.toolName = ''; toolInput.required = true; toolInput.maxLength = 120; toolInput.placeholder = 'Nama alat'; toolLabel.append(toolInput);
    const quantityLabel = document.createElement('label'); quantityLabel.append(document.createTextNode('Jumlah (unit)'));
    const quantityInput = document.createElement('input'); quantityInput.name = 'jumlahTambahan'; quantityInput.dataset.toolQuantity = ''; quantityInput.type = 'number'; quantityInput.min = '1'; quantityInput.step = '1'; quantityInput.required = true; quantityInput.placeholder = 'Jumlah unit'; quantityLabel.append(quantityInput);
    const remove = document.createElement('button'); remove.className = 'remove-tool-button'; remove.type = 'button'; remove.textContent = 'Hapus'; remove.setAttribute('aria-label', 'Hapus alat ini'); remove.addEventListener('click', () => row.remove());
    const quantityWrap = document.createElement('div'); quantityWrap.className = 'tool-quantity-wrap'; quantityWrap.append(quantityLabel, remove);
    row.append(toolLabel, quantityWrap); additionalTools.append(row); toolInput.focus();
  });
  let database;
  try {
    database = await openLoanDatabase();
    renderLoans(await getLoans(database, loanType));
  } catch (error) {
    console.error('Database peminjaman tidak dapat dibuka:', error);
    document.querySelector('#records-list').innerHTML = '<p class="records-empty">Database tidak tersedia. Buka halaman ini melalui browser modern.</p>';
    return;
  }

  window.LabDatabaseSync?.subscribe(message => { if (message.type === 'loan-deleted' && database) getLoans(database, loanType).then(renderLoans).catch(error => console.error('Daftar peminjaman gagal disinkronkan:', error)); });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const formData = new FormData(form);
    const waktuMulai = formData.get('waktuMulai');
    const waktuSelesai = formData.get('waktuSelesai');
    if (waktuSelesai <= waktuMulai) {
      feedback.hidden = false;
      feedback.textContent = 'Waktu selesai harus setelah waktu mulai.';
      return;
    }
    const waktuFormat = waktuMulai.replace(':', '.') + '-' + waktuSelesai.replace(':', '.');
    const alatList = loanType === 'alat' ? [...form.querySelectorAll('.tool-row')].map(row => ({ nama: row.querySelector('[data-tool-name]').value.trim(), jumlah: Number(row.querySelector('[data-tool-quantity]').value) })) : [];
    const entry = {
      jenis: loanType,
      nama: formData.get('nama').trim(),
      kelas: formData.get('kelas').trim(),
      tanggal: formData.get('tanggal'),
      waktu: waktuFormat,
      keperluan: formData.get('keperluan').trim(),
      alat: loanType === 'alat' ? formData.get('alat').trim() : '',
      jumlah: alatList[0]?.jumlah || null,
      alatList,
      kondisiAwal: loanType === 'alat' ? (formData.get('kondisiAwal') || '').trim() : '',
      dibuat: Date.now()
    };
    try {
      await saveLoan(database, entry);
      renderLoans(await getLoans(database, loanType));
      feedback.hidden = false;
      feedback.textContent = 'Pengajuan berhasil disimpan dan sudah tercantum pada daftar di bawah.';
      form.reset();
      additionalTools?.replaceChildren();
    } catch (error) {
      console.error('Pengajuan gagal disimpan:', error);
      feedback.hidden = false;
      feedback.textContent = 'Pengajuan belum berhasil disimpan. Silakan coba lagi.';
    }
  });
});














