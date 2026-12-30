// Claude answers when it is connected (cloud.js). Otherwise this uses the free AI built into Chrome, which runs on this computer.
const AI_RULES = 'You are a patient study tutor. Teach the ideas in short, plain sentences. Use only plain text, no markdown. If the material does not say something, say so.';
const LANG = { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] };
let MAX_CHARS = 12000; const panels = new Map();
const CHECK_AI = 'AI can be wrong. Check it against your class materials.';
let aiStop = null;
const aiState = async () => { try { return 'LanguageModel' in self ? await LanguageModel.availability(LANG) : 'unavailable'; } catch { return 'unavailable'; } };
const S = { str: { type: 'string' }, int: (minimum, maximum) => ({ type: 'integer', minimum, maximum }), num: { type: 'number', minimum: 0 }, pick: list => ({ type: 'string', enum: list }),
  arr: (items, minItems, maxItems) => ({ type: 'array', items, minItems, maxItems }), obj: p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false }) };

// The first use needs a big download, which Chrome only allows straight after a click.
async function aiReady(note) {
  if (cloud || await checkCloud()) return true;
  return aiState().then(state => {
    if (state === 'available') return true;
    if (state === 'unavailable') { note.textContent = 'The free AI needs an up-to-date Chrome on a computer with enough memory, and this browser does not have it.'; return false; }
    return new Promise(done => {
      const d = $('aiGet'), msg = $('aiGetMsg'), ctl = new AbortController(); let ok = false;
      msg.textContent = ''; $('aiGetGo').disabled = false;
      $('aiGetGo').onclick = async () => {
        $('aiGetGo').disabled = true; msg.textContent = 'Starting the download';
        try {
          const s = await LanguageModel.create({ ...LANG, signal: ctl.signal, monitor: m => m.addEventListener('downloadprogress', e => { msg.textContent = e.loaded < 1 ? `Downloading: ${Math.round(e.loaded * 100)}%` : 'Almost ready'; }) });
          s.destroy(); ok = true; d.close();
        } catch (e) { if (!ctl.signal.aborted) { msg.textContent = 'The download did not finish. Check your internet and free disk space, then try again.'; $('aiGetGo').disabled = false; console.warn(e); } }
      };
      $('aiGetClose').onclick = () => d.close();
      d.onclose = () => { if (!ok) ctl.abort(); done(ok); };
      d.showModal();
    });
  });
}
// AI jobs take turns. A long job, such as a video, lets waiting questions go first between its steps.
const aiQueue = []; let aiParked = null, AI_LIMIT = 150000;
async function aiTurn(ctl) {
  while (ctl && !aiParked && aiQueue.length && !ctl.signal.aborted) {
    aiParked = ctl; const next = aiQueue.shift(); await new Promise(done => next.go(done)); aiParked = null;
    ctl.signal.throwIfAborted(); aiStop = ctl; $('aiStop').hidden = false;
  }
  ctl?.signal.throwIfAborted();
}
async function think(prompt, { schema, onText, system = AI_RULES, history = [], strong, max, ctl = null } = {}) {
  if (ctl) ctl.signal.throwIfAborted(); else { ctl = aiStop; await aiTurn(ctl); }
  // Its own stop switch, so an answer that never comes cannot block everything else.
  const inner = new AbortController(), signal = inner.signal; let timer, halt; const stop = new Promise((_, no) => { halt = e => { no(e); inner.abort(); }; }), quit = () => halt(ctl.signal.reason), wait = () => { clearTimeout(timer); timer = setTimeout(() => halt(oops('That took too long, so I stopped it. Try again, or pick a smaller part.')), AI_LIMIT); };
  ctl?.signal.addEventListener('abort', quit); wait();
  const work = async () => {
    if (cloud) return askCloud(prompt, { schema, onText: onText && (t => { if (!signal.aborted) onText(t); }), system, history, strong, max, signal, alive: wait });
    const s = await LanguageModel.create({ ...LANG, signal, initialPrompts: [{ role: 'system', content: system }, ...history] });
    try {
      if (onText) { let all = ''; for await (const part of s.promptStreaming(prompt, { signal })) { if (signal.aborted) break; wait(); all += part; onText(all); } return all; }
      const r = await s.prompt(prompt, { signal, ...(schema ? { responseConstraint: schema } : {}) });
      return schema ? JSON.parse(r) : r;
    } finally { s.destroy?.(); }
  };
  try { const w = work(); w.catch(() => {}); return await Promise.race([w, stop]); } finally { clearTimeout(timer); ctl?.signal.removeEventListener('abort', quit); }
}
// Returns true when the job finished. "replace" ends whatever is running instead of waiting for a turn.
async function withAI(note, job, after = CHECK_AI, replace = false) {
  if (outOfUses(note)) return false;
  let done = null; const old = aiQueue.findIndex(q => q.note === note); if (old >= 0) aiQueue.splice(old, 1)[0].go('drop');
  if (aiStop && !replace && aiStop.note !== note) {
    note.textContent = "You're next. The AI is finishing something else, and this will start by itself."; done = await new Promise(go => aiQueue.push({ note, go })); if (done === 'drop') return false;
  } else if (aiStop) { aiStop.abort(); aiParked?.abort(); }
  const ctl = aiStop = new AbortController(); ctl.note = note; const mine = () => aiStop === ctl;
  try {
    if (!(await aiReady(note)) || !mine()) return false;
    $('aiStop').hidden = false; note.textContent = 'Thinking'; await job(); countUse(); if (mine()) note.textContent = after; return true;
  } catch (e) { if (mine()) note.textContent = ctl.signal.aborted ? 'Stopped.' : e.friendly || 'The AI could not finish that. Try again, or pick a smaller part.'; if (!e.friendly && !ctl.signal.aborted) console.warn(e); return false; }
  finally { if (mine()) { aiStop = null; $('aiStop').hidden = true; if (!done) aiQueue.shift()?.go(null); } done?.(); }
}
const oops = text => Object.assign(new Error(text), { friendly: text });
const filesText = i => [...i.files, ...i.added].filter(f => f.text).map(f => `File "${f.name}":\n${f.text}`).join('\n\n');
const material = i => [`Assignment: ${i.title}`, i.text && 'Instructions: ' + i.text, filesText(i)].filter(Boolean).join('\n\n');

