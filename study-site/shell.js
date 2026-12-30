// The four-page layout: Home, Calendar, Classes and Study. Everything else lives inside one of them, and the assistant opens beside any page.
const PAGE_NAMES = { home: 'Home', calendar: 'Calendar', todo: 'To-do list', classes: 'Classes', library: 'Files', progress: 'Progress', study: 'Study', plan: 'Your plan', settings: 'Settings' };
const TABS = [['calendar', 'todo'], ['classes', 'library', 'progress']];
let backTo = 'calendar', atTools = true;
function drawTabs() {
  const set = TABS.find(t => t.includes(page)); $('tabs').hidden = !set || !Object.keys(data.courses).length || (page === 'calendar' && !!data.items[picked]);
  $('tabs').replaceChildren(...(set || []).map(k => { const b = btn(k === 'calendar' ? 'Month' : PAGE_NAMES[k], () => { picked = null; show(k); }); b.setAttribute('aria-current', page === k); return b; }));
}
for (const [k, b] of [['home', 'navHome'], ['calendar', 'navCal'], ['classes', 'navClasses'], ['study', 'navStudy'], ['plan', 'navPlan'], ['settings', 'menuBtn']]) $(b).onclick = () => { picked = null; atTools = true; show(k); scrollTo(0, 0); };
function go(i) { if (page !== 'calendar' || !data.items[picked]) backTo = page; picked = i.id; if (i.dueAt) shown = new Date(i.dueAt); show('calendar'); scrollTo(0, 0); }

// Assistant panel. It knows which piece of work is open, and finds the right files by itself when none is chosen.
function openChat(q = '') {
  $('chatPage').hidden = false; document.body.classList.add('chatting'); drawChat(); const here = page === 'calendar' && data.items[picked];
  $('chatSrc').value = here ? 'item:' + here.id : ''; if (q) { $('chatInput').value = q; $('chatForm').requestSubmit(); } else $('chatInput').focus();
}
function closeChat() { if ($('chatPage').hidden) return; $('chatPage').hidden = true; document.body.classList.remove('chatting'); $('askBtn').focus(); }
$('askBtn').onclick = () => $('chatPage').hidden ? openChat() : closeChat(); $('chatClose').onclick = closeChat;
addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]') && $('tour').hidden) closeChat(); });
function chatSource(q) {
  const v = $('chatSrc').value; if (v) return { ...sourceText(v), found: false };
  const k = knows(q); return { name: k.files.map(x => x.i.title).join(', '), text: knownText(k), found: true };
}

