// Calendar links from Canvas or Google Calendar. Paste once; deadlines are checked again every 15 minutes while this page is open.
const cleanLink = s => s.trim().replace(/^webcals?:/i, 'https:').replace(/^http:/i, 'https:');
let feedsBusy = false;
async function readFeed(f) {
  const r = await fetch('/feed', { method: 'POST', headers: { 'X-Study-Sync': '1' }, body: f.url }).catch(() => { throw new Error('Could not reach the calendar. Check your internet connection.'); });
  const text = await r.text(); if (!r.ok) throw new Error(text || 'That link did not open.');
  const label = (text.match(/^X-WR-CALNAME(?:;[^:\r\n]*)?:(.*)$/m) || [])[1]?.trim().replace(/\\([,;\\])/g, '$1');
  const google = /calendar\.google\.com/.test(f.url);
  f.name = label || f.name || (google ? 'Google Calendar' : 'Canvas'); f.checked = Date.now();
  const seen = new Set(); let count = 0;
  for (const e of readCalendar(text)) {
    const id = `feed-${f.id}-${e.uid}`, title = e.title.replace(/^(assignment|question|quiz):\s*/i, ''), was = data.items[id];
    if (e.dueAt < Date.now() - 120 * DAY && !was) continue;
    // The add-on already has the full version of this one.
    if (Object.values(data.items).some(i => i.id.startsWith('gc-') && i.title === title && i.dueAt && sameDay(i.dueAt, e.dueAt))) continue;
    seen.add(id); count++;
    data.items[id] = { files: [], added: [], done: false, dueWas: null, ...was, id, courseId: classId(e.course === 'My calendar' ? f.name : e.course), title, text: e.text.replace(/<[^>]+>/g, ' ').trim(), url: e.url || (e.text.match(/https:\/\/classroom\.google\.com\/\S+/) || [''])[0], dueAt: e.dueAt, ...(was && was.dueAt !== e.dueAt ? { dueWas: was.dueAt } : {}) };
  }
  // Work the teacher removed disappears; past work stays because feeds often drop old dates.
  for (const i of Object.values(data.items)) if (i.id.startsWith(`feed-${f.id}-`) && !seen.has(i.id) && i.dueAt > Date.now()) delete data.items[i.id];
  return count;
}
async function refreshFeeds() {
  if (!me || feedsBusy || !data.feeds?.length) return;
  feedsBusy = true; let bad = '';
  say('Checking your calendars');
  for (const f of data.feeds) try { await readFeed(f); f.error = ''; } catch (e) { f.error = e.message; bad = `${f.name}: ${e.message}`; }
  await save(); feedsBusy = false;
  say(bad || `Up to date, checked ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`); draw(); drawFeeds();
}
async function addFeed() {
  if (location.protocol === 'file:') { $('feedMsg').textContent = 'Use the Mac or Windows launcher to subscribe to a calendar.'; return; }
  const url = cleanLink($('feedUrl').value), msg = t => { $('feedMsg').textContent = t; };
  if (!url) { msg('Paste your calendar link first.'); return $('feedUrl').focus(); }
  if (/calendar\.google\.com\/calendar\/(u\/\d+\/)?(r|embed)/.test(url)) return msg('That is the calendar page, not the link. In its settings, copy "Secret address in iCal format".');
  data.feeds ||= [];
  if (data.feeds.some(f => f.url === url)) return msg('You already added that calendar.');
  if (feedsBusy) return msg('Still checking your other calendars. Try again in a moment.');
  feedsBusy = true; $('feedAdd').disabled = true; msg('Reading your calendar');
  const f = { id: crypto.randomUUID().slice(0, 8), url };
  try {
    const n = await readFeed(f); if (n) dropSample();
    data.feeds.push(f); await save();
    $('feedUrl').value = ''; msg(''); $('feedDialog').close();
    say(n ? `Added ${n} from ${f.name}` : `${f.name} is connected, but it has nothing on it yet.`); draw(); drawFeeds();
  } catch (e) { msg(e.message); }
  feedsBusy = false; $('feedAdd').disabled = false;
}
function drawFeeds() {
  const list = data.feeds || [];
  $('feedList').replaceChildren(...list.map(f => el('div', { className: 'feedRow' }, el('span', { textContent: f.name + (f.error ? ' (not updating)' : '') }), el('button', { textContent: 'Remove', onclick: async () => {
    if (!confirm(`Remove "${f.name}" and its deadlines from Study Sync?`)) return;
    data.feeds = data.feeds.filter(x => x.id !== f.id); for (const id of Object.keys(data.items)) if (id.startsWith(`feed-${f.id}-`)) delete data.items[id];
    for (const c of Object.keys(data.courses)) if (isLocal(c) && !Object.values(data.items).some(i => i.courseId === c)) delete data.courses[c];
    await save(); draw(); drawFeeds();
  } }))));
  if (!list.length) $('feedList').append(el('p', { className: 'soft', textContent: 'No calendars connected yet.' }));
}
const openFeeds = () => { $('feedMsg').textContent = ''; $('feedDialog').showModal(); };
$("feedMore").onclick = openFeeds;
$('syncBtn').onclick = () => { refreshFeeds(); if (addon && connected()) tell('sync', fromAddon.settings.user); };
$('feedAdd').onclick = addFeed; $('feedUrl').onkeydown = e => { if (e.key === 'Enter') addFeed(); };
$('feedClose').onclick = () => $('feedDialog').close();
$('useAddon').onclick = () => { $('feedDialog').close(); connect(); };
setInterval(() => { if (!document.hidden) refreshFeeds(); }, 15 * 60000);
// Start here: sign-in state first, then saved work.
chain = boot().catch(error=>{
  const alert=$('writeError');
  alert.hidden=false;
  alert.textContent='Study Sync could not start. Open it in a regular Chrome window with browser storage enabled. If you opened the portable file, try the desktop launcher.';
  console.error(error);
});
