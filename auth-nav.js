document.addEventListener('DOMContentLoaded', () => {
  const link = document.querySelector('.auth-link');
  let session;
  try { session = JSON.parse(sessionStorage.getItem('laboratorium-ipa-session') || 'null'); } catch { session = null; }
  if (!session) return;
  if (session.role === 'admin') {
    document.body.classList.add('is-admin');
    if (link) {
      link.textContent = `Keluar (${session.nama})`;
      link.href = '#keluar';
      link.addEventListener('click', event => {
        event.preventDefault(); sessionStorage.removeItem('laboratorium-ipa-session'); window.location.href = 'index.html';
      });
    }
  } else {
    document.querySelectorAll('.nav a[href="dashboard.html"]').forEach(item => item.remove());
    if (link) { link.textContent = 'Login Guru'; link.href = 'login.html'; }
  }
});