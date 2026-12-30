// Adding work without any account: type it, drop files in, or open a calendar file (.ics) from Canvas.
const isLocal = id => String(id).startsWith('local');
const newId = () => 'local' + crypto.randomUUID();
function classId(name) {
  name = name.trim() || 'My work';
  const c = Object.values(data.courses).find(c => c.name.toLowerCase() === name.toLowerCase()); if (c) return c.id;
  const id = newId(); data.courses[id] = { id, name, on: true }; return id;
}
function dropSample() { for (const k of ['b', 'h']) delete data.courses[k]; for (const k of ['s1', 's2', 's3']) delete data.items[k]; if (data.saved) data.saved = data.saved.filter(r => !r.sample); for (const [k, s] of Object.entries(data.skills || {})) if (['b', 'h'].includes(s.courseId)) delete data.skills[k]; }

// Looks for "Due Jan 8", "due: 1/8" or "Due January 8, 2027" inside a file.
function findDue(text, now = new Date()) {
  const m = text.match(/\bdue(?:\s+date)?(?:\s+(?:on|by))?\s*:?\s*(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?,?\s*)?(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})|(\d{1,2})\/(\d{1,2}))(?:st|nd|rd|th)?(?:(?:,\s*|\/|\s+)(20\d{2}|\d{2}(?!\d|:)))?/i);
  if (!m) return null;
  const mon = m[1] ? 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[1].toLowerCase()) / 3 : m[3] - 1, day = +(m[2] || m[4]);
  if (mon > 11 || day < 1 || day > 31) return null;
  let y = m[5] ? +m[5] + (m[5].length === 2 ? 2000 : 0) : now.getFullYear(), d = new Date(y, mon, day, 23, 59);
  if (!m[5] && now - d > 183 * DAY) d = new Date(y + 1, mon, day, 23, 59);
  return +d;
}
function readCalendar(text) {
  const un = s => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
  return text.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1).map(e => {
    const get = k => (e.match(new RegExp(`^${k}(?:;[^:\\r\\n]*)?:(.*)$`, 'm')) || [])[1]?.trim() || '';
    const t = get('DTSTART').match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?/), name = un(get('SUMMARY')), c = name.match(/^(.*?)\s*\[([^\]]+)\]$/);
    if (!t || !name) return null;
    const p = [+t[1], t[2] - 1, +t[3], t[4] ? +t[4] : 23, t[4] ? +t[5] : 59];
    return { uid: get('UID') || name, title: c ? c[1] : name, course: c ? c[2] : 'My calendar', dueAt: t[6] ? Date.UTC(...p) : +new Date(...p), text: un(get('DESCRIPTION')), url: get('URL') };
  }).filter(Boolean);
}