// Home: ask, do the next thing, see what is coming, review what is weak.
function drawDash() {
  const open = tasks().filter(i => !i.done), order = [...open].sort(smart), now = Date.now(), soon = open.filter(i => i.dueAt >= now && i.dueAt <= now + 7 * DAY), hr = new Date().getHours(), top = order[0], late = open.filter(i => i.dueAt && i.dueAt < now).length;
  const test = open.filter(i => ['test', 'quiz'].includes(kindOf(i)) && i.dueAt > now).sort(byDue)[0], weak = weakest().slice(0, 3), decks = dueCards().slice(0, 3), rest = [...open].sort(byDue).filter(i => i !== top).slice(0, 5);
  const ask = el('input', { type: 'text', placeholder: "Ask anything, or type what you don't get", autocomplete: 'off' }); ask.setAttribute('aria-label', 'Ask anything');
  const send = () => { const q = ask.value.trim(); if (!q) return ask.focus(); if (STUCK.test(q)) openStuck({ topic: cleanTopic(q) }); else openChat(q); ask.value = ''; }; ask.onkeydown = e => { if (e.key === 'Enter') send(); };
  const card = (t, ...kids) => el('section', { className: 'dash' }, el('h2', { textContent: t }), ...kids), line = (t, f, ...more) => el('div', { className: 'workRow' }, btn(t, f), ...more);
  const review = [...(test ? [line(`Get ready for ${test.title}`, () => openStudy('test', 'item:' + test.id), el('span', { className: 'soft', textContent: new Date(test.dueAt).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) }))] : []),
    ...decks.map(({ r, n }) => line(r.name, () => { openStudy('cards', ''); showRec(r); }, el('span', { className: 'soft', textContent: `${n} card${n > 1 ? 's' : ''}` }))), ...weak.map(s => line(s.topic, () => openStuck({ topic: s.topic, courseId: s.courseId }), bar(s.level)))];
  $('dashPage').replaceChildren(
    el('h1', { textContent: `Good ${hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening'}${me.id === 'guest' ? '' : ', ' + me.name}` }),
    p((soon.length ? `${soon.length} due this week, about ${span(Math.round(soon.reduce((a, i) => a + minutesLeft(i), 0) / 5) * 5)} of work.` : 'Nothing is due this week.') + (late ? ` ${late} past due.` : ''), 'soft'),
    el('div', { className: 'askRow dashAsk' }, ask, btn('Ask', send, 'main')),
    el('div', { className: 'picks' }, btn("I don't get something", () => openStuck({ topic: cleanTopic(ask.value) })), btn('Help with homework', () => openStudy('homework', top ? 'item:' + top.id : '')), btn('Quiz me', () => openStudy('test', test ? 'item:' + test.id : top ? 'class:' + top.courseId : ''))),
    top ? el('section', { className: 'nextUp' }, el('p', { textContent: 'Do this next' }), el('h2', { textContent: top.title }), el('p', { textContent: `${data.courses[top.courseId].name}. About ${span(minutesLeft(top))}. ${reason(top)}` }), el('div', { className: 'actions' }, btn('Start', () => go(top), 'main'), btn('Mark as done', () => { top.done = true; save(); draw(); })))
      : el('section', { className: 'nextUp' }, el('h2', { textContent: "You're all caught up" }), el('p', { textContent: 'Add your next assignment, test or reading.' }), el('div', { className: 'actions' }, btn('Add work', () => openAdd(), 'main'))),
    el('div', { className: 'dashGrid' }, card('Coming up', ...(rest.length ? rest.map(row) : [p('Nothing else is waiting.')]), btn('See everything', () => show('todo'), 'link')),
      card('Worth a review', ...(review.length ? review : [p(skillList().length ? 'Nothing needs review right now.' : 'Take a short skill check and this will show what to review.'), btn('Take a skill check', () => openStudy('check', ''))]))));
}

// How full the week is, and what fits in the time you have. Shown above the to-do list.
function drawWeek() {
  const open = tasks().filter(i => !i.done), order = [...open].sort(smart);
  const pick = el('select', { onchange: () => { freeMin = +pick.value; drawWeek(); $('weekBox').querySelector('select').focus(); } }, ...[10, 20, 30, 45, 60, 90].map(m => el('option', { value: m, textContent: span(m) }))); pick.value = freeMin; pick.setAttribute('aria-label', 'Time you have');
  const fits = order.filter(i => minutesLeft(i) <= freeMin).slice(0, 3), load = [...Array(7)].map((_, n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return { d, m: open.reduce((a, i) => { const days = studyPlan(i); return a + (days.includes(+d) ? minutesLeft(i) / days.length : 0); }, 0) }; }), most = Math.max(perDay(), ...load.map(x => x.m));
  $('weekBox').replaceChildren(el('section', { className: 'dash' }, el('h2', { textContent: 'This week' }), el('div', { className: 'load' }, ...load.map(x => { const i = el('i'); i.style.height = Math.round(x.m / most * 90) + 'px'; if (x.m > perDay()) i.className = 'over'; return el('div', { title: span(Math.round(x.m)) }, i, el('span', { textContent: DAYS[x.d.getDay()] })); })), p(load.some(x => x.m > perDay()) ? `Dark days go over your ${span(perDay())} a day. Start something early.` : `Every day fits in ${span(perDay())}.`, 'soft')),
    el('section', { className: 'dash' }, el('h2', { textContent: 'I have a little time' }), pick, ...(fits.length ? fits.map(row) : [p(order[0] ? `Nothing fits in ${span(freeMin)}. Start ${order[0].title} and stop when time is up.` : 'Nothing to do.')])));
}

