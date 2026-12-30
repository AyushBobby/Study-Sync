// The to-do list: everything from the calendar, grouped by when it is due, or filtered and sorted your way.
const LEVEL = { importance: ['Not set', 'Low', 'Medium', 'High'], difficulty: ['Not set', 'Easy', 'Medium', 'Hard'] };
const FILTERS = ['fShow', 'fCourse', 'fSort', 'fView', 'fList', 'fDueIn', 'fImp', 'fDiff', 'fTime'], MORE = FILTERS.slice(4);
const levelSelect = (i, key) => { const s = el('select', { onchange: () => { i[key] = +s.value; save(); draw(); } }, ...LEVEL[key].map((t, n) => el('option', { value: n, textContent: n ? t : key === 'importance' ? 'Importance' : 'Difficulty' }))); s.value = i[key] || 0; s.setAttribute('aria-label', `${key === 'importance' ? 'Importance' : 'Difficulty'} of ${i.title}`); return s; };
function fillSelect(id, list, all) { const s = $(id), was = data.filter?.[id] ?? s.value; s.replaceChildren(el('option', { value: '', textContent: all }), ...list.map(([value, textContent]) => el('option', { value, textContent }))); s.value = was; if (s.selectedIndex < 0) s.value = ''; }
// Splits a sorted list under headings.
function todoParts(list, sort) {
  const t = dayOf(Date.now()), when = i => !i.dueAt ? 'No due date' : isLate(i) ? 'Past due' : i.dueAt < addDays(t, 1) ? 'Today' : i.dueAt < addDays(t, 2) ? 'Tomorrow' : i.dueAt < addDays(t, 7) ? 'Next 7 days' : 'Later';
  const name = { due: when, course: i => data.courses[i.courseId].name, imp: i => i.importance ? LEVEL.importance[i.importance] + ' importance' : 'Importance not set' }[sort] || (() => ''), order = sort === 'due' ? ['Past due', 'Today', 'Tomorrow', 'Next 7 days', 'Later', 'No due date'] : [], out = new Map(order.map(k => [k, []]));
  for (const i of list) { const k = name(i); if (!out.has(k)) out.set(k, []); out.get(k).push(i); } return [...out].filter(x => x[1].length);
}
function drawTodo() {
  drawWeek();
  const lists = [...new Set(items().map(i => i.list).filter(Boolean))].sort();
  fillSelect('fList', lists.map(l => [l, l]), 'All lists'); fillSelect('fCourse', Object.values(data.courses).filter(c => c.on).map(c => [c.id, c.name]), 'All classes'); $('fList').parentNode.hidden = !lists.length;
  for (const id of ['fShow', 'fDueIn', 'fImp', 'fDiff', 'fTime', 'fSort', 'fView']) if (data.filter?.[id] != null) $(id).value = data.filter[id];
  const v = id => $(id).value, now = Date.now(), week = new Date().setHours(23, 59, 59) + 6 * DAY;
  const match = tasks().filter(i => (!v('fList') || i.list === v('fList')) && (!v('fCourse') || i.courseId === v('fCourse')) && (!v('fImp') || (i.importance || 0) === +v('fImp')) && (!v('fDiff') || (i.difficulty || 0) === +v('fDiff'))
    && (!v('fTime') || minutesLeft(i) <= +v('fTime')) && (!v('fDueIn') || (v('fDueIn') === 'none' ? !i.dueAt : v('fDueIn') === 'late' ? isLate(i) : i.dueAt >= now && i.dueAt <= week)));
  const by = { due: byDue, smart, quick: (a, b) => minutesLeft(a) - minutesLeft(b) || byDue(a, b), grade: (a, b) => (b.weight || 0) - (a.weight || 0) || byDue(a, b), weak: (a, b) => (courseLevel(a.courseId) ?? 2) - (courseLevel(b.courseId) ?? 2) || byDue(a, b), imp: (a, b) => (b.importance || 0) - (a.importance || 0) || byDue(a, b), hard: (a, b) => (b.difficulty || 0) - (a.difficulty || 0) || byDue(a, b), easy: (a, b) => (a.difficulty || 9) - (b.difficulty || 9) || byDue(a, b), course: (a, b) => data.courses[a.courseId].name.localeCompare(data.courses[b.courseId].name) || byDue(a, b) }[v('fSort')] || byDue;
  const show = v('fShow'), view = v('fView'), open = match.filter(i => !i.done).sort(by), done = match.filter(i => i.done).sort((a, b) => (b.dueAt || 0) - (a.dueAt || 0)), used = FILTERS.filter(id => $(id).selectedIndex > 0);
  const wasOpen = $('todoList').querySelector('.doneBox')?.open, part = (t, l) => el('section', { className: 'todoPart' + (t === 'Past due' ? ' isLate' : '') }, ...(t ? [el('h2', {}, t, el('span', { textContent: l.length }))] : []), ...l.map(i => taskRow(i)));
  $('todoList').className = view ? 'dashGrid ' + view : '';
  if (view) $('todoList').replaceChildren(...todoGroups([...(show === 'done' ? [] : open), ...(show === 'open' ? [] : done)], view));
  else $('todoList').replaceChildren(...(show === 'done' ? [] : todoParts(open, v('fSort')).map(([t, l]) => part(t, l))),
    ...(show !== 'done' && !open.length ? [p(!match.length && used.length ? 'Nothing matches. Try clearing the filters.' : done.length ? 'All done. Nice work.' : 'Nothing to do yet. Add something above.', 'todoNone')] : []),
    ...(show === 'done' ? [done.length ? part('Done', done) : p('Nothing marked as done yet.', 'todoNone')] : done.length ? [el('details', { className: 'doneBox', open: show === 'all' || !!wasOpen }, el('summary', { textContent: `Done (${done.length})` }), ...done.slice(0, 50).map(i => taskRow(i)))] : []));
  const more = MORE.filter(id => $(id).selectedIndex > 0).length; $('filterName').textContent = more ? `More filters (${more} on)` : 'More filters'; $('fClear').hidden = !used.length;
  const late = open.filter(isLate).length; $('todoCount').textContent = open.length ? `${open.length} to do${late ? `, ${late} past due` : ''}` : '';
}
for (const id of FILTERS) $(id).onchange = () => { (data.filter ||= {})[id] = $(id).value; save(); drawTodo(); };
$('fClear').onclick = () => { data.filter = {}; for (const id of FILTERS) $(id).selectedIndex = 0; save(); drawTodo(); $('fShow').focus(); };
const todoClass = () => data.courses[$('fCourse').value]?.name || '';
// Shows what was understood while you type.
$('tTitle').oninput = () => { const raw = $('tTitle').value; if (!raw.trim()) { $('todoMsg').textContent = ''; return; } const r = readLine(raw, null, todoClass()); $('todoMsg').textContent = [r.course || 'My work', KINDS[r.kind], r.at ? 'due ' + shortDay(r.at) : 'no due date'].join(' · '); };
$('todoForm').onsubmit = e => { e.preventDefault(); if (!addLine($('tTitle').value, null, todoClass())) $('todoMsg').textContent = 'Type what you need to do first.'; else { $('tTitle').value = ''; $('todoMsg').textContent = ''; } $('tTitle').focus(); };