// Add work on one screen: drop, paste or type it, and the name, class, type and date fill themselves in.
let waiting = [], editing = null, reading = null, addRun = 0, shots = [], stream = null, then = '', fixed = new Set();
const CHOICES = [['work', 'Assignment'], ['test', 'Test'], ['quiz', 'Quiz'], ['essay', 'Essay'], ['project', 'Project'], ['book', 'Book or chapter'], ['notes', 'Slides or notes']];
const THEN = { work: ['homework', 'learn'], test: ['learn', 'cards'], quiz: ['learn', 'cards'], essay: ['essay', 'learn'], project: ['learn'], book: ['learn', 'cards'], notes: ['learn', 'cards'] };
const THEN_NAME = { homework: 'Help me do it', learn: 'Learn it', cards: 'Make flashcards', essay: 'Write a draft' };
const stuffKind = k => k === 'book' || k === 'notes', PICS = 'Picture', myClasses = () => Object.values(data.courses).filter(c => !['b', 'h'].includes(c.id));
const isoDay = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
$('fKind').append(...CHOICES.map(([k, t]) => el('option', { value: k, textContent: t })));
// A row of choices where one can be on.
function picks(box, list, now, set) { box.replaceChildren(...list.map(([v, t]) => { const b = el('button', { type: 'button', textContent: t, onclick: () => { const v2 = b.getAttribute('aria-pressed') === 'true' ? '' : v; for (const x of box.children) x.setAttribute('aria-pressed', x === b && v2 !== ''); set(v2); } }); b.setAttribute('aria-pressed', v === now); return b; })); }
function camOff() { stream?.getTracks().forEach(t => t.stop()); stream = null; $('cam').srcObject = null; $('camBox').hidden = true; }
const quickText = () => $('fQuick').value.trim(), isLong = t => t.length > 140 || t.includes('\n');
const hasText = () => waiting.some(f => f.text) || !!$('fText').value.trim() || isLong(quickText());
function drawClassPick(fresh) {
  const names = myClasses().map(c => c.name), now = $('fClass').value.trim(), known = names.find(n => n.toLowerCase() === now.toLowerCase());
  $('fClassPick').replaceChildren(...(now ? [] : [el('option', { value: '', textContent: 'Which class?' })]), ...names.map(n => el('option', { value: n, textContent: n })), ...(now && !known ? [el('option', { value: now, textContent: `${now} (new)` })] : []), el('option', { value: '+', textContent: 'Another class...' }));
  $('fClassPick').value = known || now; if (!fresh) $('fClass').hidden = true;
}
function addDetails() {
  const k = $('fKind').value || 'work'; $('dueLabel').textContent = stuffKind(k) ? 'Finish by' : k === 'test' || k === 'quiz' ? 'On' : 'Due'; $('facts').classList.toggle('noDate', !$('fDue').value);
  const can = !editing && (hasText() || !!reading); $('thenBox').hidden = !can; if (!can || !THEN[k].includes(then)) then = '';
  picks($('thenPick'), THEN[k].map(t => [t, THEN_NAME[t]]), then, v => { then = v; partRow(); }); partRow();
}
const partRow = () => { $('partRow').hidden = !(['learn', 'cards'].includes(then) && stuffKind($('fKind').value)); };
// Fills in everything the student has not changed by hand.
function guessAll() {
  if (editing) return; const q = quickText(), long = isLong(q), read = waiting.filter(f => f.text), any = !!q || waiting.length > 0;
  $('add3').hidden = !any && !reading; if (!any) return;
  const when = q && !long ? quickDate(q) : { at: null, rest: '' }, body = [long ? q : '', ...read.map(f => f.text)].filter(Boolean).join('\n'), first = waiting[0], put = (id, v) => { if (!fixed.has(id)) $(id).value = v; };
  const typed = when.rest.replace(/^./, c => c.toUpperCase()); put('fTitle', typed || (long ? guessTitle(q) : guessTitle(first?.text || '', first?.name || '')));
  const name = [q && !long ? q : '', $('fTitle').value, first?.name.replace(/[_-]+/g, ' ') || ''].join(' ');
  put('fKind', guessKind(name, body, waiting)); const at = when.at || (stuffKind($('fKind').value) ? null : findDue(body)); put('fDue', at ? isoDay(at) : '');
  if (!fixed.has('fClass')) { $('fClass').value = ((page === 'classes' && data.courses[atClass]) || guessClass(name, body, myClasses()) || (myClasses().length === 1 && myClasses()[0]) || { name: '' }).name; drawClassPick(); }
  $('guessNote').textContent = fixed.size ? '' : 'Filled in for you. Tap anything to change it.'; addDetails();
}
let guessWait; $('fQuick').oninput = () => { clearTimeout(guessWait); guessWait = setTimeout(guessAll, 150); };
$('fQuick').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !isLong(quickText()) && !e.isComposing) { e.preventDefault(); $('addForm').requestSubmit(); } };
$('fQuick').onpaste = e => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); takeFiles(f); } };
for (const id of ['fTitle', 'fDue']) $(id).oninput = () => { fixed.add(id); addDetails(); };
$('fKind').onchange = () => { fixed.add('fKind'); addDetails(); };
$('fClassPick').onchange = () => { const v = $('fClassPick').value; fixed.add('fClass'); $('fClass').hidden = v !== '+'; $('fClass').value = v === '+' ? '' : v; if (v === '+') $('fClass').focus(); };
$('fClass').oninput = () => fixed.add('fClass');
function openAdd(i) {
  addRun++; waiting = []; reading = null; then = ''; shots = []; fixed = new Set(); camOff(); clearTimeout(guessWait); $('addForm').reset(); $('addFiles').replaceChildren(); $('addMsg').textContent = $('guessNote').textContent = ''; $('foundBox').hidden = $('camDone').hidden = true; $('camSnap').textContent = 'Take picture'; $('moreBox').open = false;
  editing = i?.title ? i : null; $('fKind').value = 'work'; $('quick').hidden = !!editing; $('add3').hidden = !editing; $('addTitle').textContent = editing ? 'Edit' : page === 'classes' && data.courses[atClass] ? `Add to ${data.courses[atClass].name}` : 'Add';
  if (editing) { $('fKind').value = kindOf(i); $('fMinutes').value = i.minutes || ''; $('fWeight').value = i.weight || ''; $('fImportance').value = i.importance || 0; $('fDifficulty').value = i.difficulty || 0; $('fTitle').value = i.title; $('fClass').value = data.courses[i.courseId].name; $('fText').value = i.text; if (i.dueAt) $('fDue').value = isoDay(i.dueAt); $('moreBox').open = true; }
  drawClassPick(); addDetails(); if (!$('add').open) $('add').showModal(); (editing ? $('fTitle') : $('fQuick')).focus();
}
function fileChip(file, name, note) {
  const li = el('li', {}, el('span', { textContent: name + (note ? `: ${note}` : '') })), x = btn('×', () => { waiting = waiting.filter(f => f !== file); li.remove(); if (file.fromPhoto) $('foundBox').hidden = true; if (!waiting.length && !quickText()) { fixed.clear(); $('fText').value = ''; } guessAll(); }); x.type = 'button'; x.setAttribute('aria-label', `Remove ${name}`); li.append(x); $('addFiles').append(li);
}
function takeFiles(list) {
  if (!$('add').open) openAdd(); camOff(); const run = addRun, live = () => run === addRun && $('add').open, tell = t => { if (live()) $('addMsg').textContent = t; };
  const photos = list.filter(f => f instanceof HTMLCanvasElement || isPhoto(f)), files = list.filter(f => !photos.includes(f)), before = reading;
  const job = (async () => {
    await before; const jobs = [...files.map(f => ({ f, name: f.name })), ...(photos.length ? [{ photos, name: photos[0].name || PICS }] : [])];
    for (const j of jobs) {
      if (!live()) return; tell(`Reading ${j.name}`);
      if (j.f && /\.ics$/i.test(j.f.name)) { await addCalendar(await j.f.text()); return; }
      const r = j.photos ? await readPhotos(j.photos, tell) : await readFile(j.f, tell); if (!live()) return;
      const file = { id: newId(), name: j.name, ...r }; if (isPdf(j.f)) file.raw = j.f; waiting.push(file);
      fileChip(file, j.name, r.status === 'read' ? '' : NOTE[r.status] || 'saved, but its text could not be read.');
      if (r.fromPhoto) { $('foundBox').hidden = false; $('fFound').value = r.text; $('fFound').oninput = () => { file.text = $('fFound').value; guessAll(); }; }
      guessAll();
    }
    tell('');
  })().catch(e => { console.warn(e); tell('That could not be read. You can still save it.'); }).finally(() => { if (reading === job) { reading = null; if (live()) guessAll(); } });
  reading = job; $('add3').hidden = false; addDetails(); return job;
}
async function addCalendar(text) {
  const found = readCalendar(text);
  if (!found.length) { $('addMsg').textContent = 'No assignments were found in that calendar file.'; return; }
  dropSample();
  for (const e of found) {
    const id = 'local-ics-' + e.uid, was = data.items[id];
    data.items[id] = { added: [], done: false, files: [], dueWas: null, ...was, id, courseId: classId(e.course), title: e.title, text: e.text, url: e.url, dueAt: e.dueAt, ...(was && was.dueAt !== e.dueAt ? { dueWas: was.dueAt } : {}) };
  }
  await save(); $('add').close(); say(`Added ${found.length} from your calendar`); draw();
}
// The camera: a phone opens its own camera app, a computer shows the webcam here.
$('wayPhoto').onclick = async () => {
  if (matchMedia('(pointer:coarse)').matches || !navigator.mediaDevices?.getUserMedia) return $('fPhoto').click();
  const run = addRun; $('addMsg').textContent = 'Starting the camera';
  try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); if (run !== addRun || !$('add').open) return s.getTracks().forEach(t => t.stop()); camOff(); stream = s; $('cam').srcObject = s; $('camBox').hidden = false; $('addMsg').textContent = 'Fill the picture with the page and hold still.'; }
  catch { $('addMsg').textContent = 'The camera did not open. Allow it in Chrome, or click Upload and pick a picture.'; }
};
$('camSnap').onclick = () => {
  const v = $('cam'); if (!v.videoWidth) return; const c = el('canvas', { width: v.videoWidth, height: v.videoHeight }); c.getContext('2d').drawImage(v, 0, 0); shots.push(c);
  $('camDone').hidden = false; $('camDone').textContent = `Use ${shots.length} picture${shots.length > 1 ? 's' : ''}`; $('camSnap').textContent = 'Take another'; $('addMsg').textContent = 'Got it. Take the next page, or use what you have.';
};
$('camDone').onclick = () => { const s = shots; $('camSnap').textContent = 'Take picture'; takeFiles(s); };
$('wayFile').onclick = () => $('fFiles').click();
$('addForm').onsubmit = async e => {
  e.preventDefault(); if ($('addSave').disabled) return; clearTimeout(guessWait); guessAll();
  const run = addRun; if (reading) { $('addSave').disabled = true; try { await reading; } finally { $('addSave').disabled = false; } if (run !== addRun || !$('add').open) return; }
  const title = $('fTitle').value.trim(); if (!title) { const none = $('add3').hidden; $('addMsg').textContent = none ? 'Drop a file or type what it is first.' : 'Give it a name first.'; return $(none ? 'fQuick' : 'fTitle').focus(); }
  const long = !editing && isLong(quickText()) ? quickText() : ''; if (long && stuffKind($('fKind').value)) waiting.push({ id: newId(), name: 'Pasted text', status: 'read', text: long }); else if (long && !$('fText').value.trim()) $('fText').value = long;
  if (!editing) dropSample();
  for (const f of waiting) if (f.raw) { await keepFile(f, f.raw); delete f.raw; }
  const id = editing?.id || newId(), d = $('fDue').value, next = then, part = $('fPart').value.trim(), cid = classId($('fClass').value); data.courses[cid].on = true;
  data.items[id] = { url: '', files: [], done: false, dueWas: null, ...editing, id, courseId: cid, kind: $('fKind').value, minutes: +$('fMinutes').value || 0, weight: +$('fWeight').value || 0, importance: +$('fImportance').value, difficulty: +$('fDifficulty').value, title, text: $('fText').value.trim(), dueAt: d ? +new Date(d + 'T23:59') : null, added: [...(editing?.added || []), ...waiting] };
  if (page !== 'calendar' || !data.items[picked]) backTo = page === 'reader' ? 'home' : page; picked = id; if (d) pickDay(d + 'T12:00');
  await save(); $('add').close(); say('Saved'); const only = !editing && !next && isStuff(data.items[id]) && data.items[id].added.length === 1; if (only) { picked = null; if (page === 'reader') page = 'home'; openFile(data.items[id].added[0], data.items[id]); } else { if (page !== 'todo') page = 'calendar'; draw(); } if (next) runThen(id, next, part);
};
function runThen(id, t, part) {
  openStudy(t, 'item:' + id); if (t !== 'homework') $('focus').value = part; if (t !== 'essay' && t !== 'learn') return make();
}
$('add').onclose = () => { camOff(); addRun++; };
$('addBtn').onclick = () => openAdd();
$('addCancel').onclick = () => $('add').close();
for (const k of ['fFiles', 'fPhoto']) $(k).onchange = () => { const f = [...$(k).files]; $(k).value = ''; if (f.length) takeFiles(f); };
addEventListener('dragover', e => { e.preventDefault(); $('add').classList.add('dropping'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) $('add').classList.remove('dropping'); });
addEventListener('drop', e => { e.preventDefault(); $('add').classList.remove('dropping'); const d = document.querySelector('dialog[open]'); if (me && (!d || d === $('add')) && e.dataTransfer.files.length) takeFiles([...e.dataTransfer.files]); });