// One piece of work on its own page: the work on the left, help on the right.
function drawView() {
  const i = data.items[picked], v = $('view'), on = !!i && !!data.courses[i.courseId]?.on; $('app').classList.toggle('one', on);
  if (!on) return v.replaceChildren(...todayView());
  const files = [...i.files, ...i.added], fileText = files.map(f => f.text).filter(Boolean).join('\n'), text = [i.text, fileText].filter(Boolean).join('\n'), late = !i.done && i.dueAt && i.dueAt < Date.now(), stuff = isStuff(i);
  const pick = el('input', { type: 'file', accept: 'image/*,.pdf,.docx,.pptx,.txt,.csv,.md', hidden: true });
  pick.onchange = async () => { const f = pick.files[0]; if (!f) return; say(`Reading ${f.name}`); i.added.push({ id: 'local' + Date.now(), name: f.name, ...(await readFile(f, say)) }); await save(); say(''); draw(); };
  const pin = btn(i.pin ? 'Stop putting this first' : 'Put this first', () => { i.pin = !i.pin; save(); draw(); }), copy = btn('Copy the text', async () => { await navigator.clipboard.writeText(`${i.title}\n\n${text}`); copy.textContent = 'Copied'; });
  const more = el('details', { className: 'more' }, el('summary', { textContent: 'More' }), el('div', { className: 'actions' }, ...(stuff ? [] : [pin, levelSelect(i, 'importance'), levelSelect(i, 'difficulty')]), ...(isLocal(i.id) ? [btn('Edit', () => openAdd(i))] : []), copy, ...(isLocal(i.id) ? [btn('Delete', () => { if (!confirm(`Delete "${i.title}" from Study Sync?`)) return; delete data.items[i.id]; picked = null; save(); show(backTo); })] : [])));
  const made = (data.saved || []).filter(r => r.itemId === i.id).slice(0, 6), qs = questions(text), bl = blanks(fileText);
  const main = [];
  if (i.text) main.push(el('h3', { textContent: 'Instructions' }), el('div', { className: 'text', textContent: i.text }));
  if (qs.length) main.push(el('h3', { textContent: `Questions (${qs.length})` }), el('ol', { className: 'qList' }, ...qs.map(q => el('li', {}, el('span', { textContent: q }), btn("I don't get this", () => openStuck({ topic: q, courseId: i.courseId }))))));
  if (files.length) main.push(el('h3', { textContent: 'Files' }), ...files.map(f => el('details', {}, el('summary', { textContent: f.name }), ...(/^https?:/.test(f.url) ? [el('p', {}, el('a', { href: f.url, target: '_blank', rel: 'noreferrer', textContent: 'Open original' }))] : []),
    f.status === 'read' ? el('div', { className: 'text', textContent: f.text || 'This file has no text.' }) : el('p', { className: 'soft', textContent: NOTE[f.status] || '' }), ...photoViews(f))));
  if (!text) main.push(p('Add the worksheet, slides or instructions, and the help here will use them.'));
  main.push(btn(files.length ? 'Add another file' : 'Add a file', () => pick.click()), pick);
  if (!stuff) main.push(workDetails(i));
  if (bl.length && !('LanguageModel' in self)) main.push(el('h3', { textContent: 'Quick practice' }), el('ol', { className: 'quiz' }, ...bl.map((b, n) => {
    const inp = el('input', { type: 'text', autocomplete: 'off' }), res = el('span'); inp.setAttribute('aria-label', `Answer ${n + 1}`); res.setAttribute('aria-live', 'polite');
    const check = btn('Check', () => { const x = inp.value.trim(); res.textContent = !x ? ' Type an answer first.' : x.toLowerCase() === b.a.toLowerCase() ? ' Correct.' : ` Not quite. It is "${b.a}".`; }); inp.onkeydown = e => { if (e.key === 'Enter') check.click(); };
    return el('li', {}, el('div', { textContent: b.q }), inp, check, res);
  })));
  v.replaceChildren(btn('← Back', () => { picked = null; show(backTo); scrollTo(0, 0); }, 'back'), el('header', { className: 'itemHead' }, el('div', {}, el('h1', { textContent: i.title }), el('p', { className: late ? 'late' : 'soft', textContent: `${data.courses[i.courseId].name}. ${i.dueAt ? (late ? 'Was due ' : 'Due ') + when(i.dueAt) : stuff ? 'Saved in Files' : 'No due date'}` }),
    ...(i.dueWas ? [p(i.dueWas === 'none' ? 'A due date was added.' : `The due date changed. It was ${when(i.dueWas)}.`, 'late')] : []), ...(/^https:/.test(i.url) ? [el('a', { href: i.url, target: '_blank', rel: 'noreferrer', textContent: 'Open original assignment' })] : [])),
    ...(stuff ? [] : [btn(i.done ? 'Mark as not done' : 'Mark as done', () => { i.done = !i.done; save(); draw(); }, i.done ? '' : 'main')])),
    el('div', { className: 'itemGrid' }, el('div', {}, ...main, more), el('div', { className: 'itemHelp' }, aiPanel(i), ...(made.length ? [el('section', { className: 'dash' }, el('h2', { textContent: 'Made from this' }), ...made.map(savedRow))] : []))));
}
const savedRow = r => el('div', { className: 'workRow' }, btn(r.name, () => { openStudy(r.tool, ''); showRec(r); }), el('span', { className: 'soft', textContent: TOOLS[r.tool].name }));
// The study tools that fit each kind of work come first.
const BEST = { work: ['homework', 'cards'], essay: ['essay', 'grade'], test: ['test', 'cards'], quiz: ['test', 'cards'], project: ['essay', 'diagram'], book: ['summary', 'cards'], notes: ['summary', 'cards'] };

