// The calendar, the edit card used by the calendar and to-do list, and undo.
const dayOf = t => new Date(t).setHours(0, 0, 0, 0), addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return +d; };
const isSynced = i => /^(gc-|feed-)/.test(i.id); // the teacher's calendar decides these dates
const hasTime = i => { const d = new Date(i.dueAt); return !(d.getHours() === 23 && d.getMinutes() === 59); };
const shortTime = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), shortDay = t => new Date(t).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
const isLate = i => !i.done && !!i.dueAt && i.dueAt < Date.now();
let calDay = dayOf(Date.now());

// A small message with Undo. Removing files waits until the message is gone.
let toastEnd = null, toastTimer = 0;
function toast(text, undo, end) {
  closeToast(); const mine = data; toastEnd = end || null;
  $('toast').replaceChildren(el('span', { textContent: text }), ...(undo ? [btn('Undo', () => { toastEnd = null; closeToast(); if (mine === data) undo(); })] : [])); $('toast').hidden = false; toastTimer = setTimeout(closeToast, 7000);
}
function closeToast() { clearTimeout(toastTimer); $('toast').hidden = true; const f = toastEnd; toastEnd = null; f?.(); }

function setDone(i, on) {
  i.done = on;
  if (on && data.block?.id === i.id) delete data.block;
  if (on && i.repeat && i.dueAt && !i.nextId) {
    let at = i.dueAt; do at = addDays(at, +i.repeat); while (at < dayOf(Date.now()));
    i.nextId = newId(); data.items[i.nextId] = copyOf(i, i.nextId, at);
  } else if (!on && i.nextId) { if (data.items[i.nextId] && !data.items[i.nextId].done) delete data.items[i.nextId]; i.nextId = null; }
  save(); draw(); if (on) toast(`Done: ${i.title}`, () => setDone(i, false)); else closeToast();
}
const copyOf = (i, id, dueAt) => ({ ...i, id, dueAt, done: false, doing: false, pin: false, nextId: null, told: null, dueWas: null, files: [], added: [], steps: (i.steps || []).map(s => ({ ...s, done: false })) });
function moveTo(i, day) {
  const was = i.dueAt, t = was ? new Date(was) : null; let at = null; if (day != null) { at = new Date(day); at.setHours(t ? t.getHours() : 23, t ? t.getMinutes() : 59, 0, 0); at = +at; }
  if (at === was) return; i.dueAt = at; save(); draw(); toast(at ? `Moved to ${shortDay(at)}` : 'Due date removed', () => { i.dueAt = was; save(); draw(); });
}
function removeItem(i) { delete data.items[i.id]; if (picked === i.id) { picked = null; page = backTo; } save(); draw(); toast(`Deleted ${i.title}`, () => { data.items[i.id] = i; save(); draw(); }, () => dropFiles(i)); }

// One line of typing becomes a piece of work. Used by the to-do list and by each day.
function readLine(raw, day, cls) {
  const d = quickDate(raw.trim()), title = (d.rest.trim() || raw.trim()).replace(/^./, c => c.toUpperCase()), at = d.at || (day ? new Date(day).setHours(23, 59, 0, 0) : null), kind = guessKind(title, '');
  return { title, at, kind: stuffKind(kind) ? 'work' : kind, course: guessClass(raw, '', myClasses())?.name || cls || '' };
}
function addLine(raw, day, cls) {
  if (!raw.trim()) return null; dropSample(); const r = readLine(raw, day, cls), id = newId(), courseId = classId(r.course); data.courses[courseId].on = true;
  const i = data.items[id] = { id, courseId, title: r.title, kind: r.kind, text: '', url: '', files: [], added: [], done: false, dueWas: null, dueAt: r.at, importance: 0, difficulty: 0 };
  save(); draw(); toast(`Added ${i.title}${i.dueAt ? ', due ' + shortDay(i.dueAt) : ''}`, () => { delete data.items[id]; save(); draw(); }); return i;
}