// First visit: tap your classes.
const SUBJECTS = ['English', 'Algebra', 'Geometry', 'Calculus', 'Statistics', 'Biology', 'Chemistry', 'Physics', 'World History', 'US History', 'Government', 'Economics', 'Psychology', 'Spanish', 'French', 'Computer Science', 'Art', 'Music'];
const SUBJECT_WORD = /\b(english|literature|writing|composition|algebra|geometry|calculus|precalc\w*|trigonometry|statistics|stats|math\w*|biology|chemistry|physics|science|anatomy|geology|astronomy|history|government|civics|economics|psychology|sociology|philosophy|geography|spanish|french|german|latin|chinese|mandarin|japanese|computer|programming|engineering|art|music|band|choir|orchestra|drama|theat(?:er|re)|health|nursing|accounting|business|marketing|finance|pe|physical education)\b/i;
function readSchedule(text) {
  return [...new Set(text.split(/[\n\t|]+/).filter(l => SUBJECT_WORD.test(l)).map(l => l.replace(/\b\d{1,2}:\d{2}\s*(?:[ap]\.?m\.?)?/gi, ' ').replace(/\b(?:room|rm|period|per|block)\.?\s*[\w-]+/gi, ' ').replace(/\b(?:mr|mrs|ms|dr|prof)\.?\s+[\p{L}'-]+/giu, ' ').replace(/\s[A-Z]-?\d{1,4}\s*$/, '').replace(/^[^\p{L}]+|[^\p{L}\d)]+$/gu, '').replace(/\s+/g, ' ').trim()).filter(s => s.length > 1 && s.length < 50))].slice(0, 12);
}
function subjectChip(name, on) {
  const old = [...$('subjects').children].find(b => b.textContent.toLowerCase() === name.toLowerCase()); if (old) { if (on) old.setAttribute('aria-pressed', true); return; }
  const b = el('button', { type: 'button', textContent: name, onclick: () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); wCount(); } }); b.setAttribute('aria-pressed', !!on); $('subjects').append(b);
}
const wPicked = () => [...$('subjects').querySelectorAll('[aria-pressed=true]')].map(b => b.textContent);
const wCount = () => { const n = wPicked().length; $('wDone').textContent = n ? `Done, add ${n} class${n > 1 ? 'es' : ''}` : 'Done'; };
function openWelcome() {
  $('subjects').replaceChildren(); $('wOther').value = ''; $('wMsg').textContent = ''; SUBJECTS.forEach(s => subjectChip(s)); wCount(); $('welcome').showModal();
}
$('wAdd').onclick = () => { const names = $('wOther').value.split(',').map(s => s.trim()).filter(Boolean); if (!names.length) return $('wOther').focus(); names.forEach(n => subjectChip(n.slice(0, 60), true)); $('wOther').value = ''; wCount(); $('wOther').focus(); };
$('wOther').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('wAdd').click(); } };
$('wPhoto').onclick = () => $('wFile').click();
$('wFile').onchange = async () => {
  const f = $('wFile').files[0]; $('wFile').value = ''; if (!f) return; $('wMsg').textContent = 'Reading your schedule';
  const r = await readFile(f, t => { $('wMsg').textContent = t; }), found = r.text ? readSchedule(r.text) : []; found.forEach(n => subjectChip(n, true)); wCount();
  $('wMsg').textContent = found.length ? `Found ${found.length}. Tap any that are wrong to turn them off.` : 'No classes were found in that. Tap or type them instead.';
};
$('welcomeForm').onsubmit = async e => { e.preventDefault(); if ($('wOther').value.trim()) $('wAdd').click(); const names = wPicked(); if (!names.length) { $('wMsg').textContent = 'Tap at least one class, or choose Skip.'; return; } dropSample(); for (const n of names) data.courses[classId(n)].on = true; await save(); page = 'home'; draw(); $('welcome').close(); };
$('wSkip').onclick = () => $('welcome').close();
$('welcome').onclose = () => { if (me && !me.toured) tourStep(0); };
