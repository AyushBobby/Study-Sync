// Classes page, Today view and reminders.
const COLORS = ['#3b82f6', '#e0594f', '#1f9d6b', '#b7791f', '#9357d6', '#0f8fa8', '#d1498b', '#6b7280'], DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const colorOf = c => c.color || COLORS[Object.keys(data.courses).indexOf(c.id) % COLORS.length];
const dot = c => { const d = el('span', { className: 'dot' }); d.style.background = colorOf(c); return d; };
const clock = t => t ? new Date('2000-01-01T' + t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
const linked = c => Object.values(data.items).some(i => i.courseId === c.id && /^(gc|feed)-/.test(i.id));
let page = 'home', editClass = null;
function show(p) { page = p; draw(); }

function openClass(c) {
  editClass = c || null; $('classForm').reset(); $('classMsg').textContent = '';
  $('classTitle').textContent = c ? 'Edit class' : 'Add a class';
  $('cName').value = c?.name || ''; $('cTeacher').value = c?.teacher || ''; $('cTime').value = c?.time || '';
  for (const b of document.querySelectorAll('#cDays input')) b.checked = !!c?.days?.includes(+b.value);
  const now = c ? colorOf(c) : COLORS[Object.keys(data.courses).length % COLORS.length];
  for (const b of document.querySelectorAll('#cColors input')) b.checked = b.value === now;
  $('cRemove').hidden = !c; $('cRemove').textContent = c && linked(c) ? 'Hide class' : 'Delete class';
  $('classDialog').showModal(); $('cName').focus();
}
$('cDays').append(...DAYS.map((d, n) => el('label', {}, el('input', { type: 'checkbox', value: n }), d)));
$('cColors').append(...COLORS.map((c, n) => { const i = el('input', { type: 'radio', name: 'color', value: c }); i.style.accentColor = c; i.style.background = c; i.setAttribute('aria-label', 'Color ' + (n + 1)); return i; }));
$('classForm').onsubmit = async e => {
  e.preventDefault();
  const name = $('cName').value.trim(), msg = t => { $('classMsg').textContent = t; $('cName').focus(); };
  if (!name) return msg('Give the class a name first.');
  if (Object.values(data.courses).some(c => c !== editClass && !['b', 'h'].includes(c.id) && c.name.toLowerCase() === name.toLowerCase())) return msg('You already have a class with that name.');
  if (!editClass) dropSample();
  const id = editClass?.id || newId();
  data.courses[id] = { ...data.courses[id], id, name, on: true, teacher: $('cTeacher').value.trim(), time: $('cTime').value, days: [...document.querySelectorAll('#cDays input:checked')].map(b => +b.value), color: document.querySelector('#cColors input:checked')?.value };
  await save(); $('classDialog').close(); say(`Saved ${name}`); atClass = id; show('classes');
};
$('cRemove').onclick = async () => {
  const c = editClass, mine = Object.values(data.items).filter(i => i.courseId === c.id);
  if (linked(c)) c.on = false;
  else { if (!confirm(`Delete "${c.name}"${mine.length ? ` and its ${mine.length} assignment${mine.length > 1 ? 's' : ''}` : ''}? This cannot be undone.`)) return; for (const i of mine) { dropFiles(i); delete data.items[i.id]; } delete data.courses[c.id]; }
  await save(); $('classDialog').close(); say(linked(c) ? `${c.name} is hidden. Turn it back on in Settings.` : `Deleted ${c.name}`); draw();
};
$('classCancel').onclick = () => $('classDialog').close();
$('introClass').onclick = () => openWelcome(); $('newClass').onclick = () => openClass();

function row(i) {
  const c = data.courses[i.courseId], box = el('input', { type: 'checkbox', checked: i.done, onchange: () => setDone(i, box.checked) }); box.setAttribute('aria-label', 'Done: ' + i.title);
  return el('div', { className: 'workRow' + (i.done ? ' isDone' : '') }, box, dot(c), el('button', { onclick: () => go(i) }, i.title), el('span', { className: !i.done && i.dueAt && i.dueAt < Date.now() ? 'late' : 'soft', textContent: i.dueAt ? new Date(i.dueAt).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : '' }));
}
const byDue = (a, b) => (a.dueAt || Infinity) - (b.dueAt || Infinity);
// All classes at a glance, or one class with its work, files and study tools together.
function drawClasses() {
  const c = data.courses[atClass]; $('classTop').hidden = !!c?.on; $('classCards').className = c?.on ? 'oneClass' : 'classGrid';
  if (c?.on) return drawOneClass(c);
  const cs = Object.values(data.courses).filter(c => c.on);
  $('classCards').replaceChildren(...(cs.length ? [] : [p('No classes yet. Add your first one to get started.')]), ...cs.map(c => {
    const left = tasks().filter(i => i.courseId === c.id && !i.done).sort(byDue), files = allFiles().filter(x => x.i.courseId === c.id).length, next = left[0], b = btn('', () => openClassPage(c), 'classTile'); b.style.setProperty('--c', colorOf(c));
    b.append(el('b', { textContent: c.name }), el('span', { textContent: next ? `Next: ${next.title}${next.dueAt ? ', ' + new Date(next.dueAt).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : ''}` : 'Nothing due' }), el('small', { textContent: `${left.length} to do · ${files} file${files === 1 ? '' : 's'}` })); return b;
  }));
}
function drawOneClass(c) {
  const work = tasks().filter(i => i.courseId === c.id), left = work.filter(i => !i.done).sort(byDue), done = work.filter(i => i.done), files = allFiles().filter(x => x.i.courseId === c.id), bare = items().filter(i => i.courseId === c.id && isStuff(i) && !i.files.length && !i.added.length), made = (data.saved || []).filter(r => r.courseId === c.id), weak = weakest().filter(s => s.courseId === c.id).slice(0, 4), src = 'class:' + c.id, has = !!sourceText(src).text;
  const card = (t, action, ...kids) => el('section', { className: 'dash' }, el('div', { className: 'dashHead' }, el('h2', { textContent: t }), ...(action ? [action] : [])), ...kids);
  $('classCards').replaceChildren(btn('← All classes', () => { atClass = null; draw(); }, 'back allBack'),
    el('header', { className: 'itemHead classTitle' }, el('div', {}, el('h1', {}, dot(c), c.name), p([c.teacher, c.days?.map(d => DAYS[d]).join(', '), clock(c.time)].filter(Boolean).join(' · '), 'soft')), el('div', { className: 'actions' }, btn('Ask about this class', () => { openChat(); $('chatSrc').value = src; if (!$('chatSrc').value) $('chatSrc').value = ''; }), btn('Edit', () => openClass(c)))),
    el('div', { className: 'dashGrid' },
      card('To do', null, ...(left.length ? left.map(row) : [p(done.length ? 'All done.' : 'Nothing to do yet.', 'soft')]), ...(done.length ? [el('details', {}, el('summary', { textContent: `Done (${done.length})` }), ...done.map(row))] : [])),
      card('Files', null, ...files.map(({ f, i }) => fileRow(f, i, Object.assign([], { note: i.title === f.name.replace(/\.[^.]+$/, '') ? '' : i.title }))), ...bare.map(i => el('div', { className: 'workRow' }, btn(i.title, () => go(i)))), ...(files.length || bare.length ? [] : [p('Add slides, a chapter or a worksheet to read it here and ask about it.', 'soft')])),
      Object.assign(card('Study', null, el('div', { className: 'picks' }, ...['learn', 'test', 'cards'].map(t => toolBtn(t, has ? src : ''))), ...(has ? [] : [p('Add a file first, and these will use it.', 'soft')]), ...(made.length ? [el('h3', { textContent: 'Made for this class' }), ...made.slice(0, 8).map(savedRow)] : [])), { className: 'dash wide' }),
      ...(weak.length ? [card('Worth a review', null, ...weak.map(s => el('div', { className: 'workRow' }, btn(s.topic, () => openStuck({ topic: s.topic, courseId: c.id })), bar(s.level))))] : [])));
}

// Reminders: work while this page is open in a tab.
function remind() {
  const marks = (data.remindAt || [24]).slice().sort((a, b) => a - b); if (!data.remind || !('Notification' in window) || Notification.permission !== 'granted') return;
  let changed = false;
  for (const i of items()) { if (i.done || !(i.dueAt > Date.now())) continue; const m = marks.find(h => i.dueAt - Date.now() <= h * 36e5), id = `${i.dueAt}:${m}`; if (m == null || i.told === id) continue; new Notification(`Due soon: ${i.title}`, { body: `${data.courses[i.courseId].name}, ${when(i.dueAt)}` }); i.told = id; changed = true; }
  if (changed) save();
}
$('remind').onchange = async () => {
  if ($('remind').checked && (!('Notification' in window) || await Notification.requestPermission() !== 'granted')) { $('remind').checked = false; $('remindMsg').textContent = 'Chrome is blocking notifications for this page. Allow them from the icon next to the address.'; return; }
  data.remind = $('remind').checked; $('remindMsg').textContent = 'Reminders show while this page is open.'; $('remindAt').disabled = !data.remind; await save(); remind();
};
setInterval(remind, 5 * 60000);
