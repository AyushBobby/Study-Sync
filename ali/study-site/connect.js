// Talks to the Study Sync add-on, which reads Google Classroom in the background.
let addon = null, fromAddon = {}, askedOnLoad = false, wantConnect = false;
const tell = (type, user) => location.protocol !== 'file:' && postMessage({ to: 'study-sync-addon', type, user }, location.origin);
const pdfCache = new Map();
async function readPdf(f) {
  if (!pdfCache.has(f.id) || pdfCache.get(f.id).size !== f.pdf.length) {
    const r = await readAny(Uint8Array.from(atob(f.pdf), c => c.charCodeAt(0)).buffer);
    pdfCache.set(f.id, { size: f.pdf.length, r });
  }
  const { pdf, ...rest } = f; return { ...rest, ...pdfCache.get(f.id).r };
}
async function takeClassroom({ courses, items }) {
  if (!me) return;
  const before = JSON.stringify([data.courses, data.items]);
  if (Object.keys(courses || {}).length) dropSample();
  for (const id of Object.keys(data.courses)) if (id.startsWith('gc-') && !courses?.[id.slice(3)]) delete data.courses[id];
  for (const id of Object.keys(data.items)) if (id.startsWith('gc-') && !items?.[id.slice(3)]) delete data.items[id];
  for (const c of Object.values(courses || {})) data.courses['gc-' + c.id] = { ...data.courses['gc-' + c.id], id: 'gc-' + c.id, name: c.name, on: data.courses['gc-' + c.id]?.on ?? true };
  for (const i of Object.values(items || {})) {
    const id = 'gc-' + i.id, was = data.items[id], files = [];
    for (const f of i.files) files.push(f.pdf ? await readPdf(f) : f);
    data.items[id] = { ...was, id, courseId: 'gc-' + i.courseId, title: i.title, text: i.text, url: i.url || `https://classroom.google.com/c/${i.courseId}/${i.kind}/${i.id}/details`, dueAt: i.dueAt, files,
      added: was?.added || [], done: was?.done || false, dueWas: was && was.dueAt !== i.dueAt ? was.dueAt || 'none' : was?.dueWas || null };
  }
  if (JSON.stringify([data.courses, data.items]) !== before) { await save(); draw(); }
}
let chain = Promise.resolve();
addEventListener('message', e => {
  if (location.protocol === 'file:' || e.source !== window || e.origin !== location.origin || e.data?.from !== 'study-sync-addon') return;
  const { from, ...m } = e.data; addon = true; fromAddon = { ...fromAddon, ...m };
  if ($('get').open) { $('get').close(); }
  if (wantConnect) { wantConnect = false; connect(); }
  if (m.items !== undefined || m.courses !== undefined) chain = chain.then(() => takeClassroom(fromAddon)).catch(() => say('Something from Classroom could not be read.'));
  const s = fromAddon.status || {}; busy = !!s.busy && Date.now() - s.at < 120000;
  if (m.status || m.lastSync) say(busy ? s.text : s.text && s.text !== 'Up to date' ? s.text : fromAddon.lastSync ? `Up to date, checked ${new Date(fromAddon.lastSync).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : '');
  if (m.accounts?.length) chooseAccount(m.accounts);
  drawConnect();
  if (!askedOnLoad && fromAddon.settings?.auto) { askedOnLoad = true; refresh(10); }
});
const connected = () => fromAddon.settings?.user != null;
function drawConnect() { $("syncBtn").disabled = busy; }
function connect() {
  if (!addon) { wantConnect = true; return $('get').showModal(); }
  if (connected()) return tell('sync', fromAddon.settings.user);
  tell('accounts');
}
function chooseAccount(list) {
  $('accounts').replaceChildren(...list.map(a => el('button', { type: 'button', textContent: a.name, onclick: () => { $('pickAccount').close(); tell('sync', a.user); } })));
  if (!$('pickAccount').open) $('pickAccount').showModal();
}
const refresh = mins => { if (addon && connected() && !busy && !document.hidden && Date.now() - (fromAddon.lastSync || 0) > mins * 60000) tell('sync', fromAddon.settings.user); };
setInterval(() => refresh(30), 60000);
$('getClose').onclick = () => { wantConnect = false; $('get').close(); };
$('pickClose').onclick = () => $('pickAccount').close();
drawConnect(); tell('hello');
