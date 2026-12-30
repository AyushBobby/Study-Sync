// Video lessons: drawn scenes that build up while a voice explains them. Everything plays in the browser.
const ICONS = {
  sun: '<circle cx="24" cy="24" r="9" class="y"/><path d="M24 5v5M24 38v5M5 24h5M38 24h5M10.500 10.500l3.500 3.500M34 34l3.500 3.500M37.500 10.500L34 14M14 34l-3.500 3.500"/>', leaf: '<path class="g" d="M8 40C6 18 18 8 41 7c1 23-9 35-33 33z"/><path d="M8 40L29 19"/>', water: '<path class="b" d="M24 5c9 12 14 18 14 25a14 14 0 0 1-28 0c0-7 5-13 14-25z"/><path d="M17 31a7 7 0 0 0 6 6"/>', air: '<path d="M5 18h24a6 6 0 1 0-6-6M5 26h32a6 6 0 1 1-6 6M5 34h15a5 5 0 1 1-5 5"/>',
  cell: '<ellipse class="g" cx="24" cy="24" rx="19" ry="16"/><circle class="o" cx="20" cy="23" r="6"/><path d="M32 17h1M34 27h1M29 33h1"/>', atom: '<ellipse cx="24" cy="24" rx="19" ry="7"/><ellipse cx="24" cy="24" rx="19" ry="7" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="19" ry="7" transform="rotate(120 24 24)"/><circle class="o" cx="24" cy="24" r="4"/>', flask: '<path class="b" d="M19 6h10M21 6v13L9 38a3 3 0 0 0 3 4h24a3 3 0 0 0 3-4L27 19V6"/><path d="M15 30h18"/>', bolt: '<path class="y" d="M27 4L10 27h12l-3 17 19-25H26z"/>',
  book: '<path class="b" d="M24 12c-5-4-11-5-18-4v29c7-1 13 0 18 4 5-4 11-5 18-4V8c-7-1-13 0-18 4z"/><path d="M24 12v29"/>', pencil: '<path class="y" d="M8 40l3-11L32 8l8 8-21 21z"/><path d="M28 12l8 8"/>', idea: '<path class="y" d="M17 33c0-5-6-7-6-15a13 13 0 0 1 26 0c0 8-6 10-6 15z"/><path d="M18 38h12M20 43h8"/>', chart: '<path d="M7 6v35h35"/><path class="b" d="M13 41V28h6v13M23 41V19h6v22M33 41V11h6v30"/>',
  clock: '<circle class="o" cx="24" cy="24" r="18"/><path d="M24 13v11l8 5"/>', people: '<circle class="o" cx="17" cy="16" r="7"/><path class="o" d="M5 41c0-20 24-20 24 0z"/><path d="M29 10a7 7 0 0 1 2 13M34 28c6 2 9 6 9 13"/>', globe: '<circle class="b" cx="24" cy="24" r="18"/><path d="M6 24h36M24 6c-12 10-12 26 0 36M24 6c12 10 12 26 0 36"/>', building: '<path class="y" d="M5 18L24 6l19 12z"/><path d="M10 18v18M19 18v18M29 18v18M38 18v18M5 41h38M7 36h34"/>',
  scale: '<path d="M24 6v35M14 41h20M8 13h32"/><path class="g" d="M8 13L2 28h12zM40 13l-6 15h12z"/>', heart: '<path class="o" d="M24 41C4 27 5 9 16 9c5 0 8 5 8 5s3-5 8-5c11 0 12 18-8 32z"/>', food: '<path class="o" d="M24 14c-14-7-19 5-16 15s9 14 16 10c7 4 13 0 16-10s-2-22-16-15z"/><path d="M24 14c0-5 2-8 7-10"/>', star: '<path class="y" d="M24 5l6 13 14 2-10 10 2 14-12-7-12 7 2-14L4 20l14-2z"/>' };
