// To-do lists: everything from the calendar plus anything you add, filtered and sorted your way.
const LEVEL = { importance: ['Not set', 'Low', 'Medium', 'High'], difficulty: ['Not set', 'Easy', 'Medium', 'Hard'] };
const FILTERS = ['fList', 'fShow', 'fDueIn', 'fCourse', 'fImp', 'fDiff', 'fTime', 'fSort', 'fView'];
const levelSelect = (i, key) => { const s = el('select', { onchange: () => { i[key] = +s.value; save(); draw(); } }, ...LEVEL[key].map((t, n) => el('option', { value: n, textContent: n ? t : key === 'importance' ? 'Importance' : 'Difficulty' }))); s.value = i[key] || 0; s.setAttribute('aria-label', `${key === 'importance' ? 'Importance' : 'Difficulty'} of ${i.title}`); return s; };
function fillSelect(id, list, all) { const s = $(id), was = data.filter?.[id] ?? s.value; s.replaceChildren(el('option', { value: '', textContent: all }), ...list.map(([value, textContent]) => el('option', { value, textContent }))); s.value = was; if (s.selectedIndex < 0) s.value = ''; }
function drawTodo() {
  drawWeek();
  const lists = [...new Set(items().map(i => i.list).filter(Boolean))].sort();
  fillSelect('fList', lists.map(l => [l, l]), 'All lists'); fillSelect('fCourse', Object.values(data.courses).filter(c => c.on).map(c => [c.id, c.name]), 'All classes');
  for (const id of ['fShow', 'fDueIn', 'fImp', 'fDiff', 'fTime', 'fSort', 'fView']) if (data.filter?.[id] != null) $(id).value = data.filter[id];
  $('listNames').replaceChildren(...lists.map(l => el('option', { value: l }))); $('classNames2').replaceChildren(...Object.values(data.courses).map(c => el('option', { value: c.name })));
  const v = id => $(id).value, now = Date.now(), week = new Date().setHours(23, 59, 59) + 6 * DAY;
  const found = tasks().filter(i => (v('fShow') === 'all' || i.done === (v('fShow') === 'done')) && (!v('fList') || i.list === v('fList')) && (!v('fCourse') || i.courseId === v('fCourse')) && (!v('fImp') || (i.importance || 0) === +v('fImp')) && (!v('fDiff') || (i.difficulty || 0) === +v('fDiff'))
    && (!v('fTime') || minutesLeft(i) <= +v('fTime')) && (!v('fDueIn') || (v('fDueIn') === 'none' ? !i.dueAt : v('fDueIn') === 'late' ? i.dueAt && i.dueAt < now : i.dueAt >= now && i.dueAt <= week)));
  const by = { due: byDue, smart, quick: (a, b) => minutesLeft(a) - minutesLeft(b) || byDue(a, b), grade: (a, b) => (b.weight || 0) - (a.weight || 0) || byDue(a, b), weak: (a, b) => (courseLevel(a.courseId) ?? 2) - (courseLevel(b.courseId) ?? 2) || byDue(a, b), imp: (a, b) => (b.importance || 0) - (a.importance || 0) || byDue(a, b), hard: (a, b) => (b.difficulty || 0) - (a.difficulty || 0) || byDue(a, b), easy: (a, b) => (a.difficulty || 9) - (b.difficulty || 9) || byDue(a, b), course: (a, b) => data.courses[a.courseId].name.localeCompare(data.courses[b.courseId].name) || byDue(a, b) }[v('fSort')] || byDue;
  const view = v('fView'); $('todoList').className = view ? 'dashGrid ' + view : ''; if (view) $('todoList').replaceChildren(...todoGroups(found.sort(by), view)); else $('todoList').replaceChildren(...found.sort(by).map(i => { const r = row(i); r.append(el('span', { className: 'soft tag', textContent: (i.pin ? 'First, ' : '') + span(minutesLeft(i)) })); if (i.list) r.querySelector('button').after(el('span', { className: 'soft tag', textContent: i.list })); return r; }), ...(found.length ? [] : [p(items().length ? 'Nothing matches these filters.' : 'Nothing to do yet. Add something above.')]));
  const used = FILTERS.filter(id => $(id).selectedIndex > 0).length; $('filterName').textContent = used ? `Filter and sort (${used} on)` : 'Filter and sort';
  $('todoCount').textContent = found.length ? `${found.length} shown` : '';
}
for (const id of FILTERS) $(id).onchange = () => { (data.filter ||= {})[id] = $(id).value; save(); drawTodo(); };
$('fClear').onclick = () => { data.filter = {}; for (const id of FILTERS) $(id).selectedIndex = 0; save(); drawTodo(); };
$('todoForm').onsubmit = async e => {
  e.preventDefault(); const title = $('tTitle').value.trim(); if (!title) { $('todoMsg').textContent = 'Type what you need to do first.'; return $('tTitle').focus(); }
  dropSample(); const id = newId(), cid = classId($('tClass').value), d = $('tDue').value; data.courses[cid].on = true;
  data.items[id] = { id, courseId: cid, title, text: '', url: '', files: [], added: [], done: false, dueWas: null, dueAt: d ? +new Date(d + 'T23:59') : null, list: $('tList').value.trim(), importance: +$('tImp').value, difficulty: +$('tDiff').value };
  $('tTitle').value = ''; $('todoMsg').textContent = `Added ${title}`; await save(); draw(); $('tTitle').focus();
};
