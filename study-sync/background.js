importScripts('files.js');
const CLASSROOM = 'https://classroom.google.com';
const DOCS = 'https://docs.google.com';
const DRIVE = 'https://drive.google.com';
const AUTO_GAP = 30 * 60 * 1000;      // automatic sync at most every 30 minutes
const MAX_ITEMS = 60;                 // most assignments opened in one sync
const SITE = "http://localhost:5180";
const START = { courses: {}, items: {}, settings: { auto: false, user: null }, lastSync: 0, accounts: null, reports: [] };

const load = async () => ({ ...START, ...(await chrome.storage.local.get(Object.keys(START))) });
const status = (text, busy = true) => chrome.storage.local.set({ status: { text, busy, at: Date.now() } });
let running = false, syncTab = null;

chrome.runtime.onInstalled.addListener(async () => {
  await status("", false);
  for (const t of await chrome.tabs.query({ url: SITE + "/*" })) chrome.scripting.executeScript({ target: { tabId: t.id }, files: ["site.js"] }).catch(() => {});
});
chrome.runtime.onStartup.addListener(() => status('', false));
chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: SITE }));

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type === "wait") { setTimeout(reply, Math.min(+msg.ms || 0, 2000)); return true; }
  const fromSite = sender.tab?.url?.startsWith(SITE + "/");
  if (fromSite && msg.type === "sync") sync(msg.user);
  if (fromSite && msg.type === "accounts") listAccounts();
  if (fromSite && msg.type === "forget") chrome.storage.local.clear();
  if (msg.type === 'opened' && sender.tab && sender.tab.id !== syncTab) onOpened(sender.tab.id, msg.url);
});

async function onOpened(tabId, url) {
  const { settings, lastSync, courses } = await load();
  if (!settings.auto || running) return;
  const user = +(url.match(/\/u\/(\d+)/) || [])[1] || 0;
  if (user !== settings.user) return;   // only the account the student picked
  if (Date.now() - lastSync > AUTO_GAP) return sync(user);
  const m = url.match(/\/c\/([^/]+)\/(a|m|sa|mc)\/([^/]+)/);
  if (m && courses[m[1]]?.on) { const r = await read(tabId); if (r?.detail) await saveItem(r.detail, user); }
}

// Finds which Google accounts are signed in, so the student can pick one. No class content is kept.
async function listAccounts() {
  if (running) return;
  running = true; const accounts = [];
  try {
    await status("Finding your Google accounts");
    syncTab = (await chrome.tabs.create({ url: "about:blank", active: false })).id;
    for (let user = 0; user < 5; user++) {
      const r = await visit(`${CLASSROOM}/u/${user}/h`).catch(e => { if (!user) throw e; });
      if (!r?.account || accounts.some(a => a.name === r.account)) { if (!user) accounts.push({ user, name: "My Google account" }); break; }
      accounts.push({ user, name: r.account });
    }
    await chrome.storage.local.set({ accounts });
    await status("", false);
  } catch (e) { await status(e.message, false); }
  const t = syncTab; syncTab = null; running = false; if (t) chrome.tabs.remove(t).catch(() => {});
}

const read = async tabId => (await chrome.scripting.executeScript({ target: { tabId }, files: ['extract.js'] }))[0]?.result;

async function visit(url) {
  await new Promise((done, fail) => {
    const finish = err => { clearTimeout(t); chrome.tabs.onUpdated.removeListener(on); err ? fail(err) : done(); };
    const on = (id, info) => { if (id === syncTab && info.status === 'complete') finish(); };
    const t = setTimeout(() => finish(new Error('A Classroom page took too long to load.')), 30000);
    chrome.tabs.onUpdated.addListener(on);
    chrome.tabs.update(syncTab, { url }).catch(finish);
  });
  const tab = await chrome.tabs.get(syncTab);
  if (!tab.url?.startsWith(CLASSROOM)) throw new Error('Please sign in to Google Classroom in this browser, then sync again.');
  return read(syncTab);
}