const icon = n => { const s = el('span', { className: 'ic' }); s.dataset.i = n; s.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONS[n] || ICONS.star}</svg>`; return s; };
const foxArt = (id, box) => { const s = el('span', { className: 'vFox' }); s.innerHTML = `<svg class="art" viewBox="0 0 ${box}" aria-hidden="true"><use href="#${id}"/></svg>`; return s; };
const VCOLORS = ['#c8f0d8', '#cfe6fb', '#fbe98a', '#ffd3c4'];
let vStop = () => {}; // only one lesson plays at a time

// Voices differ by browser. The most natural ones come first.
const VRANK = [[/natural.*|.*online/i, 100], [/ava|aria|jenny|emma|andrew|brian/i, 12], [/premium|enhanced/i, 85], [/google us/i, 80], [/google/i, 70], [/siri|samantha|allison|karen|daniel/i, 60], [/zira|hazel/i, 30], [/mark/i, 20], [/en[-_]us/i, 6]];
const voiceScore = v => VRANK.reduce((a, [re, n]) => a + (re.test(v.name + ' ' + v.lang) ? n : 0), 0);
const goodVoices = () => 'speechSynthesis' in self ? speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang)).sort((a, b) => voiceScore(b) - voiceScore(a)).slice(0, 8) : [];
const voiceName = v => v.name.replace(/^(Microsoft|Apple)\s+/i, '').replace(/\s*(Online)?\s*(\(Natural\))?\s*-\s*English.*$/i, '').replace(/\s*\(.*\)$/, '');
if ("speechSynthesis" in self) speechSynthesis.getVoices(); // browsers load voices late, so ask early
let popper = null, voicesLate = false;
function popSound() { try { popper ||= new AudioContext(); const o = popper.createOscillator(), g = popper.createGain(), t = popper.currentTime; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(760, t + .08); g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .14); o.connect(g).connect(popper.destination); o.start(t); o.stop(t + .15); } catch { /* sound effects are optional */ } }
const PACE = 1.22; // a lively talking speed; the viewer's own speed multiplies it

// "total" is how many scenes are coming. With it, the lesson plays while later scenes are still being made.
function videoPlayer(v, total = 0) {
  const title = { kind: 'title', heading: v.title, say: v.hook, items: [] }, list = () => [title, ...v.scenes.filter(s => s.heading !== 'Made for you')], root = el('section', { className: 'video' }), screen = el('div', { className: 'vScreen' }), cap = el('p', { className: 'vCap' }), segs = el('div', { className: 'vSegs' });
  root.setAttribute('aria-label', 'Video lesson: ' + v.title);
  let at = 0, beat = 0, on = false, sound = 'speechSynthesis' in self && localStorage.voice !== 'off', speed = 1, run = 0, timer, guard, watch, tick, begun = false, pre = false, making = total > 0, waiting = false, picked = null;
  const beats = s => s.kind === 'guess' ? [s.say, '', `${s.choices[s.answer]}. ${s.why}`] : [s.say, ...s.items.map(i => i.say)];
  const card = (i, n) => { const c = el('div', { className: 'vItem' }, icon(i.icon), el('b', { textContent: i.label }), el('span', { textContent: i.note || '' })); c.dataset.n = n + 1; return c; };
  const ended = () => !making && at === list().length - 1 && beat >= beats(list()[at]).length - 1;
  function build() {
    const s = list()[at], scene = el('div', { className: 'vScene' }), body = el('div', { className: 'vBody ' + s.kind }, ...s.items.map(card)); body.style.setProperty('--n', s.items.length || 1); picked = null;
    if (s.kind === 'cycle') { [...body.children].forEach((c, n) => { const a = -Math.PI / 2 + n * 2 * Math.PI / s.items.length; c.style.left = 50 + Math.cos(a) * 36 + '%'; c.style.top = 50 + Math.sin(a) * 33 + '%'; }); body.prepend(el('i', { className: 'vRing' }, el('i'))); }
    const badge = { compare: 'vs', like: 'is like' }[s.kind]; if (badge && body.children.length > 1) body.children[0].after(el('em', { className: 'vMid', textContent: badge }));
    if (s.kind === 'guess') body.replaceChildren(...s.choices.map((c, n) => { const b = btn(c, () => { if (beat > 1) return; picked = n; beat = 2; if (on) line(); else draw(); }, 'vPick'); b.dataset.c = n; return b; }), el('i', { className: 'vTime' }));
    const pics = [...new Set((at ? s.items : v.scenes.flatMap(x => x.items)).map(i => i.icon))], floats = el('div', { className: 'vFloat' }, ...(pics.length ? [0, 1, 2, 3, 4, 5].map(n => icon(pics[n % pics.length])) : [])); floats.setAttribute('aria-hidden', 'true');
    screen.style.background = VCOLORS[(at + 3) % 4]; scene.style.background = VCOLORS[at % 4];
    scene.append(floats, ...(s.kind === 'title' ? [el('div', { className: 'vTitle' }, el('h3', {}, ...s.heading.split(' ').map((w, n) => { const x = el('span', { textContent: w + ' ' }); x.style.animationDelay = n * .1 + 's'; return x; })), foxArt('foxbooks', '380 300'))] : [el('h3', { textContent: s.heading }), body, foxArt('peek', '200 172')]));
    screen.replaceChildren(scene, cap);
    if (!begun || pre) { const b = btn('', () => play(true), pre ? 'vBig vPre' : 'vBig'); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l12 7-12 7z"/></svg><span>${pre ? 'Watch with sound' : 'Play lesson'}</span>`; screen.append(b); }
  }
  function drawSegs() {
    const all = list(), n = Math.max(all.length, making ? total : 0);
    while (segs.children.length > n) segs.lastChild.remove(); while (segs.children.length < n) { const k = segs.children.length, b = btn('', () => jump(k)); b.append(el('i')); segs.append(b); }
    [...segs.children].forEach((g, k) => { const s = all[k]; g.disabled = !s; g.title = s?.heading || 'Still being made'; g.setAttribute('aria-label', `Part ${k + 1}: ${g.title}`); g.firstChild.style.width = k < at ? '100%' : k === at ? (beat + 1) / beats(s).length * 100 + '%' : '0'; g.setAttribute('aria-current', k === at); });
  }
  function draw() {
    const s = list()[at]; for (const c of screen.querySelectorAll('.vItem')) { c.classList.toggle('in', +c.dataset.n <= Math.max(beat, 1)); c.classList.toggle('now', +c.dataset.n === Math.max(beat, 1)); }
    if (s.kind === 'guess') { screen.querySelector('.vTime').classList.toggle('go', beat === 1 && on); for (const b of screen.querySelectorAll('.vPick')) { const n = +b.dataset.c; b.disabled = beat > 1; b.classList.toggle('yes', beat > 1 && n === s.answer); b.classList.toggle('no', beat > 1 && n === picked && n !== s.answer); } }
    const text = waiting ? 'Drawing the next part' : begun ? beats(s)[beat] || (s.kind === 'guess' ? 'Take a guess' : '') : ''; if (cap.dataset.t !== text || !text) { cap.dataset.t = text; cap.replaceChildren(...text.split(' ').map(w => el('span', { textContent: w + ' ' }))); if (!text) cap.replaceChildren(); }
    drawSegs(); playB.textContent = on ? 'Pause' : begun && ended() ? 'Watch again' : 'Play'; root.classList.toggle('talking', on && !waiting);
  }
  // Caption words light up as they are said.
  const light = n => [...cap.children].forEach((w, k) => w.classList.toggle('said', k <= n));
  const hush = () => { run++; clearTimeout(timer); clearTimeout(guard); clearInterval(watch); clearInterval(tick); if ('speechSynthesis' in self) speechSynthesis.cancel(); };
  function line() {
    hush(); if (on && !root.offsetParent) { if (pre) return rest(); on = false; } draw(); if (!on) return;
    const s = list()[at], mine = run, rate = PACE * speed, text = beats(s)[beat] || '', count = text.split(/\s+/).length, est = text ? (count * 310 + 350) / rate : (s.kind === 'guess' ? 3500 : 300) / speed, next = () => { if (mine === run) { clearTimeout(guard); timer = setTimeout(() => mine === run && step(1), 25 / speed); } };
    watch = setInterval(() => { if (!root.isConnected || !root.offsetParent) pre ? rest() : pause(); }, 500);
    const start = Date.now(); let real = false; if (text) { light(0); tick = setInterval(() => { if (!real) light(Math.floor((Date.now() - start) / est * count)); }, 90); }
    if (sound && !pre && beat && text && s.kind !== 'guess') popSound();
    if (!sound || pre || !text) { timer = setTimeout(next, est); return; }
    if (!goodVoices().length && !voicesLate) { const go = () => { clearTimeout(timer); voicesLate = true; if (mine === run) line(); }; speechSynthesis.addEventListener("voiceschanged", go, { once: true }); timer = setTimeout(go, 1500); return; }
    const u = new SpeechSynthesisUtterance(text), vs = goodVoices(); u.voice = vs.find(x => x.name === localStorage.voice) || vs[0] || null; u.lang = u.voice?.lang || 'en-US'; u.rate = rate; u.pitch = text.includes('?') ? 1.12 : beat ? 1.04 : 1.08;
    u.onboundary = e => { if (mine === run && e.name === 'word') { real = true; light(text.slice(0, e.charIndex).split(/\s+/).length - 1); } };
    u.onend = next; u.onerror = () => { if (mine === run) timer = setTimeout(next, est); }; guard = setTimeout(next, est * 3 + 4000); speechSynthesis.speak(u);
  }
  function step(d) {
    if (d > 0 && beat < beats(list()[at]).length - 1) beat++; else if (d > 0 && at < list().length - 1) { at++; beat = 0; build(); } else if (making) { hush(); waiting = true; draw(); return; } else if (pre) { at = beat = 0; build(); } else { on = false; hush(); draw(); return; } line();
  }
  function play(first) { vStop(); vStop = pause; if (pre) { pre = false; begun = false; } if (!begun || ended()) { begun = true; at = beat = 0; build(); } on = true; waiting = false; line(); if (first) playB.focus(); }
  function pause() { if (!on) return; on = waiting = false; hush(); if (pre) { pre = false; screen.querySelector('.vBig')?.remove(); } draw(); }
  // On the homepage it plays silently with captions until someone presses play.
  function preview() { if (begun || on) return; pre = begun = on = true; at = beat = 0; build(); line(); }
  function rest() { if (!pre) return; pre = begun = on = false; hush(); at = beat = 0; build(); draw(); }
  const jump = n => { begun = true; pre = waiting = false; at = clamp(n, 0, list().length - 1); beat = 0; build(); if (on) line(); else { beat = beats(list()[at]).length - 1; draw(); } };
  const playB = btn('Play', () => on ? pause() : play(), 'main'), speedB = btn('1x', () => { speed = { 1: 1.25, 1.25: 1.5, 1.5: .8, .8: 1 }[speed]; speedB.textContent = speed + 'x'; if (on && !waiting) line(); });
  const voiceS = el('select', { className: 'vVoice', onchange: () => { sound = voiceS.value !== 'off'; localStorage.voice = voiceS.value; if (on && !waiting) line(); } }); voiceS.setAttribute('aria-label', 'Voice');
  const fillVoices = () => { const vs = goodVoices(), names = new Set(vs.map(x => x.name)); voiceS.replaceChildren(...vs.map(x => el('option', { value: x.name, textContent: 'Voice: ' + voiceName(x) })), ...(vs.length ? [] : [el('option', { value: 'on', textContent: 'Voice on' })]), el('option', { value: 'off', textContent: 'Voice off' })); voiceS.value = !sound ? 'off' : names.has(localStorage.voice) ? localStorage.voice : voiceS.options[0].value; };
  fillVoices(); if ('speechSynthesis' in self) speechSynthesis.addEventListener('voiceschanged', fillVoices); else voiceS.hidden = true;
  speedB.setAttribute('aria-label', 'Speed');
  root.append(screen, segs, el('div', { className: 'vBar' }, playB, btn('Back', () => jump(at - 1)), btn('Next', () => jump(at + 1)), voiceS, speedB, btn('Full screen', () => document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.())));
  const grown = () => { drawSegs(); if (!waiting) return; waiting = false; if (on) step(1); };
  root.more = grown; root.at = () => at; root.finish = () => { if (!making) return; making = false; grown(); draw(); };
  build(); draw(); root.play = play; root.pause = pause; root.preview = preview; root.idle = () => pre || !begun; root.rest = rest; return root;
}

