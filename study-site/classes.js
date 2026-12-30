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
  await save(); $('classDialog').close(); say(`Saved ${name}`); show('classes');
};
$('cRemove').onclick = async () => {
  const c = editClass, mine = Object.values(data.items).filter(i => i.courseId === c.id);
  if (linked(c)) c.on = false;
  else { if (!confirm(`Delete "${c.name}"${mine.length ? ` and its ${mine.length} assignment${mine.length > 1 ? 's' : ''}` : ''}? This cannot be undone.`)) return; for (const i of mine) delete data.items[i.id]; delete data.courses[c.id]; }
  await save(); $('classDialog').close(); say(linked(c) ? `${c.name} is hidden. Turn it back on in Settings.` : `Deleted ${c.name}`); draw();
};
$('classCancel').onclick = () => $('classDialog').close();
$('introClass').onclick = () => openWelcome(); $('newClass').onclick = () => openClass();

function row(i) {
  const c = data.courses[i.courseId], box = el('input', { type: 'checkbox', checked: i.done, onchange: () => { i.done = box.checked; save(); draw(); } }); box.setAttribute('aria-label', 'Done: ' + i.title);
  return el('div', { className: 'workRow' + (i.done ? ' isDone' : '') }, box, dot(c), el('button', { onclick: () => go(i) }, i.title), el('span', { className: !i.done && i.dueAt && i.dueAt < Date.now() ? 'late' : 'soft', textContent: i.dueAt ? new Date(i.dueAt).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : '' }));
}
const byDue = (a, b) => (a.dueAt || Infinity) - (b.dueAt || Infinity);
function drawClasses() {
  $('classCards').replaceChildren(...(Object.keys(data.courses).length ? [] : [el('p', { textContent: 'No classes yet. Add your first one to get started.' })]), ...Object.values(data.courses).filter(c => c.on).map(c => {
    const stuff = items().filter(i => i.courseId === c.id && isStuff(i)), work = tasks().filter(i => i.courseId === c.id), left = work.filter(i => !i.done).sort(byDue), when = [c.teacher, c.days?.map(d => DAYS[d]).join(', '), clock(c.time)].filter(Boolean).join(', ');
    return el('section', { className: 'classCard' }, el('div', { className: 'classHead' }, dot(c), el('h2', { textContent: c.name }), el('button', { textContent: 'Edit', onclick: () => openClass(c) })),
      el('p', { className: 'soft', textContent: when }), ...left.map(row), ...(left.length ? [] : [el('p', { textContent: work.length ? 'All done.' : 'Nothing to do yet.' })]),
      ...(work.length > left.length ? [el('details', {}, el('summary', { textContent: `Done (${work.length - left.length})` }), ...work.filter(i => i.done).map(row))] : []),
      ...(stuff.length ? [el('details', {}, el('summary', { textContent: `Books, slides and notes (${stuff.length})` }), ...stuff.map(i => el('div', { className: 'workRow' }, el('button', { textContent: i.title, onclick: () => go(i) }))))] : []),
      el('div', { className: 'actions' }, el('button', { textContent: 'Add work', onclick: () => { openAdd(); $('fClass').value = c.name; } }), ...(sourceText('class:' + c.id).text ? [el('button', { textContent: 'Quiz me', onclick: () => openStudy('test', 'class:' + c.id) }), el('button', { textContent: 'Flashcards', onclick: () => openStudy('cards', 'class:' + c.id) })] : [])));
  }));
}
function todayView() {
  const today = new Date(), end = new Date().setHours(23, 59, 59) + 7 * DAY, open = tasks().filter(i => !i.done).sort(byDue);
  const meet = Object.values(data.courses).filter(c => c.on && c.days?.includes(today.getDay())).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const late = open.filter(i => i.dueAt && i.dueAt < today), soon = open.filter(i => i.dueAt >= today && i.dueAt <= end), study = open.filter(i => studyOn(i, new Date().setHours(0, 0, 0, 0)));
  const part = (t, list) => list.length ? [el('h3', { textContent: t }), ...list] : [];
  return [el('h1', { textContent: 'Today' }), el('p', { className: 'soft', textContent: today.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) }),
    ...part('Classes', meet.map(c => el('div', { className: 'workRow' }, dot(c), el('span', { textContent: c.name }), el('span', { className: 'soft', textContent: clock(c.time) })))),
    ...part('Past due', late.map(row)), ...part('Study today', study.map(row)), ...part("Flashcards to review", dueCards().map(({ r, n }) => el("div", { className: "workRow" }, el("button", { onclick: () => { openStudy("cards", ""); showRec(r); } }, r.name), el("span", { className: "soft", textContent: n + (n > 1 ? " cards" : " card") })))), ...part('Due in the next 7 days', soon.map(row)),
    ...(late.length + soon.length ? [] : [el('p', { textContent: 'Nothing due in the next 7 days.' })])];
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
  data.remind = $('remind').checked; $('remindMsg').textContent = 'Reminders show while this page is open.'; await save(); remind();
};
setInterval(remind, 5 * 60000);