async function sync(user) {
  if (running) return;
  running = true;
  const before = await load();
  if (before.settings.user !== user) await chrome.storage.local.set({ courses: {}, items: {} });   // never mix two accounts
  await chrome.storage.local.set({ settings: { auto: true, user }, accounts: null });
  const reports = [];
  const base = `${CLASSROOM}/u/${user}`;
  try {
    await status('Opening Google Classroom');
    syncTab = (await chrome.tabs.create({ url: 'about:blank', active: false })).id;
    const home = await visit(`${base}/h`);
    reports.push(home.report);
    if (!home.courses.length) throw new Error('No classes found. Check that this Google account has classes.');
    const { courses } = await load();
    for (const c of home.courses) courses[c.id] = { on: true, ...courses[c.id], ...c };
    await chrome.storage.local.set({ courses });

    let opened = 0, seen = 0;
    for (const { id: cid } of home.courses) {
      const c = courses[cid];
      if (!c.on) continue;
      await status(`Checking ${c.name}`);
      const list = await visit(`${base}/w/${cid}/t/all`);
      reports.push(list.report);
      for (const it of list.items) {
        const known = (await load()).items[it.id];
        seen++;
        if (known && known.sig === it.sig && Date.now() - known.checked < 12 * 36e5) continue;   // nothing new on this row
        if (opened++ >= MAX_ITEMS) break;
        await status(`Reading ${c.name}: ${list.items.indexOf(it) + 1} of ${list.items.length}`);
        for (const kind of it.kind ? [it.kind] : known ? [known.kind] : ['a', 'm', 'sa', 'mc']) {
          const r = await visit(`${base}/c/${cid}/${kind}/${it.id}/details`);
          reports.push(r.report);
          if (r.detail) { await saveItem({ ...r.detail, sig: it.sig }, user); break; }
        }
      }
    }
    await chrome.storage.local.set({ lastSync: Date.now() });
    await status(seen ? 'Up to date' : 'Your classes were found, but no assignments were found in them.', false);
  } catch (e) {
    await chrome.storage.local.set({ lastSync: Date.now() });
    await status(e.message, false);
  } finally {
    await chrome.storage.local.set({ reports: reports.slice(-40) });
    const t = syncTab; syncTab = null; running = false;
    if (t) chrome.tabs.remove(t).catch(() => {});
  }
}

async function saveItem(d, user) {
  const old = (await load()).items[d.id];
  const files = [];
  for (const f of d.files) {
    const had = old?.files.find(x => x.id === f.id);
    const fresh = await download(f, user);
    files.push({ ...f, ...(fresh.status === 'read' || had?.status !== 'read' ? fresh : { status: had.status, text: had.text }) });
  }
  const { items } = await load();
  const dueAt = parseDue(d.due);
  items[d.id] = { ...d, sig: d.sig ?? old?.sig, files, dueAt, seen: old?.seen || Date.now(), checked: Date.now(), done: old?.done || false, added: old?.added || [],
    dueWas: old && old.dueAt !== dueAt ? old.due || 'no due date' : old?.dueWas || '' };
  await chrome.storage.local.set({ items });
}

async function download(f, user) {
  const url = { document: `${DOCS}/document/d/${f.id}/export?format=txt&authuser=${user}`,
    presentation: `${DOCS}/presentation/d/${f.id}/export/txt?authuser=${user}`,
    spreadsheets: `${DOCS}/spreadsheets/d/${f.id}/export?format=csv&authuser=${user}`,
    file: `${DRIVE}/uc?export=download&id=${f.id}&authuser=${user}` }[f.type];
  if (!url) return { status: 'link' };
  try {
    const r = await fetch(url, { credentials: 'include' });
    if (!r.ok) return { status: 'blocked' };
    if (+r.headers.get('content-length') > 40e6) return { status: 'unsupported' };
    const buf = await r.arrayBuffer(), out = await fileToText(buf);
    if (out.status === "pdf" && buf.byteLength < 15e6) { let s = ""; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); out.pdf = btoa(s); }   // the page reads PDFs
    return out;
  } catch { return { status: 'blocked' }; }
}

function parseDue(s, now = new Date()) {
  if (!s) return null;
  const time = s.match(/(\d{1,2})(?::(\d{2}))?\s*([AP])\.?M/i) || s.match(/\b(\d{1,2}):(\d{2})\b/);
  let d = new Date(now); d.setHours(23, 59, 0, 0);
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const low = s.toLowerCase();
  const md = low.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/), dm = low.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/);
  if (md || dm) {
    const mon = months.indexOf(md ? md[1] : dm[2]), day = +(md ? md[2] : dm[1]), yr = low.match(/\b(20\d{2})\b/);
    d.setFullYear(yr ? +yr[1] : now.getFullYear(), mon, day);
    if (!yr && now - d > 183 * 864e5) d.setFullYear(d.getFullYear() + 1);
    if (!yr && d - now > 183 * 864e5) d.setFullYear(d.getFullYear() - 1);
  } else if (/tomorrow/.test(low)) d.setDate(d.getDate() + 1);
  else if (/yesterday/.test(low)) d.setDate(d.getDate() - 1);
  else if (!/today/.test(low)) {
    const w = days.findIndex(x => low.includes(x));
    if (w >= 0) d.setDate(d.getDate() + ((w - d.getDay() + 7) % 7));
    else if (!time) return null;
  }
  if (time) d.setHours(time[3] ? (+time[1] % 12) + (/p/i.test(time[3]) ? 12 : 0) : +time[1], +(time[2] || 0));
  return d.getTime();
}
