(() => {
  const sessionKey = 'laboratorium-ipa-session';
  let session = null;
  try { session = JSON.parse(sessionStorage.getItem(sessionKey) || 'null'); } catch { session = null; }
  if (!session || session.role !== 'admin' || !session.email) {
    session = { email: 'murid-umum', nama: 'Murid', role: 'murid', guest: true };
    try { sessionStorage.setItem(sessionKey, JSON.stringify(session)); } catch {}
  }
})();