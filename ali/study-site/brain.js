// Shared by every page: priorities, time estimates, skill levels, flashcard timing, Home, Progress, Library and search.
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const KINDS = { work: 'Assignment', quiz: 'Quiz', test: 'Test', project: 'Project', essay: 'Essay', book: 'Reading', notes: 'Reading' };
const WEIGHTS = { deadline: ['Deadline', 30], grade: ['Effect on grade', 25], hard: ['Difficulty', 15], load: ['Time needed', 15], gaps: ['Weak topics', 10], mine: ['Importance you set', 5] };
const kindOf = i => i.kind || (/\b(test|exam|midterm|final)\b/i.test(i.title) ? 'test' : /\bquiz\b/i.test(i.title) ? 'quiz' : /\bproject\b/i.test(i.title) ? 'project' : /\b(essay|paper|report)\b/i.test(i.title) ? 'essay' : 'work');
const progressOf = i => i.steps?.length ? i.steps.filter(s => s.done).length / i.steps.length : 0;
// Your own number wins. Otherwise: the questions found, or the kind of work and how hard it is.
const counted = new WeakMap(); // counting questions in a whole book is slow, so remember it
function countQs(i) { const t = [i.text, filesText(i)].join('\n'), c = counted.get(i); if (c?.len === t.length) return c.n; const n = questions(t).length; counted.set(i, { len: t.length, n }); return n; }
function minutesOf(i) {
  if (i.minutes) return i.minutes;
  const n = countQs(i), k = kindOf(i);
  return Math.round((n && k === 'work' ? clamp(n * 6, 10, 180) : { work: 30, quiz: 45, test: 120, project: 180, essay: 120, book: 60, notes: 20 }[k]) * [1, .75, 1, 1.5][i.difficulty || 0] / 5) * 5;
}
const minutesLeft = i => Math.max(5, Math.round(minutesOf(i) * (1 - progressOf(i)) / 5) * 5);
const span = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}`;
const perDay = () => data.perDay || 60;
// Bigger work gets more study days. The day count is used by the calendar too.
const studyDays = i => ({ test: 5, project: 5, essay: 3, quiz: 3, work: 2, book: 3, notes: 2 })[kindOf(i)];

function priority(i) {
  const days = i.dueAt ? (i.dueAt - Date.now()) / DAY : null, lv = courseLevel(i.courseId), w = data.weights || {};
  const parts = { deadline: days == null ? .1 : days < 0 ? 1 : clamp(1 - days / 14), grade: clamp((i.weight || 0) / 25), hard: (i.difficulty || 0) / 3, load: days == null ? .1 : clamp(minutesLeft(i) / (perDay() * Math.max(.5, days))), gaps: lv == null ? 0 : 1 - lv, mine: (i.importance || 0) / 3 };
  let sum = 0, all = 0; for (const k in WEIGHTS) { const x = w[k] ?? WEIGHTS[k][1]; sum += x * parts[k]; all += x; }
  return { score: i.pin ? 101 : all ? Math.round(sum / all * 100) : 0, parts, days };
}
const smart = (a, b) => priority(b).score - priority(a).score || byDue(a, b);
function reason(i) {
  const { parts, days } = priority(i), out = [];
  if (i.pin) out.push('you put it first');
  if (days != null) out.push(days < 0 ? 'it is past due' : days < 1 ? 'it is due within a day' : days < 7 ? `it is due in ${Math.round(days)} day${Math.round(days) === 1 ? '' : 's'}` : '');
  if (i.weight >= 10) out.push(`it is ${i.weight}% of your grade`); if (parts.load > .6 && days > 0) out.push(`it needs about ${span(minutesLeft(i))}`); if (parts.gaps > .4) out.push('this class has weak topics');
  const r = out.filter(Boolean).slice(0, 3).join(', and '); return r ? r[0].toUpperCase() + r.slice(1) + '.' : 'Nothing else is more urgent.';
}

// Skill levels come only from answers you gave, never from reading an explanation or an AI answer.
const BANDS = [[90, 'Advanced'], [75, 'Proficient'], [60, 'Almost there'], [40, 'Developing'], [0, 'Needs the basics']];
function record(courseId, topic, ok, share = 1) {
  topic = String(topic || '').trim().slice(0, 60); if (!topic) return;
  const all = data.skills ||= {}, k = (courseId || '') + '|' + topic.toLowerCase(), s = all[k] ||= { courseId: courseId || '', topic, tries: [] };
  s.tries.push({ ok: +ok, at: Date.now(), share }); s.tries = s.tries.slice(-20);
}
// Newer answers count more. Fewer than 3 answers' worth is "not enough yet".
function level(s) {
  let got = 0, all = 0, n = 0; s.tries.forEach((t, x) => { const w = t.share * .85 ** (s.tries.length - 1 - x); got += w * t.ok; all += w; n += t.share; });
  return n < 2 ? null : Math.round(got / all * 100);
}
const band = n => n == null ? 'Not enough answers yet' : BANDS.find(b => n >= b[0])[1];
const skillList = () => Object.entries(data.skills || {}).map(([key, s]) => ({ key, ...s, level: level(s) })).filter(s => !s.courseId || data.courses[s.courseId]?.on);
const weakest = () => skillList().filter(s => s.level != null && s.level < 75).sort((a, b) => a.level - b.level);
const courseLevel = id => { const l = skillList().filter(s => s.courseId === id && s.level != null); return l.length ? l.reduce((a, s) => a + s.level, 0) / l.length / 100 : null; };
const courseOf = v => v.startsWith('item:') ? data.items[v.slice(5)]?.courseId || '' : v.startsWith('class:') ? v.slice(6) : '';
function studyTopic(t, s) { openStudy(t, s.courseId ? 'class:' + s.courseId : ''); const hit = s.courseId && sourceText('class:' + s.courseId).text; if (hit && !bestParts(hit, s.topic, 900).hit || !hit) $('src').value = ''; $('focus').value = s.topic; }

// Flashcard timing: FSRS-5 with its published default numbers, aiming for 90% remembered.
const FW = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
function rateCard(c, g, now = Date.now()) {
  const d0 = x => FW[4] - Math.exp(FW[5] * (x - 1)) + 1;
  if (!c.s) { c.s = FW[g - 1]; c.d = clamp(d0(g), 1, 10); }
  else {
    const t = Math.max(0, (now - c.last) / DAY), R = (1 + 19 / 81 * t / c.s) ** -.5;
    if (t < 1) c.s *= Math.exp(FW[17] * (g - 3 + FW[18]));
    else if (g === 1) c.s = Math.min(c.s, FW[11] * c.d ** -FW[12] * ((c.s + 1) ** FW[13] - 1) * Math.exp(FW[14] * (1 - R)));
    else c.s *= 1 + Math.exp(FW[8]) * (11 - c.d) * c.s ** -FW[9] * (Math.exp(FW[10] * (1 - R)) - 1) * (g === 2 ? FW[15] : g === 4 ? FW[16] : 1);
    c.d = clamp(FW[7] * d0(4) + (1 - FW[7]) * (c.d - FW[6] * (g - 3) * (10 - c.d) / 9), 1, 10);
  }
  c.s = clamp(c.s, .05, 365); c.last = now; c.reps = (c.reps || 0) + 1; if (g === 1) c.missed = (c.missed || 0) + 1;
  c.next = g === 1 ? now : now + Math.max(1, Math.round(c.s)) * DAY; return c;
}

// Skill check: starts in the middle, then goes harder or easier on each topic.
TOOLS.check = { name: 'Skill check', hint: 'Finds what you know and what you are missing, then builds a plan to fix it.', go: 'Start a skill check' };
MAKE.check = async () => {
  const m = getMaterial(), courseId = courseOf($('src').value), d = await digest(m.text);
  const topics = [...new Set((await think(`${about(m, d)}List the 4 most important separate topics a student must understand here. Each is at most 5 words.`, { schema: S.arr(S.str, 3, 4) })).map(t => t.trim()).filter(Boolean))], out = [];
  for (const [n, t] of topics.entries()) {
    note(`Writing questions for ${t} (${n + 1} of ${topics.length})`);
    const qs = await think(`${about(m, d)}Write 3 different multiple-choice questions only about "${t}": first an easy one, then a medium one, then a hard one that applies the idea. "answer" is the position of the correct choice, counting from 0. "why" explains it in one sentence.`, { schema: S.arr(MCQ, 3, 3) });
    if (qs.length === 3 && qs.every(goodQ)) out.push({ topic: t, qs, log: [] });
  }
  if (!out.length) throw oops('The AI could not write good questions for that. Try again.');
  return { name: m.name, data: { topics: out, courseId }, after: basis(m, d) };
};
const checkScore = t => { const l = t.log; return Math.round(l.reduce((a, x) => a + (x.ok ? (x.sure ? 1 : .6) * [.6, .8, 1][x.at] : 0), 0) / l.reduce((a, x) => a + [.6, .8, 1][x.at], 0) * 100); };
SHOW.check = r => {
  const box = el('div'), d = r.data;
  const step = () => {
    const n = d.topics.findIndex(t => t.log.length < 2), t = d.topics[n]; if (!t) return report();
    const at = t.log.length ? (t.log[0].ok ? 2 : 0) : 1, q = t.qs[at], sure = el('input', { type: 'checkbox' }), done = d.topics.reduce((a, t) => a + t.log.length, 0), foot = el('div', { className: 'actions' });
    box.replaceChildren(p(`Question ${done + 1} of ${d.topics.length * 2}: ${t.topic}`, 'soft'), el('label', { className: 'check' }, sure, 'I am guessing on this one'), mcq(q, null, v => {
      const ok = v === q.answer; t.log.push({ at, ok, pick: v, sure: !sure.checked }); record(d.courseId, t.topic, ok ? (sure.checked ? .5 : 1) : 0); save();
      for (const x of box.querySelectorAll('input')) x.disabled = true; foot.replaceChildren(btn('Next', step, 'main')); foot.firstChild.focus();
    }), foot);
  };
  const report = () => {
    const list = d.topics.map(t => ({ courseId: d.courseId, topic: t.topic, n: checkScore(t), missed: t.log.filter(x => !x.ok).map(x => t.qs[x.at].question) })).sort((a, b) => a.n - b.n), weak = list.filter(t => t.n < 75);
    box.replaceChildren(p(weak.length ? `Start with ${weak[0].topic}.` : 'You are ready for this one.', 'score'), p('This is an estimate from 2 questions a topic. Practice makes it more exact.', 'soft'),
      ...list.map(t => el('div', { className: 'skill' }, el('span', { textContent: t.topic }), bar(t.n), el('span', { className: 'soft', textContent: band(t.n) }), ...(t.n < 75 ? [btn('Teach me', () => studyTopic('lesson', t)), btn('Flashcards', () => studyTopic('cards', t))] : []))),
      el('div', { className: 'actions' }, ...(weak.length ? [btn(d.planned ? 'Added to your calendar' : 'Plan my practice', async e => {
        if (d.planned) return; d.planned = true; const cid = d.courseId && data.courses[d.courseId] ? d.courseId : classId('My work');
        weak.slice(0, 3).forEach((t, n) => addTask(cid, `Practice ${t.topic}`, n + 1, { minutes: 20, importance: 2 })); addTask(cid, `Skill check again: ${r.name}`.slice(0, 90), 7, { minutes: 15 });
        await save(); e.target.textContent = 'Added to your calendar'; }, 'main')] : []), btn('Check again', () => { d.topics.forEach(t => { t.log = []; }); d.planned = false; keep(); step(); })));
  };
  step(); return [box];
};
function addTask(courseId, title, inDays, more = {}) { const at = new Date(); at.setDate(at.getDate() + inDays); const id = newId(); return data.items[id] = { id, courseId, title, text: '', url: '', files: [], added: [], done: false, dueWas: null, dueAt: at.setHours(23, 59, 0, 0), plain: true, ...more }; }
const bar = n => { const i = el('i'), b = el('span', { className: 'bar' }, i); i.style.width = (n ?? 0) + '%'; b.setAttribute('role', 'img'); b.setAttribute('aria-label', n == null ? 'Not enough answers yet' : `${n}%`); return b; };

// Home
let freeMin = 20;
// The days set aside for a piece of work, from today on.
function studyPlan(i) {
  if (i.done || i.plain && i.dueAt) return i.done || !i.dueAt ? [] : [Math.max(new Date().setHours(0, 0, 0, 0), new Date(i.dueAt).setHours(0, 0, 0, 0))];
  if (!i.dueAt) return []; const today = new Date().setHours(0, 0, 0, 0), out = [];
  for (let n = studyDays(i); n >= 1; n--) { const d = new Date(i.dueAt); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); if (+d >= today) out.push(+d); }
  return out.length ? out : [today];
}

// Progress: skill levels and a grade calculator.
function drawProgress() {
  const all = skillList(), groups = [...Object.values(data.courses).filter(c => c.on), { id: '', name: 'Other topics' }];
  const tries = all.flatMap(s => s.tries), wk = tries.filter(t => t.at > Date.now() - 7 * DAY), right = wk.filter(t => t.ok >= 1).length;
  $('skillInfo').textContent = wk.length ? `${wk.length} answers in the last 7 days, ${Math.round(right / wk.length * 100)}% right. Levels are estimates.` : 'Skill checks, practice tests, lessons and flashcards fill this in. Reading an AI answer does not count.';
  $('skillGroups').replaceChildren(...groups.map(c => ({ c, l: all.filter(s => s.courseId === c.id).sort((a, b) => (a.level ?? 101) - (b.level ?? 101)) })).filter(x => x.l.length).map(({ c, l }) => el('section', { className: 'dash' }, el('h2', { textContent: c.name }), ...l.map(s => el('div', { className: 'skill' }, el('span', { textContent: s.topic }), bar(s.level), el('span', { className: 'soft', textContent: band(s.level) }), btn('Practice', () => studyTopic('test', s)), btn('Reset', () => { if (!confirm(`Forget your level for "${s.topic}"?`)) return; delete data.skills[s.key]; save(); drawProgress(); }))))), ...(all.length ? [] : [btn('Take a skill check', () => openStudy('check', ''), 'main')]));
  drawGrades();
}
function gradeMath(rows, goal) {
  const ok = rows.filter(r => r.weight > 0 && r.score != null && r.score !== ''), w = ok.reduce((a, r) => a + +r.weight, 0), sum = ok.reduce((a, r) => a + r.weight * r.score, 0), left = 100 - w;
  return { w, now: w ? sum / w : null, need: left > 0 && left < 100 ? (goal * 100 - sum) / left : null };
}
function drawGrades() {
  const cs = Object.values(data.courses).filter(c => c.on), sel = $('gradeClass'), was = sel.value; sel.replaceChildren(...cs.map(c => el('option', { value: c.id, textContent: c.name }))); if (cs.some(c => c.id === was)) sel.value = was;
  const c = data.courses[sel.value], box = $('gradeRowsBox'); if (!c) { previewGrades(null); box.replaceChildren(p('Add a class first.')); $('gradeOut').textContent = ''; return; }
  c.grades ||= []; $('gradeGoal').value = c.goal ?? 90;
  const total = () => { const g = gradeMath(c.grades, +(c.goal ?? 90)); const invalid = c.grades.some(x => x.weight < 0 || x.weight > 100 || x.score < 0);
    const weight = c.grades.reduce((v,x)=>v+Number(x.weight || 0),0);
    const issue = invalid ? 'Enter nonnegative scores and weights between 0 and 100.' :
      weight > 100.000001 ? 'All weights together must be at most 100%.' :
      !$('gradeGoal').validity.valid || !$('gradeGoal').value ? 'Choose a target from 0 to 110.' : '';
    previewGrades(issue ? null : g);
    if (issue) { $('gradeOut').textContent = issue; return; }
    $('gradeOut').textContent = g.w > 100 ? `Your weights add up to ${g.w}%. They should be 100% or less.` : g.now == null ? 'Add a grade and how much it counts.' : `You have ${g.now.toFixed(1)}% now.${g.need == null ? '' : g.need > 100 ? ` You would need ${g.need.toFixed(1)}% on the rest, so ${c.goal ?? 90}% is out of reach without extra credit.` : g.need <= 0 ? ` You will finish with at least ${c.goal ?? 90}% no matter what.` : ` You need ${g.need.toFixed(1)}% on the remaining ${100 - g.w}% to finish with ${c.goal ?? 90}%.`}`; };
  box.replaceChildren(...c.grades.map((g, n) => { const f = (k, type, label) => { const x = el('input', { type, value: g[k] ?? '', min: 0, step: 'any', oninput: () => { g[k] = type === 'number' ? (x.value === '' ? null : +x.value) : x.value; save(); total(); } }); return el('label', {}, label, x); }; return el('div', { className: 'fields' }, f('name', 'text', 'What'), f('weight', 'number', 'Counts for %'), f('score', 'number', 'Your score %'), btn('Remove', () => { c.grades.splice(n, 1); save(); drawGrades(); })); }));
  total();
}
$('gradeClass').onchange = drawGrades; $('gradeAdd').onclick = () => { const c = data.courses[$('gradeClass').value]; if (!c) return openClass(); c.grades.push({ name: '', weight: null, score: null }); save(); drawGrades(); };
$('gradeGoal').oninput = () => { const c = data.courses[$('gradeClass').value]; if (c) { if (!$('gradeGoal').validity.valid || !$('gradeGoal').value) { $('gradeOut').textContent='Choose a target from 0 to 110.'; previewGrades(null); return; } c.goal = +$('gradeGoal').value; save(); const v = $('gradeGoal').value; drawGrades(); $('gradeGoal').value = v; } };

// Library: every file in one place, searchable, with page numbers when the file has them.
const allFiles = () => items().flatMap(i => [...i.files, ...i.added].map(f => ({ f, i })));
function findIn(text, q) { const at = text.toLowerCase().indexOf(q.toLowerCase()); if (at < 0) return null; const pages = text.slice(0, at).split('\f').length; return { page: text.includes('\f') ? pages : 0, bit: text.slice(Math.max(0, at - 60), at + q.length + 90).replace(/\s+/g, ' ').trim() }; }
function drawLibrary() {
  const q = $('libFind').value.trim().toLowerCase(), all = allFiles(), hits = all.map(x => ({ ...x, hit: q ? findIn(x.f.text || '', q) : null })).filter(x => !q || x.hit || x.f.name.toLowerCase().includes(q));
  $('libList').replaceChildren(...hits.map(({ f, i, hit }) => el('section', { className: 'dash' }, fileRow(f, i, Object.assign([], { at: hit?.page, note: data.courses[i.courseId].name })), ...(hit ? [p(`${hit.page ? `Page ${hit.page}: ` : ''}"${hit.bit}"`)] : []))), ...(hits.length ? [] : [p(all.length ? 'No file has that in it.' : 'No files yet. Add a worksheet, slides or a chapter.')]));
}
$('libFind').oninput = drawLibrary;

// Search everything: Ctrl+K.
const FIND_SETTING = { look: 'look, dark mode, light mode, color, theme, font, lettering, spacing, compact, customize, appearance', home: 'home page, customize', account: 'account, name, sign out, log out, tour', classes: 'hide a class, edit class', calendars: 'calendars, canvas, google calendar', reminders: 'reminders, notifications', study: 'study minutes, priority', data: 'ai, claude, download my data, delete my data' };
function drawFind() {
  const q = $('findBox').value.trim().toLowerCase(), hit = s => !q || s.toLowerCase().includes(q), res = [];
  for (const [k, , b] of PAGES) { const t = PAGE_NAMES[k]; if (t && hit(t)) res.push([t, 'Page', () => { picked = atClass = null; atTools = true; show(k); }]); }
  if (q) for (const [k, words] of Object.entries(FIND_SETTING)) if (words.split(', ').some(w => w.includes(q))) res.push([SECTIONS[k], 'Settings', () => openSettings(k)]);
  for (const c of Object.values(data.courses)) if (c.on && hit(c.name)) res.unshift([c.name, 'Class', () => openClassPage(c)]);
  for (const [k, t] of Object.entries(TOOLS)) if (hit(t.name)) res.push([t.name, 'Study tool', () => openStudy(k, '')]);
  if (q) { for (const i of items()) if (hit(i.title) || hit(i.text || '')) res.unshift([i.title, data.courses[i.courseId].name, () => go(i)]);
    for (const { f, i } of allFiles()) if (hit(f.name) || (q.length > 2 && hit(f.text || ''))) res.push([f.name, 'File', () => openFile(f, i, findIn(f.text || '', q)?.page || 1)]);
    for (const r of data.saved || []) if (hit(r.name) || (r.tool === 'cards' && r.data.cards.some(c=>hit(c.front) || hit(c.back)))) res.push([r.name, 'Saved ' + TOOLS[r.tool].name.toLowerCase(), () => { openStudy(r.tool, ''); showRec(r); }]); }
  $('findList').replaceChildren(...res.slice(0, 12).map(([t, s, f]) => { const b = btn('', () => { $('find').close(); f(); }); b.append(el('span', { textContent: t }), el('span', { className: 'soft', textContent: s })); return b; }), ...(res.length ? [] : [p('Nothing found.')]));
}
const openFind = () => { if (!me || document.querySelector('dialog[open]')) return; $('findBox').value = ''; drawFind(); $('find').showModal(); $('findBox').focus(); };
$('findBtn').onclick = openFind; $('findBox').oninput = drawFind; $('findBox').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('findList').querySelector('button')?.click(); } else if (e.key === 'ArrowDown') { e.preventDefault(); $('findList').querySelector('button')?.focus(); } };
$('findList').onkeydown = e => { const m = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[e.key]; if (m) { e.preventDefault(); (document.activeElement[m] || $('findBox')).focus(); } };
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openFind(); } });

// Details on one piece of work: steps, time, grade weight.
function workDetails(i) {
  const add = el('input', { type: 'text', placeholder: 'Add a step', autocomplete: 'off' }); add.setAttribute('aria-label', 'Add a step');
  const put = () => { if (!add.value.trim()) return add.focus(); (i.steps ||= []).push({ t: add.value.trim(), done: false }); save(); draw(); $('view').querySelector('.steps2 input[type=text]')?.focus(); }; add.onkeydown = e => { if (e.key === 'Enter') put(); };
  return el('section', { className: 'steps2' }, p(`${KINDS[kindOf(i)]}. About ${span(minutesLeft(i))} left${i.minutes ? '' : ' (estimate)'}.${i.weight ? ` ${i.weight}% of your grade.` : ''}`, 'soft'),
    el('h3', { textContent: i.steps?.length ? `Steps (${i.steps.filter(s => s.done).length} of ${i.steps.length})` : 'Steps' }), ...(i.steps || []).map((s, n) => { const c = el('input', { type: 'checkbox', checked: s.done, onchange: () => { s.done = c.checked; save(); draw(); } }); return el('div', { className: 'workRow' }, el('label', { className: 'check' }, c, s.t), btn('Remove', () => { i.steps.splice(n, 1); save(); draw(); })); }),
    el('div', { className: 'askRow' }, add, btn('Add', put), ...(i.steps?.length ? [] : [btn('Suggest steps', () => { i.steps = STEPS[kindOf(i)].map(t => ({ t, done: false })); save(); draw(); })])));
}
const STEPS = { book: ['Read it', 'Summarize it', 'Make flashcards'], notes: ['Read them', 'Make flashcards'], work: ['Read the instructions', 'Do the questions', 'Check your answers', 'Turn it in'], quiz: ['Review your notes', 'Go through flashcards', 'Take a practice test'], test: ['List the topics', 'Take a skill check', 'Study your weak topics', 'Take a practice test', 'Review what you missed'], project: ['Read the rubric', 'Choose a topic', 'Research', 'Make a first version', 'Compare it to the rubric', 'Turn it in'], essay: ['Read the question', 'Choose a main point', 'Outline', 'Write a draft', 'Add sources', 'Revise and turn in'] };

for (const c of document.querySelectorAll('#remindAt input')) c.onchange = () => { data.remindAt = [...document.querySelectorAll('#remindAt input:checked')].map(x => +x.value); save(); };
$('exportBtn').onclick = () => { const u = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' })); el('a', { href: u, download: 'study-sync-data.json' }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };

// To-do board and matrix.
function todoGroups(list, view) {
  const col = (t, l) => el('section', { className: 'dash' }, el('h2', { textContent: `${t} (${l.length})` }), ...l.map(i => taskRow(i, view === 'board' && !i.done ? btn(i.doing ? 'Not started' : 'Start', () => { i.doing = !i.doing; save(); draw(); }) : null)));
  if (view === 'board') return [col('Not started', list.filter(i => !i.done && !i.doing)), col('Doing', list.filter(i => !i.done && i.doing)), col('Done', list.filter(i => i.done))];
  const urgent = i => i.dueAt && i.dueAt < Date.now() + 3 * DAY, big = i => i.importance === 3 || i.weight >= 10 || ['test', 'project'].includes(kindOf(i)), l = list.filter(i => !i.done);
  return [col('Do now', l.filter(i => urgent(i) && big(i))), col('Schedule', l.filter(i => !urgent(i) && big(i))), col('Finish quickly', l.filter(i => urgent(i) && !big(i))), col('Later', l.filter(i => !urgent(i) && !big(i)))];
}
// The sample class comes with a little history, so the personal features have something to show.
function sampleHistory() {
  const T = (topic, ...ok) => [`b|${topic.toLowerCase()}`, { courseId: 'b', topic, tries: ok.map(o => ({ ok: o, at: Date.now(), share: 1 })) }], q = (question, choices, answer, why, topic) => ({ question, choices, answer, why, topic });
  data.sampled = true; data.skills = { ...data.skills, ...Object.fromEntries([T('Photosynthesis', 0, 1, 0), T('Cell membrane', 1, 1, 1)]) };
  data.saved = [{id:newId(),tool:'cards',sample:true,courseId:'b',itemId:'s1',name:'Cells and energy',at:Date.now(),data:{cards:[
    ['Which organelle holds most of a plant cell’s DNA?', 'Nucleus'],
    ['Where does photosynthesis take place in plant cells?', 'Chloroplast'],
    ['Which structure controls what enters and leaves a cell?', 'Cell membrane'],
    ['Where does most aerobic ATP production occur in a muscle cell?', 'Mitochondrion']
  ].map(([front,back])=>({front,back,next:0}))}}, { id: newId(), tool: 'test', sample: true, name: 'Sample test: Cells', at: Date.now(), courseId: 'b', data: { scored: true, mine: [0, 1, 0], text: 'Chloroplasts capture sunlight and make sugar through photosynthesis.', topic: 'Cells', qs: [
    q('What does the cell membrane control?', ['What enters and leaves the cell', 'The cell instructions', 'The color of the cell', 'How old the cell is'], 0, 'The membrane controls what passes in and out.', 'Cell membrane'), q('Which part stores DNA?', ['Vacuole', 'Nucleus', 'Cell wall', 'Ribosome'], 1, 'The nucleus stores the genetic instructions.', 'Organelles'),
    q('In photosynthesis, where does the oxygen come from?', ['Carbon dioxide', 'Water', 'Sugar', 'Soil'], 0 + 1, 'Water is split apart and its oxygen is released.', 'Photosynthesis')] } }, ...(data.saved || []).filter(r => !r.sample)];
}