// A row with a checkbox. Clicking it opens the edit card.
function dueLabel(i) {
  if (!i.dueAt) return ''; const n = Math.round((dayOf(i.dueAt) - dayOf(Date.now())) / DAY), t = hasTime(i) ? ', ' + shortTime(i.dueAt) : '';
  if (isLate(i) && n < 0) return n === -1 ? '1 day late' : `${-n} days late`;
  return (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 1 && n < 7 ? new Date(i.dueAt).toLocaleDateString([], { weekday: 'long' }) : new Date(i.dueAt).toLocaleDateString([], { month: 'short', day: 'numeric' })) + t;
}
function doneBox(i) { const b = el('input', { type: 'checkbox', className: 'tick', checked: i.done, onchange: () => setDone(i, b.checked) }); b.setAttribute('aria-label', 'Done: ' + i.title); return b; }
function taskRow(i, extra) {
  const open = btn('', () => openCard(i), 'taskOpen'), bits = [data.courses[i.courseId].name, i.steps?.length ? `${i.steps.filter(s => s.done).length} of ${i.steps.length} steps` : '', i.done ? '' : span(minutesLeft(i)), i.repeat ? 'Repeats' : '', i.list, i.pin ? 'First' : ''].filter(Boolean);
  open.append(el('b', { textContent: i.title }), el('small', {}, dot(data.courses[i.courseId]), bits.join(' · ')));
  const r = el('div', { className: 'taskRow' + (i.done ? ' isDone' : '') }, doneBox(i), open, ...(i.importance ? [el('span', { className: 'flag f' + i.importance, textContent: LEVEL.importance[i.importance] })] : []), ...(i.dueAt ? [el('span', { className: 'dueTag' + (isLate(i) ? ' isLate' : sameDay(i.dueAt, Date.now()) && !i.done ? ' isToday' : ''), textContent: dueLabel(i), title: when(i.dueAt) })] : []), ...(extra ? [extra] : []));
  return dragOn(r, i);
}

