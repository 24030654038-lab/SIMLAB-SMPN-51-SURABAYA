document.addEventListener('DOMContentLoaded', () => {
  const button = document.querySelector('.mobile-toggle');
  const navigation = document.querySelector('.nav');
  const dropdown = document.querySelector('.nav-dropdown');
  const dropdownButton = document.querySelector('.nav-dropdown-toggle');
  const currentPage = window.location.pathname.split('/').filter(Boolean).pop()?.toLocaleLowerCase() || 'index.html';
  navigation?.querySelectorAll('a[href]').forEach(link => {
    const targetPage = new URL(link.getAttribute('href'), window.location.href).pathname.split('/').filter(Boolean).pop()?.toLocaleLowerCase();
    if (targetPage === currentPage) {
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
    }
  });
  const currentDropdownLink = dropdown?.querySelector(`a[href$="${currentPage}"]`);
  if (currentDropdownLink) dropdownButton?.classList.add('active');
  button?.addEventListener('click', () => {
    const open = navigation.classList.toggle('open');
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
  });
  dropdownButton?.addEventListener('click', () => {
    const open = dropdown.classList.toggle('open');
    dropdownButton.setAttribute('aria-expanded', String(open));
  });
  navigation?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    navigation.classList.remove('open');
    dropdown?.classList.remove('open');
    button?.setAttribute('aria-expanded', 'false');
    dropdownButton?.setAttribute('aria-expanded', 'false');
  }));
  document.addEventListener('click', event => {
    if (dropdown && !dropdown.contains(event.target)) {
      dropdown.classList.remove('open');
      dropdownButton?.setAttribute('aria-expanded', 'false');
    }
  });
});
