// "I don't get this": finds the student's own files, deadlines and past answers about a topic, and builds the help around them.
const COMMON = words('what does this that with have from they them then than when where which while will would about your need many work worksheet chapter answer question explain understand because into more most some each other between make made show tell help study class compare describe there their these those using used very just really still dont know');
const topicWords = s => new Set([...words(String(s || ''))].filter(w => !COMMON.has(w)));
const alike = (a, b) => { let n = 0; for (const w of a) if (b.has(w)) n++; const m = Math.min(a.size, b.size); return m ? n / m : 0; };
const STUCK = /\b(?:do\s*n[o']?t|dont|do not|can't|cant)\s+(?:really\s+)?(?:get|understand|know|follow)\b/i;
const cleanTopic = q => q.replace(/^\s*(?:i\s+)?(?:still\s+)?(?:really\s+)?(?:do\s*n[o']?t|dont|do not|can't|cant)\s+(?:really\s+)?(?:get|understand|know|follow)\s*/i, '').replace(/[.!\s]+$/, '').trim();
const dayName = t => new Date(t).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

// Every multiple-choice question answered wrong, newest first.
function wrongAnswers() {
  const out = [], add = (r, q, v) => { if (v != null && v >= 0 && v !== q.answer && q.choices?.[v]) out.push({ courseId: r.courseId || r.data.courseId || '', q: q.question, picked: q.choices[v], right: q.choices[q.answer] }); };
  for (const r of data.saved || []) {
    if (r.tool === 'test' && r.data.scored) r.data.qs.forEach((q, n) => add(r, q, r.data.mine[n]));
    if (r.tool === 'check') r.data.topics.forEach(t => t.log.forEach(x => add(r, t.qs[x.at], x.pick)));
    if (r.tool === 'video') (r.data.quiz || []).forEach((q, n) => add(r, q, r.data.mine?.[n]));
  }
  return out;
}
function knows(topic, courseId = '', item = null) {
  const want = topicWords(topic), k = { topic, courseId, files: [], due: null, weak: null, strong: null, missed: null, seen: null, again: false };
  const near = items().map(i => { const text = [i.text, filesText(i)].filter(Boolean).join('\n'), has = topicWords(i.title + ' ' + text); let n = 0; for (const w of want) if (has.has(w)) n++; return { i, text, score: i === item ? 9 : want.size ? n / want.size : 0 }; })
    .filter(x => x.text && x.score >= .5 && (!courseId || x.i.courseId === courseId)).sort((a, b) => b.score - a.score);
  k.files = near.slice(0, 3); if (!courseId && near[0]) k.courseId = near[0].i.courseId; const same = x => !k.courseId || x.courseId === k.courseId;
  if (k.courseId) { const open = tasks().filter(i => !i.done && !i.plain && i.dueAt > Date.now() && i.courseId === k.courseId).sort((a, b) => a.dueAt - b.dueAt); k.due = open.find(i => ['test', 'quiz'].includes(kindOf(i))) || open.find(i => near.some(x => x.i === i)) || null; }
  if (want.size) {
    const like = s => alike(want, topicWords(s)), all = skillList().filter(s => same(s) && s.level != null);
    k.weak = all.filter(s => s.level < 75 && like(s.topic) >= .5).sort((a, b) => a.level - b.level)[0] || null;
    k.strong = !k.courseId ? null : all.filter(s => s.courseId && s.level >= 75 && s !== k.weak).sort((a, b) => like(b.topic) - like(a.topic) || b.level - a.level)[0] || null;
    k.missed = wrongAnswers().filter(x => same(x) && like(x.q + ' ' + x.right) >= .5)[0] || null;
    k.seen = (data.saved || []).find(r => ['video', 'lesson'].includes(r.tool) && like(r.name + ' ' + (r.data.title || '')) >= .6) || null;
  }
  return k;
}
// The same facts, as cards to show and as notes for the AI.
const cut = (s, n) => s.length > n ? s.slice(0, n - 1).trim() + '…' : s;
const knownFacts = k => [k.files[0] && ['book', 'Your class file', k.files[0].i.title], k.due && ['clock', 'What it is for', `${k.due.title}, ${dayName(k.due.dueAt)}`], k.missed ? ['pencil', 'What you mixed up', `You picked "${k.missed.picked}" for "${k.missed.q}"`] : k.weak && ['chart', 'Where you are', `${k.weak.topic}: ${band(k.weak.level).toLowerCase()}`], k.strong && ['star', 'What you already know', k.strong.topic]].filter(Boolean);
const knownNotes = k => { const l = [k.due && `Getting ready for: ${k.due.title}.`, k.missed && `Got this wrong before: "${k.missed.q}" They chose "${k.missed.picked}". The right answer is "${k.missed.right}". Clear up this mix-up directly.`, k.weak && `Weak in: ${k.weak.topic}.`, k.strong && `Already knows well: ${k.strong.topic}. Build on it.`, k.again && 'An earlier explanation did not work. Use a completely different way of explaining it, with new examples.'].filter(Boolean); return l.length ? `About this student, from their own past work. Use it to choose what to teach. Be kind about mistakes:\n- ${l.join('\n- ')}\nUse the same terms as the class material.\n\n` : ''; };
const knownText = k => k.files.map(x => x.text).join('\n\n');
const factCards = facts => el('div', { className: 'facts' }, ...facts.map(([ic, a, b]) => el('div', { className: 'fact' }, icon(ic), el('div', {}, el('b', { textContent: a }), el('span', { textContent: b })))));
// The opening scene of a personal video. Written here, not by the AI, so it only says what is true.

let stuckOn = null, stuckBusy = false;
function openStuck({ topic = '', courseId = '', item = null, again = false } = {}) {
  stuckOn = { courseId, item, again }; $('stuckTopic').value = topic; $('stuckOut').textContent = ''; $('stuckNote').textContent = '';
  const ideas = item ? questions([item.text, filesText(item)].join('\n')).slice(0, 4) : [...new Set([...weakest().map(s => s.topic), ...wrongAnswers().map(x => x.q)])].slice(0, 4);
  $('stuckIdeas').replaceChildren(...(topic ? [] : ideas).map(t => btn(cut(t, 70), () => { $('stuckTopic').value = t; drawStuck(); })));
  for (const [id, t] of [['stuckVideo', 'video'], ['stuckLesson', 'lesson']]) $(id).replaceChildren(TOOLS[t].name === 'Teach me' ? 'Teach me step by step' : 'Make me a video', ...(locked(t) ? [el('span', { className: 'tier', textContent: needs(t).name })] : []));
  drawStuck(); if (!$('stuck').open) $('stuck').showModal(); if (!topic) $('stuckTopic').focus();
}
const stuckTopic = () => cleanTopic($('stuckTopic').value) || $('stuckTopic').value.trim();
function drawStuck() {
  const t = stuckTopic(), k = t || stuckOn.item ? knows(t || stuckOn.item.title, stuckOn.courseId, stuckOn.item) : null, f = k ? knownFacts(k) : [];
  $('stuckKnows').replaceChildren(...(f.length ? [el('h3', { textContent: 'What I already know' }), factCards(f)] : t ? [p('Nothing in your files or past answers matches this yet, so this will use general knowledge. Add your notes or slides to make it fit your class.', 'soft')] : [])); return k;
}
let stuckWait; $('stuckTopic').oninput = () => { clearTimeout(stuckWait); stuckWait = setTimeout(drawStuck, 250); };
function stuckHelp() {
  const topic = stuckTopic() || stuckOn.item?.title; if (!topic) { $('stuckNote').textContent = "Type what you don't get first."; $('stuckTopic').focus(); return null; }
  const k = drawStuck() || knows(topic, stuckOn.courseId, stuckOn.item); k.again = stuckOn.again; const all = knownText(k);
  return { name: cut(topic, 80), topic, text: all ? bestParts(all, topic, MAX_CHARS).text : '', courseId: k.courseId, k, itemId: stuckOn.item?.id };
}
const stuckMake = t => () => { const m = stuckHelp(); if (!m) return; $('stuck').close(); openStudy(t, ''); $('focus').value = m.topic; return make(m); };
$('stuckVideo').onclick = stuckMake('video'); $('stuckLesson').onclick = stuckMake('lesson');
$('stuckExplain').onclick = async () => {
  const m = stuckHelp(); if (!m) return; const again = !!$('stuckOut').textContent; if (again) m.k.again = true; stuckBusy = true;
  await withAI($('stuckNote'), async () => { const was = $('stuckOut').textContent; $('stuckOut').textContent = ''; await think(`${about(m, { text: m.text })}The student says they don't get this.${was ? ` This explanation did not help:\n"""${was.slice(0, 1500)}"""\n` : ''}\nExplain it in simple words with one everyday example. Use at most 180 words. End with one short question that checks if it makes sense now.`, { system: TEACH, onText: t => { $('stuckOut').textContent = t; } }); });
  stuckBusy = false; if ($('stuckOut').textContent) $('stuckExplain').textContent = "I still don't get it";
};
$('stuckCancel').onclick = () => $('stuck').close(); $('stuck').onclose = () => { const n = $('stuckNote'), q = aiQueue.findIndex(x => x.note === n); if (q >= 0) aiQueue.splice(q, 1)[0].go('drop'); else if (aiStop?.note === n) aiStop.abort(); $('stuckExplain').textContent = 'Explain it now'; };