// Drag work onto a day to change its due date.
let dragged = null;
function dragOn(n, i) { if (isSynced(i)) return n; n.draggable = true; n.ondragstart = e => { dragged = i.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', i.title); setTimeout(() => document.body.classList.add('dragging')); }; n.ondragend = () => { dragged = null; document.body.classList.remove('dragging'); }; return n; }
function dropOn(n, day) {
  n.ondragover = e => { if (dragged) { e.preventDefault(); n.classList.add('over'); } }; n.ondragleave = e => { if (!n.contains(e.relatedTarget)) n.classList.remove('over'); };
  n.ondrop = e => { n.classList.remove('over'); const i = data.items[dragged]; if (!i) return; e.preventDefault(); dragged = null; document.body.classList.remove('dragging'); moveTo(i, day); }; return n;
}

function chip(i, study) {
  const c = data.courses[i.courseId], b = btn('', e => { e.stopPropagation(); openCard(i); }, 'chip' + (study ? ' study' : '') + (i.done ? ' done' : '') + (!study && isLate(i) ? ' isLate' : ''));
  b.append(el('span', { textContent: (study ? 'Study: ' : data.calView === 'week' && i.dueAt && hasTime(i) ? shortTime(i.dueAt) + ' ' : '') + i.title })); b.title = `${c.name}: ${i.title}${!study && i.dueAt && hasTime(i) ? ', ' + shortTime(i.dueAt) : ''}${study ? `. Due ${shortDay(i.dueAt)}` : ''}`; b.style.setProperty('--c', colorOf(c));
  return study ? b : dragOn(b, i);
}
// Study days before a due date: more of them for tests, projects and essays.
const studyOn = (i, day) => !i.done && !i.plain && !!i.dueAt && day < dayOf(i.dueAt) && studyPlan(i).includes(day);
function pickDay(t) { calDay = dayOf(t); shown = new Date(calDay); }
function drawCalendar() {
  if (data.items[picked]) return;
  const week = data.calView === 'week', y = shown.getFullYear(), m = shown.getMonth(), all = tasks(), study = data.calStudy !== false, today = dayOf(Date.now());
  const start = week ? addDays(calDay, -new Date(calDay).getDay()) : +new Date(y, m, 1 - new Date(y, m, 1).getDay()), count = week ? 7 : Math.ceil((new Date(y, m, 1).getDay() + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  const end = addDays(start, 6), short = t => new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' });
  $('month').textContent = week ? `${short(start)} to ${short(end)}` : shown.toLocaleDateString([], { month: 'long', year: 'numeric' });
  for (const b of $('calViews').children) b.setAttribute('aria-pressed', b.dataset.v === (week ? 'week' : 'month')); $('prev').setAttribute('aria-label', week ? 'Previous week' : 'Previous month'); $('next').setAttribute('aria-label', week ? 'Next week' : 'Next month'); $('calStudy').checked = study;
  const cells = DAYS.map(d => el('div', { className: 'dow', textContent: d }));
  for (let n = 0; n < count; n++) {
    const t = addDays(start, n), d = new Date(t), due = all.filter(i => i.dueAt && sameDay(i.dueAt, t)).sort((a, b) => a.done - b.done || a.dueAt - b.dueAt), prep = study ? all.filter(i => studyOn(i, t)) : [], every = [...due.map(i => chip(i)), ...prep.map(i => chip(i, true))], fit = week || every.length <= 3 ? every.length : 2;
    const num = btn(d.getDate(), () => {}, 'num'); num.dataset.t = t; num.tabIndex = t === calDay ? 0 : -1; num.setAttribute('aria-label', `${d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}, ${due.length} due`); num.setAttribute('aria-pressed', t === calDay);
    const cell = el('div', { className: 'day' + (!week && d.getMonth() !== m ? ' out' : '') + (t === today ? ' now' : '') + (t === calDay ? ' sel' : ''), onclick: () => { calDay = t; draw(); $('grid').querySelector('.sel .num')?.focus({ preventScroll: true }); } }, el('div', { className: 'dayTop' }, num, el('span', { className: 'dayName', textContent: DAYS[d.getDay()] })), ...every.slice(0, fit), ...(every.length > fit ? [el('span', { className: 'moreDue', textContent: `+${every.length - fit} more` })] : []));
    cells.push(dropOn(cell, t));
  }
  $('grid').className = week ? 'week' : ''; $('grid').replaceChildren(...cells);
  const none = all.filter(i => !i.dueAt && !i.done); $('undated').replaceChildren(...(none.length ? [el('h2', { textContent: 'No due date' }), ...none.map(i => chip(i))] : [])); dropOn($('undated'), null);
}
$('grid').onkeydown = e => {
  const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!by || !e.target.classList.contains('num')) return;
  e.preventDefault(); pickDay(addDays(+e.target.dataset.t, by)); draw(); $('grid').querySelector('.sel .num')?.focus();
};
const turn = n => { if (data.calView === 'week') pickDay(addDays(calDay, 7 * n)); else { shown = new Date(shown.getFullYear(), shown.getMonth() + n, 1); const now = new Date(); calDay = shown.getMonth() === now.getMonth() && shown.getFullYear() === now.getFullYear() ? dayOf(now) : +shown; } draw(); };
$('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1); $('today').onclick = () => { pickDay(Date.now()); draw(); };
for (const b of $('calViews').children) b.onclick = () => { data.calView = b.dataset.v; shown = new Date(calDay); save(); draw(); };
$('calStudy').onchange = () => { data.calStudy = $('calStudy').checked; save(); draw(); };

// The day you clicked, with a box to add to it.
function dayView() {
  const t = calDay, now = t === dayOf(Date.now()), d = new Date(t), open = tasks().filter(i => !i.done).sort(byDue), due = tasks().filter(i => i.dueAt && sameDay(i.dueAt, t)).sort((a, b) => a.done - b.done || byDue(a, b));
  const meet = Object.values(data.courses).filter(c => c.on && c.days?.includes(d.getDay())).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')), study = open.filter(i => studyOn(i, t));
  const late = now ? open.filter(i => isLate(i) && !sameDay(i.dueAt, t)) : [], soon = now ? open.filter(i => i.dueAt >= addDays(t, 1) && i.dueAt < addDays(t, 8)) : [], cards = now ? dueCards() : [];
  const part = (name, list) => list.length ? [el('h3', { textContent: name }), ...list] : [], full = d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  const box = el('input', { type: 'text', autocomplete: 'off', placeholder: 'Add something due this day' }); box.setAttribute('aria-label', `Add something due ${full}`);
  const form = el('form', { className: 'dayAdd', onsubmit: e => { e.preventDefault(); if (addLine(box.value, t)) $('view').querySelector('.dayAdd input')?.focus({ preventScroll: true }); else box.focus(); } }, box, el('button', { textContent: 'Add' }));
  return [el('h1', { textContent: now ? 'Today' : d.toLocaleDateString([], { weekday: 'long' }) }), p(now ? full : d.toLocaleDateString([], { month: 'long', day: 'numeric' }), 'soft'), form,
    ...part('Past due', late.map(i => taskRow(i))), ...part('Due', due.map(i => taskRow(i))), ...(due.length ? [] : [p(now ? 'Nothing due today.' : 'Nothing due this day.', 'soft')]),
    ...part('Good day to study', study.map(i => taskRow(i))), ...part('Classes', meet.map(c => el('div', { className: 'workRow' }, dot(c), el('span', { textContent: c.name }), el('span', { className: 'soft', textContent: clock(c.time) })))),
    ...part('Flashcards to review', cards.map(({ r, n }) => el('div', { className: 'workRow' }, btn(r.name, () => { openStudy('cards', ''); showRec(r); }), el('span', { className: 'soft', textContent: n + (n > 1 ? ' cards' : ' card') })))), ...part('Next 7 days', soon.map(i => taskRow(i)))];
}

// The edit card. Changes save as you make them.
let cardId = null, cardTimer = 0;
const cardItem = () => data.items[cardId];
const setPressed = (box, v) => { for (const b of box.children) b.setAttribute('aria-pressed', b.dataset.v === String(v)); };
function openCard(i) {
  cardId = i.id; const lock = isSynced(i);
  $('kTitle').value = i.title; $('kTitle').readOnly = lock; $('kDone').checked = i.done; $('kText').value = i.text || ''; $('kText').readOnly = lock;
  $('kClass').replaceChildren(...Object.values(data.courses).filter(c => c.on || c.id === i.courseId).map(c => el('option', { value: c.id, textContent: c.name }))); $('kClass').value = i.courseId; $('kClass').disabled = lock;
  $('kKind').value = kindOf(i); $('kMinutes').value = i.minutes || ''; $('kMinutes').placeholder = minutesOf(i); $('kDiff').value = i.difficulty || 0; $('kWeight').value = i.weight || ''; $('kRepeat').value = i.repeat || ''; $('kList').value = i.list || '';
  $('kLists').replaceChildren(...[...new Set(items().map(x => x.list).filter(Boolean))].sort().map(value => el('option', { value })));
  for (const k of ['kDate', 'kTime', 'kRepeat']) $(k).disabled = lock; $('kQuick').hidden = $('kDelete').hidden = lock; $('kSynced').hidden = !lock; $('kMore').open = false; cardDates(); if (!$('taskCard').open) $('taskCard').showModal(); (lock ? $('kOpen') : $('kDate')).focus();
}
function cardDates() { const i = cardItem(); if (!i) return; $('kDate').value = i.dueAt ? isoDay(i.dueAt) : ''; $('kTime').value = i.dueAt && hasTime(i) ? new Date(i.dueAt).toTimeString().slice(0, 5) : ''; $('kTime').disabled = isSynced(i) || !i.dueAt; $('kRepeat').disabled = $('kTime').disabled; setPressed($('kImp'), i.importance || 0); const n = i.dueAt ? Math.round((dayOf(i.dueAt) - dayOf(Date.now())) / DAY) : 'none'; setPressed($('kQuick'), n); }
function cardSave(now) { clearTimeout(cardTimer); const go = () => { cardTimer = 0; save(); draw(); }; if (now) go(); else cardTimer = setTimeout(go, 350); }
const cardSet = (id, f, now) => { $(id).addEventListener('input', () => { const i = cardItem(); if (!i) return $('taskCard').close(); if (f(i, $(id).value) !== false) cardSave(now); }); };
cardSet('kTitle', (i, v) => { if (!v.trim()) return false; i.title = v.trim(); }); cardSet('kText', (i, v) => { i.text = v; });
cardSet('kClass', (i, v) => { i.courseId = v; }, true); cardSet('kKind', (i, v) => { i.kind = v; }, true); cardSet('kDiff', (i, v) => { i.difficulty = +v; }, true); cardSet('kRepeat', (i, v) => { i.repeat = v; }, true);
cardSet('kMinutes', (i, v) => { i.minutes = clamp(Math.round(+v) || 0, 0, 6000); }); cardSet('kWeight', (i, v) => { i.weight = clamp(+v || 0, 0, 100); }); cardSet('kList', (i, v) => { i.list = v.trim(); });
function cardDue() {
  const i = cardItem(), d = $('kDate').value; if (!i || $('kDate').validity.badInput || $('kTime').validity.badInput || d && +d.slice(0, 4) < 2000) return false;
  i.dueAt = d ? +new Date(`${d}T${$('kTime').value || '23:59'}`) : null; if (!i.dueAt) i.repeat = ''; $('kTime').disabled = $('kRepeat').disabled = !i.dueAt; if (!i.dueAt) { $('kTime').value = ''; $('kRepeat').value = ''; }
  setPressed($('kQuick'), i.dueAt ? Math.round((dayOf(i.dueAt) - dayOf(Date.now())) / DAY) : 'none');
}
cardSet('kDate', cardDue, true); cardSet('kTime', cardDue, true);
for (const b of $('kQuick').children) b.onclick = () => { $('kDate').value = b.dataset.v === 'none' ? '' : isoDay(addDays(Date.now(), +b.dataset.v)); if (cardDue() !== false) cardSave(true); };
for (const b of $('kImp').children) b.onclick = () => { const i = cardItem(); i.importance = +b.dataset.v; setPressed($('kImp'), b.dataset.v); cardSave(true); };
$('kDone').onchange = () => { const i = cardItem(), on = $('kDone').checked; if (on) $('taskCard').close(); setDone(i, on); };
$('kClose').onclick = () => $('taskCard').close();
$('taskCard').onclose = () => { if (cardTimer) cardSave(true); cardId = null; };
$('taskCard').addEventListener('pointerdown', e => { if (e.target !== $('taskCard')) return; const r = $('taskCard').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $('taskCard').close(); });
$('kTitle').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('taskCard').close(); } };
$('kOpen').onclick = () => { const i = cardItem(); $('taskCard').close(); go(i); };
$('kCopy').onclick = () => { const i = cardItem(), id = newId(); $('taskCard').close(); data.items[id] = { ...copyOf(i, id, i.dueAt), title: i.title + ' (copy)', url: '' }; save(); draw(); toast('Made a copy', () => { delete data.items[id]; save(); draw(); }); openCard(data.items[id]); };
$('kDelete').onclick = () => { const i = cardItem(); $('taskCard').close(); removeItem(i); };