const VKIND = { big: [2, 3, 'one striking picture at a time, shown huge'], list: [3, 4, 'separate ideas or parts'], steps: [3, 4, 'things that happen in order'], like: [2, 2, 'the idea first, then something from everyday life that works the same way'], myth: [2, 2, 'a mistake people make first, then what is really true'], compare: [2, 2, 'two things side by side'], cycle: [3, 5, 'a process that repeats'] };
const HOST = TEACH + " You are the voice of a fun, fast video, like a friendly older student who loves this topic. Use short sentences, contractions, everyday words and surprising examples. Talk to 'you'. Teach from the first word. Never mention the video, the lesson, its parts, how it was made, or the student's files, tests or past answers. Never say 'in this scene', 'in conclusion' or 'let us dive in'.";
TOOLS.video = { name: 'Video lesson', hint: 'Turns a chapter, slides or any topic into a quick video with moving pictures and a voice.', go: 'Make my video' };
let liveVideo = null, VIDEO_LIMIT = 240000; // after this long, a video ends with the parts it has
MAKE.video = async extra => {
  const ctl = aiStop, began = Date.now(), late = () => Date.now() - began > VIDEO_LIMIT;
  const m = withKnown(extra || getMaterial()), d = await digest(m.text), n = +$('vidLength').value, courseId = extra?.courseId ?? courseOf($('src').value), part = (q, size) => about(m, { text: d.text ? bestParts(d.text, q, size).text : '' }), stopped = () => ctl.signal.aborted; note('Planning the video');
  if (cloud) return fastVideo(m, d, n, courseId);
  const plan = await think(`${part(m.topic || m.name, 5400)}Plan a short, lively video that teaches this to a student who is new to it. "title" is at most 6 words. "hook" is 1 or 2 short spoken sentences with a surprising fact or question, at most 16 words. Then give ${n} scenes in teaching order, from the basics to the hard part. "heading" is at most 5 words. "covers" says what it teaches in at most 12 words. Use at least 3 different kinds. "kind" is ${Object.entries(VKIND).map(([k, x]) => `"${k}" for ${x[2]}`).join(', ')}.`, { system: HOST, schema: S.obj({ title: S.str, hook: S.str, scenes: S.arr(S.obj({ heading: S.str, covers: S.str, kind: S.pick(Object.keys(VKIND)) }), n, n) }) });
  plan.scenes.forEach((s, k) => { if (k && s.kind === plan.scenes[k - 1].kind) s.kind = { list: 'big', big: 'list' }[s.kind] || s.kind; });
  // It starts playing now. The title covers some of the time the first scene takes.
  const data = { title: plan.title, hook: plan.hook, scenes: [], quiz: [], courseId, known: knownFacts(m.k), mine: [] }, player = videoPlayer(data, n + 2), made = [];
  liveVideo = { data, player }; $('result').replaceChildren(el('h2', { textContent: m.name }), player); if (innerWidth <= 900) $('result').scrollIntoView(); player.play();
  const add = s => { data.scenes.push(s); player.more(); }, textOf = l => l.map(s => [s.say, ...s.items.map(i => i.say)].join(' ')).join('\n');
  try {
    for (const [k, s] of plan.scenes.entries()) {
      if (made.length && late()) break;
      note(`You can watch now. Making part ${k + 1} of ${n}`); const [lo, hi] = VKIND[s.kind], ask = () => think(`${part(s.heading + ' ' + s.covers, 1800)}Video: ${plan.title}\nAll parts: ${plan.scenes.map(q => q.heading).join('; ')}\n${made.length ? `Just said: ${made.at(-1).items.at(-1).say}\n` : ''}\nWrite only the part "${s.heading}". It teaches: ${s.covers}. It shows ${VKIND[s.kind][2]}.\n"say" is 1 spoken sentence of at most 8 words that goes straight to the point. Then give the pictures in order. For each one, "label" is at most 3 words, "note" is at most 5 words, "icon" is the closest picture, and "say" is what the voice says about it: at most 14 words, with a clear reason or example.`, { system: HOST, schema: S.obj({ say: S.str, items: S.arr(S.obj({ icon: S.pick(Object.keys(ICONS)), label: S.str, note: S.str, say: S.str }), lo, hi) }) });
      let x; try { x = await ask(); } catch (e) { if (stopped()) throw e; if (e.friendly || late()) { if (made.length) break; throw e; } try { x = await ask(); } catch (e2) { if (stopped() || !made.length) throw e2; continue; } }
      const scene = { kind: s.kind, heading: s.heading, ...x }; made.push(scene); add(scene);
      if (made.length === 2 && !late()) try { // a quick guess in the middle keeps the viewer involved
        const q = await think(`${textOf(made)}\n\nWrite 1 easy multiple-choice question about this, at most 14 words, with 4 choices of at most 4 words. "answer" is the position of the correct choice, counting from 0. "why" explains it in at most 14 words.`, { system: HOST, schema: MCQ }); if (goodQ(q)) add({ kind: 'guess', heading: q.question, say: q.question, items: [], choices: q.choices, answer: q.answer, why: q.why });
      } catch (e) { if (stopped()) throw e; }
    }
  } finally { player.finish(); }
  const short = made.length < n ? 'The AI is running slowly on this computer, so this video is shorter than planned. ' : '';
  if (!late()) note('Writing your quiz. Keep watching.');
  if (!late()) try { data.quiz = (await think(`${textOf(made).slice(0, 6000)}\n\nWrite 3 multiple-choice questions about this lesson. "answer" is the position of the correct choice, counting from 0. "why" explains it in one sentence.`, { schema: S.arr(MCQ, 3, 3) })).filter(goodQ); } catch { /* the video is finished, so it is kept without a quiz */ }
  return { name: m.name, data, after: short + basis(m, d) };
};
const sceneText = s => [s.say, ...s.items.map(i => i.say), ...(s.kind === 'guess' ? [`${s.choices[s.answer]}. ${s.why}`] : [])].join(' ');
const spoken = v => v.scenes.filter(s => s.heading !== 'Made for you').map(sceneText).join('\n');
SHOW.video = r => [liveVideo?.data === r.data ? liveVideo.player : videoPlayer(r.data), el('div', { className: 'actions' }, btn("I still don't get it", () => openStuck({ topic: r.data.title, courseId: r.data.courseId, again: true })), btn('Make flashcards from this', () => { pickTool('cards'); make({ name: r.data.title, topic: r.data.title, text: spoken(r.data), courseId: r.data.courseId }); }),
    btn(r.data.planned ? 'Review added to your calendar' : 'Plan a review', async e => { if (r.data.planned) return; const k = knows(r.data.title, r.data.courseId), days = k.due ? Math.max(1, Math.floor((k.due.dueAt - Date.now()) / DAY) - 1) : 3, cid = data.courses[r.data.courseId] ? r.data.courseId : classId('My work'); r.data.planned = true; addTask(cid, `Review ${r.data.title}`.slice(0, 90), days, { minutes: 10, importance: 2 }); await save(); e.target.textContent = 'Review added to your calendar'; })), ...(r.data.quiz?.length ? [el('h3', { textContent: 'Did it stick?' }), ...r.data.quiz.map((q, n) => mcq(q, r.data.mine?.[n] ?? null, v => { (r.data.mine ||= [])[n] = v; record(r.data.courseId, r.data.title, v === q.answer ? 1 : 0); keep(); }))] : []),
  el('details', {}, el('summary', { textContent: 'Read it instead' }), ...r.data.scenes.flatMap(s => [el('h3', { textContent: s.heading }), p(sceneText(s))]))];

