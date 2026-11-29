const DOCUMENTATION_DB = 'laboratorium-ipa-dokumentasi-db';
let documentationImageUrls = [];
let activeLightboxGallery = [];
let activeLightboxIndex = 0;
let documentationOrder = 'asc';
function openDocumentationDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DOCUMENTATION_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('dokumentasi', { keyPath: 'id', autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function getDocumentation(db) {
  return new Promise((resolve, reject) => {
    const request = db.transaction('dokumentasi', 'readonly').objectStore('dokumentasi').getAll();
    request.onsuccess = () => resolve(request.result.sort((a, b) => b.dibuat - a.dibuat));
    request.onerror = () => reject(request.error);
  });
}
function saveDocumentation(db, entry) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('dokumentasi', 'readwrite');
    transaction.objectStore('dokumentasi').add(entry);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}
function deleteDocumentation(db, id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('dokumentasi', 'readwrite');
    transaction.objectStore('dokumentasi').delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}
function documentationDate(value) {
  if (!value) return 'Tanggal tidak tercatat';
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}
function renderDocumentation(items, isAdmin) {
  const list = document.querySelector('#documentation-list');
  documentationImageUrls.forEach(url => URL.revokeObjectURL(url));
  documentationImageUrls = [];
  list.replaceChildren();
  document.querySelector('#documentation-count').textContent = `${items.length} dokumentasi`;
  if (!items.length) {
    const empty = document.createElement('p'); empty.className = 'records-empty';
    empty.textContent = 'Belum ada momen yang dibagikan. Yuk, jadilah yang pertama!'; list.append(empty); return;
  }
  items.forEach(item => {
    const card = document.createElement('article'); card.className = 'documentation-card';
    const photos = Array.isArray(item.foto) ? item.foto : (item.foto instanceof Blob ? [item.foto] : []);
    if (photos.length) {
      const gallery = document.createElement('div'); gallery.className = 'documentation-photo-grid';
      photos.forEach((photo, index) => {
        if (!(photo instanceof Blob)) return;
        const preview = document.createElement('button'); preview.className = 'documentation-image-button'; preview.type = 'button';
        preview.dataset.photoIndex = String(index + 1); preview.dataset.photoCount = String(photos.length); preview.dataset.title = item.judul;
        preview.setAttribute('aria-label', `Buka foto ${index + 1} dari ${photos.length}: ${item.judul}`);
        const image = document.createElement('img'); image.className = 'documentation-image';
        image.src = URL.createObjectURL(photo); documentationImageUrls.push(image.src);
        image.alt = `${item.judul} — foto ${index + 1}`; preview.append(image); gallery.append(preview);
      });
      card.append(gallery);
    } else {
      const placeholder = document.createElement('div'); placeholder.className = 'documentation-placeholder';
      placeholder.setAttribute('aria-hidden', 'true'); placeholder.textContent = '🔬'; card.append(placeholder);
    }    const content = document.createElement('div'); content.className = 'documentation-content';
    const date = document.createElement('p'); date.className = 'documentation-date'; date.textContent = documentationDate(item.tanggal); content.append(date);
    const title = document.createElement('h3'); title.textContent = item.judul; content.append(title);
    if (item.keterangan) { const description = document.createElement('p'); description.className = 'documentation-description'; description.textContent = item.keterangan; content.append(description); }
    if (isAdmin) {
      const remove = document.createElement('button'); remove.className = 'documentation-delete'; remove.type = 'button'; remove.textContent = 'Hapus';
      remove.dataset.id = item.id; remove.setAttribute('aria-label', `Hapus dokumentasi ${item.judul}`); content.append(remove);
    }
    card.append(content); list.append(card);
  });
}
document.addEventListener('DOMContentLoaded', async () => {
  let session;
  try { session = JSON.parse(sessionStorage.getItem('laboratorium-ipa-session') || 'null'); } catch { session = null; }
  const isAdmin = session?.role === 'admin';
  const canContribute = isAdmin || session?.role === 'murid';
  const adminPanel = document.querySelector('#documentation-admin');
  adminPanel.hidden = !canContribute;
  document.querySelector('#documentation-contributor-note').hidden = canContribute;
  const photoInputs = document.querySelector('#documentation-photo-inputs');
  document.querySelector('#add-documentation-photo').addEventListener('click', () => {
    const row = document.createElement('div'); row.className = 'documentation-photo-input-row';
    const input = document.createElement('input'); input.type = 'file'; input.name = 'foto'; input.accept = 'image/*'; input.setAttribute('aria-label', 'Pilih foto dokumentasi');
    row.append(input); photoInputs.append(row); input.focus();
  });
  const form = document.querySelector('#documentation-form');
  const feedback = document.querySelector('#documentation-feedback');
  const list = document.querySelector('#documentation-list');
  const lightbox = document.querySelector('#documentation-lightbox');
  const lightboxImage = document.querySelector('#lightbox-image');
  const lightboxCaption = document.querySelector('#lightbox-caption');
  const lightboxPrevious = document.querySelector('#lightbox-prev');
  const lightboxNext = document.querySelector('#lightbox-next');
  function showLightboxPhoto(index) {
    if (!activeLightboxGallery.length) return;
    activeLightboxIndex = (index + activeLightboxGallery.length) % activeLightboxGallery.length;
    const photo = activeLightboxGallery[activeLightboxIndex];
    lightboxImage.src = photo.src; lightboxImage.alt = photo.alt;
    lightboxCaption.textContent = activeLightboxGallery.length > 1 ? photo.title + ' · Foto ' + (activeLightboxIndex + 1) + ' dari ' + activeLightboxGallery.length : photo.title;
    const multiple = activeLightboxGallery.length > 1;
    lightboxPrevious.hidden = !multiple; lightboxNext.hidden = !multiple;
  }
  lightboxPrevious.addEventListener('click', () => showLightboxPhoto(activeLightboxIndex - 1));
  lightboxNext.addEventListener('click', () => showLightboxPhoto(activeLightboxIndex + 1));
  lightbox.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' && activeLightboxGallery.length > 1) showLightboxPhoto(activeLightboxIndex - 1);
    if (event.key === 'ArrowRight' && activeLightboxGallery.length > 1) showLightboxPhoto(activeLightboxIndex + 1);
  });
  document.querySelector('#lightbox-close').addEventListener('click', () => lightbox.close());
  lightbox.addEventListener('click', event => { if (event.target === lightbox) lightbox.close(); });
  let db;
  async function load() {
    try { if (!db) db = await openDocumentationDb(); const items = await getDocumentation(db); const direction = documentationOrder === 'asc' ? 1 : -1; items.sort((a, b) => { const dateOrder = String(a.tanggal || '').localeCompare(String(b.tanggal || '')); return dateOrder ? dateOrder * direction : ((a.dibuat || 0) - (b.dibuat || 0)) * direction; }); renderDocumentation(items, isAdmin); }
    catch (error) { console.error('Dokumentasi gagal dimuat:', error); list.replaceChildren(); const message = document.createElement('p'); message.className = 'records-empty'; message.textContent = 'Database dokumentasi belum tersedia di browser ini.'; list.append(message); }
  }
  document.querySelector('#documentation-order').addEventListener('change', event => { documentationOrder = event.target.value; load(); });
  form.addEventListener('submit', async event => {
    event.preventDefault(); if (!canContribute || !form.reportValidity()) return;
    const data = new FormData(form); const photos = data.getAll('foto').filter(photo => photo instanceof File && photo.size > 0);
    if (photos.some(photo => photo.size > 8 * 1024 * 1024)) { feedback.hidden = false; feedback.textContent = 'Setiap foto maksimal berukuran 8 MB.'; return; }
    const entry = { judul: data.get('judul').trim(), tanggal: data.get('tanggal'), keterangan: data.get('keterangan').trim(), foto: photos, dibuat: Date.now() };
    try { await saveDocumentation(db || (db = await openDocumentationDb()), entry); form.reset(); photoInputs.querySelectorAll('.documentation-photo-input-row:not(:first-child)').forEach(row => row.remove()); feedback.hidden = false; feedback.textContent = 'Cerita lab berhasil dibagikan! Terima kasih sudah berbagi.'; await load(); }
    catch (error) { console.error('Dokumentasi gagal disimpan:', error); feedback.hidden = false; feedback.textContent = 'Dokumentasi gagal disimpan. Coba gunakan foto berukuran lebih kecil.'; }
  });
  list.addEventListener('click', async event => {
    const preview = event.target.closest('.documentation-image-button');
    if (preview) { activeLightboxGallery = [...preview.closest('.documentation-card').querySelectorAll('.documentation-image-button')].map(button => { const image = button.querySelector('img'); return { src: image.src, alt: image.alt, title: button.dataset.title || image.alt }; }); showLightboxPhoto([...preview.parentElement.querySelectorAll('.documentation-image-button')].indexOf(preview)); lightbox.showModal(); return; }
    const button = event.target.closest('.documentation-delete'); if (!button || !isAdmin) return;
    if (!window.confirm('Hapus dokumentasi ini?')) return;
    button.disabled = true;
    try { await deleteDocumentation(db || (db = await openDocumentationDb()), Number(button.dataset.id)); await load(); }
    catch (error) { console.error('Dokumentasi gagal dihapus:', error); button.disabled = false; window.alert('Dokumentasi gagal dihapus.'); }
  });
  window.addEventListener('beforeunload', () => documentationImageUrls.forEach(url => URL.revokeObjectURL(url)));
  await load();
});