(() => {
  const channelName = 'laboratorium-ipa-db-sync';
  const storageKey = 'laboratorium-ipa-db-sync-event';
  let channel = null;
  try { if ('BroadcastChannel' in window) channel = new BroadcastChannel(channelName); } catch {}
  const notify = message => window.dispatchEvent(new CustomEvent('lab-database-change', { detail: message }));
  if (channel) channel.addEventListener('message', event => notify(event.data || {}));
  window.addEventListener('storage', event => {
    if (event.key !== storageKey || !event.newValue) return;
    try { notify(JSON.parse(event.newValue)); } catch {}
  });
  window.LabDatabaseSync = {
    publish(type, detail = {}) {
      const message = { type, ...detail, sentAt: Date.now(), nonce: Math.random().toString(36).slice(2) };
      if (channel) { try { channel.postMessage(message); } catch {} } else { try { localStorage.setItem(storageKey, JSON.stringify(message)); } catch {} }

    },
    subscribe(callback) {
      const handler = event => callback(event.detail || {});
      window.addEventListener('lab-database-change', handler);
      return () => window.removeEventListener('lab-database-change', handler);
    }
  };
})();