// The example on the homepage. It plays in the same player.
const it = (icon, label, note, say) => ({ icon, label, note, say });
const SAMPLE_VIDEO = { title: 'How plants make food', hook: "A giant oak starts as one tiny seed. All that wood? It's mostly made from air.", scenes: [
  { kind: 'big', heading: 'What a plant needs', say: 'The recipe has just three things.', items: [it('sun', 'Sunlight', 'The energy', 'Sunlight. That is the power supply for everything else.'), it('water', 'Water', 'Up from the roots', 'Water, pulled up from the soil by the roots.'), it('air', 'Carbon dioxide', 'In through the leaf', 'And carbon dioxide, which slips in through tiny holes in the leaf.')] },
  { kind: 'like', heading: 'A leaf is a kitchen', say: "Picture a tiny kitchen.", items: [it('cell', 'Chloroplast', 'Tiny green part of a cell', 'The chloroplast is the part of the cell that makes food.'), it('food', 'Solar kitchen', 'Runs on sunlight', "It's like a kitchen with a solar panel on the roof.")] },
  { kind: 'steps', heading: 'Inside the kitchen', say: 'So what happens in there?', items: [it('sun', 'Catch light', 'Chlorophyll absorbs it', 'First, chlorophyll catches the light. It also makes leaves look green.'), it('bolt', 'Split water', 'Oxygen floats off', 'That energy rips water apart, and the oxygen floats away.'), it('food', 'Build sugar', 'Using carbon dioxide', 'Then the plant turns carbon dioxide into sugar. Dinner is served.')] },
  { kind: 'guess', heading: 'Where does the oxygen you breathe come from?', say: 'Quick guess. Where does the oxygen come from?', items: [], choices: ['Carbon dioxide', 'Water', 'Sugar', 'Soil'], answer: 1, why: 'It is left over when the plant splits water apart.' },
  { kind: 'myth', heading: 'The mix-up to avoid', say: 'This one costs people points on tests.', items: [it('air', 'Oxygen from CO₂', 'Sounds right, but no', 'Lots of people say the oxygen comes from carbon dioxide. It does not.'), it('water', 'Oxygen from water', 'Yes', 'It comes from water. Carbon dioxide goes into the sugar.')] },
  { kind: 'cycle', heading: 'You and the tree', say: 'And you are part of this too.', items: [it('leaf', 'Plants make oxygen', '', 'Plants give off oxygen.'), it('people', 'You breathe it', '', 'You breathe it in.'), it('air', 'You breathe out', 'Carbon dioxide', 'You breathe out carbon dioxide, and the plant uses it again.')] },
  { kind: 'big', heading: 'Remember this', say: "Remember one thing.", items: [it('sun', 'Light becomes food', 'Water and CO₂ in, sugar and oxygen out', 'Light becomes food. That is how a seed becomes an oak.')] }] };
