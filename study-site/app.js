const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const DAY = 864e5, db = new Promise((ok, no) => { const r = indexedDB.open('study-sync', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const store = async (mode, fn) => {
  const tx = (await db).transaction('kv', mode);
  return new Promise((ok, no) => {
    const req = fn(tx.objectStore('kv'));
    tx.oncomplete = () => ok(req.result);
    tx.onabort = () => {
      if(mode==='readwrite') {
        const alert=$('writeError');
        alert.hidden=false;
        alert.textContent='Changes could not be saved. Check available storage before closing this window.';
      }
      no(tx.error || new Error('Storage transaction canceled'));
    };
  });
};
const EMPTY = () => ({ saved: [], chat: [], filter: {}, feeds: [], courses: {}, items: {}, last: 0 });
let data = EMPTY(), picked = null, busy = false, shown = new Date(), me = null;
const dataKey = () => me.id === 'guest' ? 'data' : 'data:' + me.id;
const save = () => store('readwrite', s => s.put(data, dataKey()));
const when = t => new Date(t).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const say = t => { $('status').textContent = t; };
const items = () => Object.values(data.items).filter(i => data.courses[i.courseId]?.on);
const isStuff = i => (i.kind === 'book' || i.kind === 'notes') && !i.dueAt; // reading to keep, not work to do
const tasks = () => items().filter(i => !isStuff(i));
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

const PAGES = [["home", "dashPage", "navHome"], ["calendar", "app", "navCal"], ["todo", "todoPage", "navCal"], ["classes", "classPage", "navClasses"], ["library", "libraryPage", "navFiles"], ["reader", "readerPage", "navFiles"], ["progress", "progressPage", "navStudy"], ["study", "studyPage", "navStudy"], ["plan", "planPage", "navPlan"], ["settings", "menu", "menuBtn"]];
function draw() {
  applyLook(); if (!me) return;
  const has = Object.keys(data.courses).length > 0;
  const first = page === "calendar" || page === "home"; $("intro").hidden = has || !first; for (const [k, m, b] of PAGES) { $(m).hidden = page !== k || (first && !has); $(b).setAttribute("aria-current", PAGES.some(x => x[0] === page && x[2] === b)); } drawTabs(); sessions.render();
  $("syncBtn").hidden = !has || !(data.feeds?.length || connected()); $("remind").checked = !!data.remind;
  if (has || !first) { ({ settings: drawPrefs, home: drawDash, progress: drawProgress, library: drawLibrary, reader: drawReader, plan: drawPlan, classes: drawClasses, todo: drawTodo, study: drawStudy }[page] || (() => { drawCalendar(); drawView(); }))(); }
}

const questions = text => [...new Set(text.split('\n').map(s => s.trim()).filter(s => s.length > 8 && s.length < 500 && (/\?$/.test(s) || /^(?:Q(?:uestion)?\s*)?\d{1,3}[.):]\s*\S/i.test(s))))].map(s => s.replace(/^(?:Q(?:uestion)?\s*)?\d{1,3}[.):]\s*/i, ''));
function blanks(text) {
  const skip = /^(because|through|between|however|another|without|different|important|following|something|themselves|complete|question|questions|explain|describe)$/i;
  return text.split(/(?<=[^\d][.!])\s+|\n/).map(s => s.trim()).filter(s => s.length > 35 && s.length < 260 && !/\?$/.test(s) && !/^\d+[.)]/.test(s)).map(s => {
    const w = (s.match(/[A-Za-z]{6,}/g) || []).filter(x => !skip.test(x)).sort((a, b) => b.length - a.length)[0]; return w && { q: s.replace(w, '_____'), a: w };
  }).filter(Boolean).slice(0, 8);
}
const NOTE = { blocked: 'Google would not share this file. Open it, then add a copy with "Attach a file".', scan: 'This PDF is a scan with no readable text.', unsupported: 'This file type cannot be read yet.', blank: 'No words were found in this picture. Try again with more light.', badphoto: 'This picture could not be opened. Try a JPG or PNG.', offline: 'The picture reader could not download. Check your internet and add it again.', link: 'Open the link to see what is inside.' };

const photoUrls = new WeakMap(), photoViews = f => (f.photos || []).map(b => { if (!photoUrls.has(b)) photoUrls.set(b, URL.createObjectURL(b)); return el('img', { className: 'shot', src: photoUrls.get(b), alt: 'Your picture' }); });

$('wipe').onclick = async () => { if (!confirm('Delete all your classes, work and saved study tools? This cannot be undone.')) return; tell("forget"); fromAddon = {}; panels.clear(); aiStop?.abort(); openRec = null; $("result").replaceChildren(); page = "home"; data = EMPTY(); picked = null; await store('readwrite', s => { s.delete(IDBKeyRange.bound(dataKey() + ':notes:', dataKey() + ':notes:\uffff')); s.delete(filesIn(dataKey())); return s.delete(dataKey()); }); say(''); draw(); drawFeeds(); };
$('demo').onclick = async () => {
  const at = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.setHours(23, 59, 0, 0); };
  const mk = (id, courseId, title, dueAt, text, name, body) => ({ id, courseId, title, text, dueAt, files: name ? [{ id: id + 'f', name, status: 'read', text: body }] : [], added: [], done: false, dueWas: null });
  data = { ...data, last: 0, courses: { b: { id: 'b', name: 'Sample Biology', on: true }, h: { id: 'h', name: 'Sample History', on: true } }, items: Object.fromEntries([
    mk('s1', 'b', 'Chapter 5 worksheet', at(3), 'Read chapter 5, then answer every question.', 'Cells worksheet', 'Mitochondria release energy from food during cellular respiration.\nThe cell membrane controls which substances enter and leave the cell.\n1. What does the cell membrane do?\n2. Why do muscle cells need many mitochondria?\n3. Compare plant cells and animal cells.'),
    mk('s2', 'h', 'Essay outline', at(5), 'Outline a one-page essay. Why did the war start?'),
    mk('s3', 'b', 'Cell structure slides', null, 'Slides from class.', 'Cell structure', 'Chloroplasts capture sunlight and make sugar through photosynthesis.\nThe nucleus stores the genetic instructions for the whole cell.')].map(i => [i.id, i])) };
  data.items.s3.kind = 'notes'; sampleHistory(); picked = 's1'; await save(); say("Sample classes. They go away when you add your own."); draw();
};
