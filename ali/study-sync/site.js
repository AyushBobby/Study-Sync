// Passes messages between the Study Sync page and the add-on. Runs only on the Study Sync page.
(() => {
  if (window.studySyncBridge) return; window.studySyncBridge = true;
  const KEYS = ['courses', 'items', 'status', 'accounts', 'settings', 'lastSync'];
  const post = o => postMessage({ from: 'study-sync-addon', ...o }, location.origin);
  const all = async () => { try { const s = await chrome.storage.local.get(KEYS); post({ settings: null, accounts: null, ...s }); } catch {} };
  addEventListener('message', e => {
    if (e.source !== window || e.origin !== location.origin || e.data?.to !== 'study-sync-addon') return;
    if (e.data.type === 'hello') return all();
    if (['accounts', 'sync', 'forget'].includes(e.data.type)) try { chrome.runtime.sendMessage({ type: e.data.type, user: +e.data.user || 0 }).catch(() => {}); } catch {}
  });
  chrome.storage.onChanged.addListener(ch => { const o = {}; for (const k of KEYS) if (ch[k]) o[k] = ch[k].newValue ?? null; if (Object.keys(o).length) post(o); });
  all();
})();