// Study starts with a choice of goals, then opens one tool.
const GOALS = [['Get it done', ['homework', 'essay', 'grade']], ['Understand it', ['lesson', 'video', 'summary', 'diagram']], ['Remember it', ['cards', 'test', 'check']]];
const TOOL_PIC = { homework: 'pencil', essay: 'brain', grade: 'star', lesson: 'idea', video: 'rocket', summary: 'paper', diagram: 'leaf', cards: 'heart', test: 'clock', check: 'chart' };
function drawTools() {
  const last = (data.saved || []).slice(0, 5);
  $('tools').replaceChildren(el('h1', { textContent: 'What do you need?' }), btn("I don't get something", () => openStuck(), 'main stuckBig'), ...GOALS.map(([name, list], n) => el('section', { className: 'goal g' + n }, el('h2', { textContent: name }), el('div', { className: 'goalGrid' }, ...list.map(id => {
    const b = btn('', () => { const top = id === 'homework' && tasks().filter(i => !i.done).sort(smart)[0]; openStudy(id, top ? 'item:' + top.id : ''); }); b.dataset.id = id;
    b.append(icon(TOOL_PIC[id]), el('span', {}, el('b', {}, TOOLS[id].name, ...(me && locked(id) ? [el('span', { className: 'tier', textContent: needs(id).name })] : [])), el('small', { textContent: TOOLS[id].hint }))); return b;
  })))), ...(last.length ? [el('section', { className: 'dash' }, el('h2', { textContent: 'Pick up where you left off' }), ...last.map(savedRow))] : []));
}
$('allTools').onclick = () => { atTools = true; openRec = null; $('result').replaceChildren(); show('study'); scrollTo(0, 0); };

// After any result, the next useful step on the same material is one press away.
const NEXT = { homework: ['cards', 'test'], essay: ['grade'], summary: ['cards', 'test'], lesson: ['test', 'cards'], cards: ['test'], diagram: ['cards', 'test'], check: ['test'] };
const NEXT_NAME = { cards: 'Make flashcards', test: 'Take a practice test', grade: 'Check it with a rubric' };
function nextSteps(r) {
  const list = NEXT[r.tool]; if (!list || !r.src && !r.focus) return [];
  return [el('div', { className: 'keepGoing' }, el('b', { textContent: 'Keep going' }), ...list.map(t => btn(NEXT_NAME[t], () => { openStudy(t, r.src || ''); $('focus').value = r.focus || ''; if (t === 'grade') $('myWork').value = r.data.text; else if (!locked(t)) make(); })))];
}
