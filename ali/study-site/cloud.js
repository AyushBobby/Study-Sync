// Claude, reached through this site's own server. The key is never in the page.
let cloud = false;
const FAST = { model: 'claude-haiku-5-5', in: .1, out: .5 }, STRONG = { model: 'claude-sonnet-5-6', in: 2, out: 10 }; // prices per million tokens
async function checkCloud() {
  try { cloud = location.protocol !== 'file:' && (await (await fetch('ai-status', { cache: 'no-store' })).text()) === 'ready'; } catch { cloud = false; }
  MAX_CHARS = cloud ? 60000 : 12000; if ($('aiWhich')) $('aiWhich').textContent = cloud ? 'Claude is connected. What you ask, and the parts of your files it needs, are sent to Anthropic to get an answer.' : "Using Chrome's free AI, which is slow and cannot read long books well."; return cloud;
}
// Claude's answer formats have no size limits, so those become instructions.
function cloudSchema(s) {
  const { minItems: a, maxItems: b, minimum: lo, maximum: hi, ...x } = s, tips = [];
  if (a != null || b != null) tips.push(a === b ? `Exactly ${a} items.` : `${a ?? 0} to ${b ?? 'any number of'} items.`);
  if (lo != null || hi != null) { if (s.type === 'integer' && hi != null) x.enum = Array.from({ length: hi - lo + 1 }, (_, n) => lo + n); else tips.push(hi != null ? `From ${lo ?? 0} to ${hi}.` : `At least ${lo}.`); }
  if (tips.length) x.description = tips.join(' ');
  if (x.items) x.items = cloudSchema(x.items); if (x.properties) x.properties = Object.fromEntries(Object.entries(x.properties).map(([k, v]) => [k, cloudSchema(v)])); return x;
}
const napFor = (ms, signal) => new Promise((ok, no) => { const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); no(signal.reason); }, { once: true }); });
async function askCloud(prompt, { schema, onText, system, history = [], strong, effort = 'low', max = 8000, signal, alive = () => {}, bill = () => {} }) {
  const m = strong ? STRONG : FAST, past = history.filter(h => h.content); while (past[0] && past[0].role !== 'user') past.shift();
  const body = { model: m.model, max_tokens: strong ? Math.max(max, 16000) : max, stream: true, system, messages: [...past.map(({ role, content }) => ({ role, content })), { role: 'user', content: prompt }], output_config: { effort: strong ? 'medium' : effort, ...(schema ? { format: { type: 'json_schema', schema: S.obj({ v: cloudSchema(schema) }) } } : {}) }, ...(strong ? { fallbacks: 'default' } : {}) };
  for (let go = 0; ; go++) {
    let r; try { r = await fetch('claude', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Study-Sync': '1', ...(strong ? { 'X-Fallback': '1' } : {}) }, body: JSON.stringify(body), signal }); } catch (e) { if (signal?.aborted) throw e; throw oops('Study Sync lost its connection. Check that it is still running, then try again.'); }
    alive();
    if (!r.ok) {
      const t = await r.text(); if ([429, 500, 502, 503, 529].includes(r.status) && go < 4 && !/spend_limit/.test(t)) { await napFor(Math.min(30, +r.headers.get('X-Retry') || 2 ** go * 2) * 1000, signal); alive(); continue; }
      console.warn('Claude', r.status, t.slice(0, 300));
      throw oops(r.status === 401 || r.status === 403 ? 'The Claude key is missing or not accepted. Check claude-key.txt.' : /credit balance|spend_limit|billing/i.test(t) ? 'The Claude account is out of credit or has reached its spending limit.' : /too long/i.test(t) ? 'That is too long to read at once. Pick a chapter or a smaller part.' : r.status === 429 || r.status >= 500 ? 'Claude is busy right now. Try again in a minute.' : 'Claude could not take that request. Try again, or pick a smaller part.');
    }
    const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = '', all = '', why = '', used = {}, bad = false;
    for (;;) {
      const { done, value } = await rd.read(); if (done) break; alive(); buf += value; const rows = buf.split('\n'); buf = rows.pop();
      for (const l of rows) { if (!l.startsWith('data:')) continue; const e = JSON.parse(l.slice(5)); if (e.type === 'message_start') used = { ...e.message.usage }; else if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') { all += e.delta.text; onText?.(all); } else if (e.type === 'message_delta') { why = e.delta.stop_reason; Object.assign(used, e.usage); } else if (e.type === 'error') bad = true; }
    }
    const cost = ((used.input_tokens || 0) * m.in * (m === FAST && used.input_tokens > 1e5 ? 5 : 1) + (used.output_tokens || 0) * m.out * (m === FAST && used.input_tokens > 1e5 ? 5 : 1)) / 1e6; spend(cost); bill(cost);
    if (why === 'refusal') throw oops('Claude would not answer that one. Try asking it a different way.');
    if (bad || !why || why === 'schema_enforcement_failed') { if (go < 2) { onText?.(''); continue; } throw oops('The answer was cut off. Try again.'); }
    if (why === 'max_tokens' && schema) throw oops('That answer got too long. Pick a smaller part.');
    return schema ? JSON.parse(all).v : all;
  }
}
// What Claude has cost this month on this computer.
const monthKey = () => 'aiCost:' + new Date().toISOString().slice(0, 7), spend = x => { localStorage[monthKey()] = (+localStorage[monthKey()] || 0) + x; drawSpend(); };
const drawSpend = () => { if ($('aiSpend')) $('aiSpend').textContent = cloud ? `Estimated Claude cost this month: $${(+localStorage[monthKey()] || 0).toFixed(2)}` : ''; };

// Reads a whole book once, in sections, and keeps the notes so it never has to be read again.
const SECTION = 120000, bookKey = async t => 'notes:' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
async function readBook(text, limit) {
  const key = dataKey() + ':' + await bookKey(text), had = await store('readonly', s => s.get(key)).catch(() => null); if (had && had.limit >= Math.min(limit, had.total)) return had;
  const ctl = aiStop; let page = 1; const marked = text.includes('\f') ? text.replace(/\f/g, () => `\n[page ${++page}]\n`) : text, all = chunks((page > 1 ? '[page 1]\n' : '') + marked, SECTION), use = all.slice(0, limit), out = [], size = Math.max(250, Math.min(700, Math.round(18000 / use.length))); let next = 0, done = 0;
  const say = () => note(`Reading your book: ${Math.round(done / use.length * 100)}%`); say();
  const worker = async () => { while (next < use.length) { const n = next++; out[n] = await think(`Section ${n + 1} of ${all.length} of a book:\n\n${use[n]}\n\nWrite study notes for this section in at most ${size} words. Keep chapter titles, main ideas, key terms with meanings, formulas, dates and common mistakes.${page > 1 ? ' After each idea, give its page like (p. 12), using the [page] marks.' : ''}`, { ctl, max: 4000 }); done++; say(); } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  const r = { text: out.join('\n\n'), cut: all.length > use.length, total: all.length, limit: use.length }; await store('readwrite', s => s.put(r, key)).catch(() => {}); note('Thinking'); return r;
}

// Finished items of a list inside an answer that is still arriving.
function arrived(text, key) {
  const start = text.indexOf(`"${key}":`); if (start < 0) return []; const out = []; let i = text.indexOf('[', start) + 1, depth = 0, from = 0, str = false; if (!i) return out;
  for (; i < text.length; i++) { const c = text[i]; if (str) { if (c === '\\') i++; else if (c === '"') str = false; continue; } if (c === '"') str = true; else if (c === '{' || c === '[') { if (!depth++) from = i; } else if (c === '}' || c === ']') { if (!depth) break; if (!--depth) out.push(JSON.parse(text.slice(from, i + 1))); } }
  return out;
}
const arrivedText = (t, k) => { const m = t.match(new RegExp(`"${k}"\\s*:\\s*("(?:[^"\\\\]|\\\\.)*")`)); return m ? JSON.parse(m[1]) : ''; };
// The whole lesson comes in one answer and starts playing after its first lines.
async function fastVideo(m, d, n, courseId) {
  const ctl = aiStop, okScene = s => VKIND[s?.kind] && s.items?.length, data = { title: '', hook: '', scenes: [], quiz: [], courseId, known: knownFacts(m.k), mine: [] }; let player = null, seen = 0;
  const take = t => {
    if (ctl.signal.aborted) return; const title = arrivedText(t, 'title'), hook = arrivedText(t, 'hook');
    if (!player && title && hook) { Object.assign(data, { title, hook }); player = videoPlayer(data, n + 2); liveVideo = { data, player }; $('result').replaceChildren(el('h2', { textContent: m.name }), player); if (innerWidth <= 900) $('result').scrollIntoView(); player.play(); note('You can watch now. The rest is on its way.'); }
    if (player) { const s = arrived(t, 'scenes'); while (seen < s.length) { const x = s[seen++]; if (okScene(x)) { data.scenes.push(x); player.more(); } } }
  };
  try {
    const r = await think(`${about(m, d)}Write a short, lively video that teaches this to a student who is new to it.\n"title" is at most 6 words. "hook" is 1 or 2 short spoken sentences with a surprising fact or question, at most 16 words.\nThen give ${n} scenes in teaching order, from the basics to the hard part, each continuing from the one before. Use at least 3 different kinds, and never the same kind twice in a row. "kind" is ${Object.entries(VKIND).map(([k, x]) => `"${k}" for ${x[2]} (${x[0] === x[1] ? x[0] : x[0] + ' to ' + x[1]} items)`).join(', ')}.\nIn each scene, "heading" is at most 5 words and "say" is 1 spoken sentence of at most 8 words that goes straight to the point. For each item, "label" is at most 3 words, "note" is at most 5 words, "icon" is the closest picture, and "say" is what the voice says about it: at most 14 words, with a clear reason or example.\n"guess" is 1 easy question about the first 2 scenes, at most 14 words, with choices of at most 4 words. "quiz" is 3 questions about the whole lesson. In questions, "answer" is the position of the correct choice, counting from 0, and "why" explains it in one short sentence.`,
      { system: HOST, onText: take, max: 12000, schema: S.obj({ title: S.str, hook: S.str, scenes: S.arr(S.obj({ kind: S.pick(Object.keys(VKIND)), heading: S.str, say: S.str, items: S.arr(S.obj({ icon: S.pick(Object.keys(ICONS)), label: S.str, note: S.str, say: S.str }), 2, 5) }), n, n), guess: MCQ, quiz: S.arr(MCQ, 3, 3) }) });
    if (!player || !data.scenes.length) throw oops('The video did not come through. Try again.');
    data.quiz = r.quiz.filter(goodQ); const q = r.guess, at = Math.max(2, player.at()); if (goodQ(q) && at <= data.scenes.length) { data.scenes.splice(at, 0, { kind: 'guess', heading: q.question, say: q.question, items: [], choices: q.choices, answer: q.answer, why: q.why }); player.more(); }
  } finally { player?.finish(); }
  return { name: m.name, data, after: basis(m, d) };
}
checkCloud().then(drawSpend);