// Splits long text at line ends.
function chunks(text, size) {
  const out = []; let at = 0;
  while (at < text.length) { let end = Math.min(at + size, text.length); if (end < text.length) { const nl = text.lastIndexOf('\n', end); if (nl > at + size / 2) end = nl + 1; } out.push(text.slice(at, end)); at = end; }
  return out;
}
const words = s => new Set((s.toLowerCase().match(/[\p{L}\d]{4,}/gu) || []).map(w => w.replace(/(ies|es|s)$/, '')));
// The parts of a long text that best match a question.
function bestParts(text, question, max = cloud ? 24000 : 6000) {
  if (text.length <= max) return { text, hit: true };
  const want = words(question), parts = chunks(text, 900).map((t, n) => { const has = words(t); return { t, n, score: [...want].filter(w => has.has(w)).length }; });
  const top = parts.filter(p => p.score).sort((a, b) => b.score - a.score || a.n - b.n).slice(0, Math.floor(max / 900)).sort((a, b) => a.n - b.n);
  return { text: (top.length ? top : parts.slice(0, Math.floor(max / 900))).map(p => p.t).join('\n'), hit: top.length > 0 };
}

function aiPanel(i) {
  if (panels.get(i.id)?.kind === kindOf(i)) return panels.get(i.id);
  const out = el('div', { className: 'text aiOut' }), note = el('p', { className: 'soft' }), box = el('section', { className: 'ai' }); box.kind = kindOf(i);
  out.setAttribute('aria-live', 'polite'); note.setAttribute('aria-live', 'polite');
  const ask = el('input', { type: 'text', placeholder: 'Ask about this assignment', autocomplete: 'off' }); ask.setAttribute('aria-label', 'Ask about this assignment');
  const btn = (t, f) => el('button', { type: 'button', textContent: t, onclick: f });
  const write = (text, part) => withAI(note, async () => { out.textContent = ''; const all = material(data.items[i.id] || i); await think(`${part ? choosePart(all, part) : bestParts(all, text, MAX_CHARS).text}\n\n${text}`, { onText: t => { out.textContent = t; } }); });
  box.explain = part => write(stuffKind(i.kind) ? `Explain the main ideas${part ? ' of ' + part : ''} step by step, in simple words, with an example for each.` : 'Explain what this assignment is asking and the main ideas needed for it.', part);
  const send = () => { const q = ask.value.trim(); if (!q) { note.textContent = 'Type a question first.'; return ask.focus(); } write(`Student's question: ${q}`); };
  ask.onkeydown = e => { if (e.key === 'Enter') send(); };
  const best = BEST[kindOf(i)], tool = id => btn(TOOLS[id].name, () => openStudy(id, 'item:' + i.id));
  box.append(el('h2', { textContent: 'Get help' }), el('div', { className: 'askRow' }, ask, btn('Ask', send)), el('div', { className: 'helpBig' }, Object.assign(btn("I don't get this", () => openStuck({ courseId: i.courseId, item: data.items[i.id] || i })), { className: 'main' }), ...best.map(tool)),
    el('details', {}, el('summary', { textContent: 'More ways to study' }), el('div', { className: 'actions' }, btn('Explain this', () => box.explain()), ...Object.keys(TOOLS).filter(id => !best.includes(id)).map(tool))), note, out);
  panels.set(i.id, box); return box;
}
$('aiStop').onclick = () => aiStop?.abort();
