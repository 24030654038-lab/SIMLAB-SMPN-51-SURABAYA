document.addEventListener('DOMContentLoaded', () => {
  const search = document.querySelector('#inventory-search');
  const filters = [...document.querySelectorAll('.filter[data-category]')];
  const grid = document.querySelector('#inventory-grid');
  if (!grid || !search) return;
  const emptyState = document.querySelector('#empty-state');
  const dialog = document.querySelector('#add-dialog');
  const form = document.querySelector('#add-form');
  const editDialog = document.querySelector('#edit-dialog');
  const editForm = document.querySelector('#edit-form');
  const storageKey = 'laboratorium-ipa-inventaris';
  const deletedKey = 'laboratorium-ipa-inventaris-terhapus';
  const overridesKey = 'laboratorium-ipa-inventaris-stok';
  let category = 'semua';
  let initialLetter = '';
  let toolSubcategory = '';
  let sortOrder = 'az';
  let isAdmin = false;
  try { isAdmin = JSON.parse(sessionStorage.getItem('laboratorium-ipa-session') || 'null')?.role === 'admin'; } catch { isAdmin = false; }
  let deletedDefaults = new Set();
  let stockOverrides = {};
  let savedItems = [];
  try { deletedDefaults = new Set(JSON.parse(localStorage.getItem(deletedKey) || '[]')); } catch { localStorage.removeItem(deletedKey); }
  try { const storedOverrides = JSON.parse(localStorage.getItem(overridesKey) || '{}'); stockOverrides = storedOverrides && typeof storedOverrides === 'object' ? storedOverrides : {}; } catch { localStorage.removeItem(overridesKey); }
  try {
    savedItems = JSON.parse(localStorage.getItem(storageKey) || '[]').map((entry, index) => ({ ...entry, id: entry.id || `saved-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}` }));
    localStorage.setItem(storageKey, JSON.stringify(savedItems));
  } catch { savedItems = []; }

  function iconForInventory(name, category) {
    const text = String(name || '').toLocaleLowerCase('id');
    const rules = [
      [/mikroskop|microscope/, '🔬'],
      [/gelas kimia|gelas beaker|beaker/, '⚗️'],
      [/tabung reaksi|test ?tube/, '🧪'],
      [/gelas ukur/, '🥛'],
      [/neraca|timbangan/, '⚖️'],
      [/indikator/, '🧪'],
      [/pipet|buret|labu ukur/, '🧪'],
      [/cawan petri/, '🧫'],
      [/kaca pembesar|lup/, '🔍'],
      [/termometer/, '🌡️'],
      [/magnet/, '🧲'],
      [/corong/, '🔻'],
      [/bunsen|spiritus/, '🔥'],
      [/natrium klorida|garam/, '🧂'],
      [/air suling|aquades|air/, '💧'],
      [/alkohol|etanol/, '🧴'],
      [/gula/, '🍬'],
      [/kapur|batu/, '🪨'],
      [/baterai/, '🔋'],
      [/kabel|kawat/, '〰️'],
      [/statif|penjepit|tang/, '🗜️']
    ];
    const match = rules.find(([pattern]) => pattern.test(text));
    return match ? match[1] : (category === 'media' ? '📚' : category === 'alat' ? '🧰' : '🧪');
  }
  function updateCardIcon(card) {
    const icon = card.querySelector('.item-icon');
    if (icon) icon.textContent = iconForInventory(card.querySelector('h2')?.textContent, card.dataset.category);
  }  function updateCardStock(card, quantity) {
    const amount = Number(quantity);
    card.dataset.quantity = String(amount);
    const status = card.querySelector('.status');
    if (!status) return;
    status.classList.toggle('available', amount > 0);
    status.classList.toggle('limited', amount <= 0);
    status.textContent = amount > 0 ? `Tersedia · ${amount}` : 'Stok habis';
  }
  function updateCardCategory(card, category, description) {
    card.dataset.category = category;
    updateCardIcon(card);
    const categoryDetail = [...card.querySelectorAll('small')].find(item => !item.classList.contains('item-location'));
    const categoryText = String(description || '').trim() || (category === 'alat' ? 'Alat laboratorium' : category === 'media' ? 'Media pembelajaran' : 'Bahan laboratorium');
    card.dataset.categoryDescription = categoryText;
    if (categoryDetail) categoryDetail.textContent = `Kategori: ${categoryText}`;
    const remove = card.querySelector('.delete-item-button');
    if (remove) { remove.textContent = category === 'alat' ? 'Hapus alat' : category === 'media' ? 'Hapus media' : 'Hapus bahan'; remove.setAttribute('aria-label', `${remove.textContent}: ${card.querySelector('h2')?.textContent || ''}`); }
  }  function updateCardLocation(card, location) {
    const value = String(location || '').trim();
    let detail = card.querySelector('.item-location');
    if (!detail) {
      detail = document.createElement('small'); detail.className = 'item-location';
      const categoryDetail = [...card.querySelectorAll('small')].find(item => !item.classList.contains('item-location'));
      if (categoryDetail) categoryDetail.after(detail); else card.append(detail);
    }
    card.dataset.location = value;
    detail.textContent = `Tempat: ${value || 'Belum ditentukan'}`;
  }
  function configureCategoryFields(mode, type, currentValue = '') {
    const toolField = document.querySelector('#' + mode + '-tool-category-field');
    const mediaField = document.querySelector('#' + mode + '-media-category-field');
    const materialField = document.querySelector('#' + mode + '-material-category-field');
    const toolSelect = document.querySelector('#' + mode + '-tool-category');
    const mediaSelect = document.querySelector('#' + mode + '-media-category');
    const materialInput = document.querySelector('#' + mode + '-material-category');
    const isTool = type === 'alat'; const isMedia = type === 'media'; const isMaterial = type === 'bahan';
    toolField.hidden = !isTool; toolSelect.disabled = !isTool; toolSelect.required = isTool;
    mediaField.hidden = !isMedia; mediaSelect.disabled = !isMedia; mediaSelect.required = isMedia;
    materialField.hidden = !isMaterial; materialInput.disabled = !isMaterial; materialInput.required = isMaterial;
    const activeSelect = isTool ? toolSelect : mediaSelect;
    const hasCurrent = [...activeSelect.options].some(option => option.value === currentValue && option.value);
    activeSelect.value = hasCurrent ? currentValue : '';
    materialInput.value = isMaterial ? currentValue : '';
    const descriptionLabel = document.querySelector('#' + mode + '-description-label');
    const descriptionInput = document.querySelector('#' + mode + '-description');
    const functionLabel = isTool ? 'Fungsi alat' : isMedia ? 'Fungsi media pembelajaran' : 'Fungsi bahan';
    descriptionLabel.firstChild.textContent = functionLabel;
    descriptionInput.placeholder = 'Jelaskan ' + functionLabel.toLocaleLowerCase('id');
  }
  function categoryDescriptionFor(mode, type) {
    if (type === 'alat') return document.querySelector('#' + mode + '-tool-category').value;
    if (type === 'media') return document.querySelector('#' + mode + '-media-category').value;
    return document.querySelector('#' + mode + '-material-category').value.trim();
  }  function updateCardFunction(card, description) {
    const value = String(description || '').trim();
    const paragraph = card.querySelector('p');
    card.dataset.function = value;
    if (paragraph) paragraph.textContent = (card.dataset.category === 'alat' ? 'Fungsi alat: ' : card.dataset.category === 'media' ? 'Fungsi media pembelajaran: ' : 'Fungsi bahan: ') + value;
  }
  function addAdminActions(card) {
    if (!isAdmin || card.querySelector('.item-admin-actions')) return;
    const actions = document.createElement('div'); actions.className = 'item-admin-actions';
    const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'edit-item-button'; edit.textContent = 'Edit inventaris';
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'delete-item-button'; remove.textContent = card.dataset.category === 'alat' ? 'Hapus alat' : card.dataset.category === 'media' ? 'Hapus media' : 'Hapus bahan';
    remove.setAttribute('aria-label', `${remove.textContent}: ${card.querySelector('h2')?.textContent || ''}`);
    actions.append(edit, remove); card.append(actions);
  }
  function makeCard(entry) {
    const card = document.createElement('article'); card.className = 'item';
    card.dataset.category = entry.category; card.dataset.inventoryId = entry.id;
    const icon = document.createElement('span'); icon.className = 'item-icon'; icon.textContent = iconForInventory(entry.name, entry.category);
    const amount = Number(entry.quantity) || 0;
    const status = document.createElement('span'); status.className = `status ${amount > 0 ? 'available' : 'limited'}`; status.textContent = amount > 0 ? `Tersedia · ${amount}` : 'Stok habis';
    const name = document.createElement('h2'); name.textContent = entry.name;
    const description = document.createElement('p'); description.textContent = entry.description;
    const detail = document.createElement('small');
    card.append(icon, status, name, description, detail); card.dataset.quantity = String(amount); updateCardCategory(card, entry.category, entry.categoryDescription); updateCardFunction(card, entry.description); updateCardLocation(card, entry.location); addAdminActions(card); return card;
  }
  function filterItems() {
    const query = search.value.trim().toLocaleLowerCase('id');
    const items = [...grid.querySelectorAll('.item')];
    items.forEach(item => {
      const name = item.querySelector('h2')?.textContent.trim() || '';
      const categoryDescription = String(item.dataset.categoryDescription || '').toLocaleLowerCase('id');
      const matchesCategory = category === 'semua' || item.dataset.category === category;
      const matchesQuery = item.textContent.toLocaleLowerCase('id').includes(query);
      const matchesLetter = !initialLetter || name.toLocaleUpperCase('id').startsWith(initialLetter);
      const matchesToolCategory = !toolSubcategory || (item.dataset.category === 'alat' && categoryDescription.includes(toolSubcategory));
      item.hidden = !(matchesCategory && matchesQuery && matchesLetter && matchesToolCategory);
    });
    items.sort((a, b) => {
      const left = a.querySelector('h2')?.textContent.trim() || '';
      const right = b.querySelector('h2')?.textContent.trim() || '';
      return sortOrder === 'az' ? left.localeCompare(right, 'id', { sensitivity: 'base' }) : right.localeCompare(left, 'id', { sensitivity: 'base' });
    }).forEach(item => grid.append(item));
    emptyState.hidden = items.some(item => !item.hidden);
  }  [...grid.querySelectorAll('.item')].forEach(card => {
    const id = card.dataset.inventoryId;
    if (id && deletedDefaults.has(id)) { card.remove(); return; }
    if (id && Object.prototype.hasOwnProperty.call(stockOverrides, id)) {
      const override = stockOverrides[id];
      if (typeof override === 'number') { updateCardStock(card, override); updateCardLocation(card, ''); updateCardFunction(card, card.querySelector('p')?.textContent || ''); }
      else if (override && typeof override === 'object') {
        if (override.quantity !== undefined) updateCardStock(card, override.quantity);
        if (override.name) card.querySelector('h2').textContent = override.name;
        if (override.type || override.category || override.categoryDescription) updateCardCategory(card, override.type || override.category || card.dataset.category, override.categoryDescription);
        updateCardLocation(card, override.location);
        updateCardFunction(card, override.description ?? card.querySelector('p')?.textContent ?? '');
      }
    } else { updateCardLocation(card, ''); updateCardFunction(card, card.querySelector('p')?.textContent || ''); }
    const categoryDetail = [...card.querySelectorAll('small')].find(item => !item.classList.contains('item-location'));
    if (!card.dataset.categoryDescription && categoryDetail) card.dataset.categoryDescription = categoryDetail.textContent.replace(/^Kategori:\s*/, '');
    updateCardIcon(card);
    addAdminActions(card);
  });
  savedItems.filter(entry => !deletedDefaults.has(entry.id)).forEach(entry => grid.append(makeCard(entry)));
  const letterFilter = document.querySelector('#inventory-letter-filter');
  for (let code = 65; code <= 90; code++) {
    const letter = String.fromCharCode(code); const option = document.createElement('option');
    option.value = letter; option.textContent = letter; letterFilter.append(option);
  }
  filterItems();
  search.addEventListener('input', filterItems);
  letterFilter.addEventListener('change', event => { initialLetter = event.target.value; filterItems(); });
  document.querySelector('#inventory-sort').addEventListener('change', event => { sortOrder = event.target.value; filterItems(); });
  document.querySelector('#inventory-tool-filter').addEventListener('change', event => {
    toolSubcategory = event.target.value;
    if (toolSubcategory) {
      category = 'alat';
      filters.forEach(button => button.classList.toggle('active', button.dataset.category === 'alat'));
    }
    filterItems();
  });
  filters.forEach(button => button.addEventListener('click', () => {
    category = button.dataset.category;
    if (category !== 'alat' && toolSubcategory) { toolSubcategory = ''; document.querySelector('#inventory-tool-filter').value = ''; }
    filters.forEach(filter => filter.classList.toggle('active', filter === button));
    filterItems();
  }));
  document.querySelectorAll('[data-add]').forEach(button => button.addEventListener('click', () => {
    form.reset(); document.querySelector('#new-category').value = button.dataset.add;
    document.querySelector('#dialog-title').textContent = button.dataset.add === 'alat' ? 'Tambah Alat' : button.dataset.add === 'media' ? 'Tambah Media Pembelajaran' : 'Tambah Bahan';
    document.querySelector('#new-quantity').value = 1; configureCategoryFields('new', button.dataset.add); dialog.showModal(); document.querySelector('#new-name').focus();
  }));
  const close = () => dialog.close();
  document.querySelector('.dialog-close').addEventListener('click', close);
  document.querySelector('#cancel-add').addEventListener('click', close);
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
  document.querySelector('#edit-type').addEventListener('change', event => configureCategoryFields('edit', event.target.value));
  document.querySelector('.edit-dialog-close').addEventListener('click', () => editDialog.close());
  document.querySelector('#cancel-edit').addEventListener('click', () => editDialog.close());
  editDialog.addEventListener('click', event => { if (event.target === editDialog) editDialog.close(); });

  grid.addEventListener('click', event => {
    const editButton = event.target.closest('.edit-item-button');
    if (editButton) {
      const card = editButton.closest('.item');
      document.querySelector('#edit-item-id').value = card.dataset.inventoryId;
      document.querySelector('#edit-item-name').textContent = card.querySelector('h2')?.textContent || 'Inventaris';
      document.querySelector('#edit-name').value = card.querySelector('h2')?.textContent || '';
      document.querySelector('#edit-description').value = card.dataset.function || '';
      document.querySelector('#edit-type').value = card.dataset.category;
      const currentCategoryDescription = card.dataset.categoryDescription || [...card.querySelectorAll('small')].find(item => !item.classList.contains('item-location'))?.textContent.replace(/^Kategori:\s*/, '') || '';
      configureCategoryFields('edit', card.dataset.category, currentCategoryDescription);
      document.querySelector('#edit-quantity').value = card.dataset.quantity ?? '';
      document.querySelector('#edit-location').value = card.dataset.location || '';
      editDialog.showModal(); document.querySelector('#edit-quantity').focus(); return;
    }
    const removeButton = event.target.closest('.delete-item-button'); if (!removeButton) return;
    const card = removeButton.closest('.item');
    const itemName = card.querySelector('h2')?.textContent || 'inventaris ini';
    if (!window.confirm(`Hapus ${itemName} dari inventaris?`)) return;
    const id = card.dataset.inventoryId;
    if (id?.startsWith('default-')) {
      deletedDefaults.add(id);
      try { localStorage.setItem(deletedKey, JSON.stringify([...deletedDefaults])); } catch { /* Penghapusan hanya berlaku pada halaman ini. */ }
    } else {
      savedItems = savedItems.filter(item => item.id !== id);
      try { localStorage.setItem(storageKey, JSON.stringify(savedItems)); } catch { /* Penghapusan hanya berlaku pada halaman ini. */ }
    }
    card.remove(); filterItems();
  });
  editForm.addEventListener('submit', event => {
    event.preventDefault(); if (!editForm.reportValidity()) return;
    const data = new FormData(editForm); const id = data.get('id'); const name = data.get('name').trim(); const quantity = Number(data.get('quantity')); const location = data.get('location').trim(); const newCategory = data.get('type'); const categoryDescription = categoryDescriptionFor('edit', newCategory); const description = data.get('description').trim();
    const card = [...grid.querySelectorAll('.item')].find(item => item.dataset.inventoryId === id);
    if (!card) return;
    card.querySelector('h2').textContent = name;
    updateCardIcon(card);
    updateCardStock(card, quantity); updateCardLocation(card, location); updateCardCategory(card, newCategory, categoryDescription); updateCardFunction(card, description);
    if (id.startsWith('default-')) {
      stockOverrides[id] = { name, quantity, location, type: newCategory, categoryDescription, description };
      try { localStorage.setItem(overridesKey, JSON.stringify(stockOverrides)); } catch { /* Perubahan hanya berlaku pada sesi ini. */ }
    } else {
      const item = savedItems.find(entry => entry.id === id);
      if (item) { item.name = name; item.quantity = quantity; item.location = location; item.category = newCategory; item.categoryDescription = categoryDescription; item.description = description; }
      try { localStorage.setItem(storageKey, JSON.stringify(savedItems)); } catch { /* Perubahan hanya berlaku pada sesi ini. */ }
    }
    editDialog.close(); editForm.reset(); filterItems();
  });
  form.addEventListener('submit', event => {
    event.preventDefault(); if (!form.reportValidity()) return;
    const data = new FormData(form);
    const entry = { id: `saved-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, category: document.querySelector('#new-category').value, name: data.get('name').trim(), description: data.get('description').trim(), quantity: Number(data.get('quantity')), location: data.get('location').trim(), categoryDescription: categoryDescriptionFor('new', document.querySelector('#new-category').value) };
    savedItems.push(entry);
    try { localStorage.setItem(storageKey, JSON.stringify(savedItems)); } catch { /* Kartu tetap tampil pada sesi ini. */ }
    grid.append(makeCard(entry));
    category = 'semua'; initialLetter = ''; toolSubcategory = ''; document.querySelector('#inventory-letter-filter').value = ''; document.querySelector('#inventory-tool-filter').value = ''; filters.forEach(filter => filter.classList.toggle('active', filter.dataset.category === 'semua')); search.value = ''; filterItems(); close(); form.reset();
  });
});