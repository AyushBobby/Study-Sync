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

// Add work in three steps: what it is, how to add it, then the details.
let waiting = [], editing = null, addKind = '', reading = null, addRun = 0, shots = [], stream = null;
const CHOICES = [['work', 'Assignment', 'Homework or a worksheet'], ['test', 'Test', 'Or an exam'], ['quiz', 'Quiz', 'A short test'], ['essay', 'Essay', 'Or a paper'], ['project', 'Project', 'Something bigger'], ['book', 'Book or chapter', 'Get it summarized or explained'], ['notes', 'Slides or notes', 'Get them summarized or explained']];
const THEN = { work: ['homework', 'explain'], test: ['cards', 'summary', 'explain'], quiz: ['cards', 'summary', 'explain'], essay: ['essay', 'explain'], project: ['explain'], book: ['summary', 'explain', 'cards'], notes: ['summary', 'explain', 'cards'] };
const THEN_NAME = { homework: 'Help me do it', explain: 'Explain it', cards: 'Make flashcards', summary: 'Summarize it', essay: 'Write a draft' };
const stuffKind = k => k === 'book' || k === 'notes', PICS = 'Picture';
const isoDay = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
$('fKind').append(el('option', { value: '', textContent: 'Choose for me' }), ...CHOICES.map(([k, t]) => el('option', { value: k, textContent: t })));
$('kindGrid').append(...CHOICES.map(([k, t, s]) => el('button', { type: 'button', onclick: () => { addKind = k; $('fKind').value = k; addStep(2); } }, el('strong', { textContent: t }), el('span', { className: 'soft', textContent: s }))));
// A row of choices where one can be on.
function picks(box, list, now, set) { box.replaceChildren(...list.map(([v, t]) => { const b = el('button', { type: 'button', textContent: t, onclick: () => { const v2 = b.getAttribute('aria-pressed') === 'true' ? '' : v; for (const x of box.children) x.setAttribute('aria-pressed', x === b && v2 !== ''); set(v2); } }); b.setAttribute('aria-pressed', v === now); return b; })); }
let then = '';
function camOff() { stream?.getTracks().forEach(t => t.stop()); stream = null; $('cam').srcObject = null; $('camBox').hidden = true; }
function addStep(n) {
  camOff(); for (const k of [1, 2, 3]) $('add' + k).hidden = k !== n;
  $('addSave').hidden = n !== 3; $('addBack').hidden = n === 1 || !!editing; $('addBack').onclick = () => addStep(n === 3 && !addKind ? 1 : n - 1);
  const name = CHOICES.find(c => c[0] === addKind)?.[1].toLowerCase();
  $('addTitle').textContent = editing ? 'Edit work' : n === 1 ? 'What are you adding?' : n === 2 ? `Add your ${name}` : stuffKind(addKind) ? 'Where does it go?' : 'When is it due?';
  if (n === 2) { shots = []; $('pasteBox').hidden = true; $('camDone').hidden = true; $('addMsg').textContent = ''; }
  if (n === 3) addDetails();
}
const hasText = () => waiting.some(f => f.text) || !!$('fText').value.trim();
function addDetails() {
  const k = $('fKind').value || 'work', names = Object.values(data.courses).filter(c => c.on && !['b', 'h'].includes(c.id)).map(c => [c.name, c.name]);
  $('dueLabel').textContent = stuffKind(k) ? 'Finish reading by (optional)' : k === 'test' || k === 'quiz' ? 'Date' : 'Due date'; $('classPick').hidden = !names.length;
  picks($('classPick'), names, $('fClass').value, v => { $('fClass').value = v; });
  const can = !editing && (hasText() || !!reading); $('thenBox').hidden = !can; if (!can) then = '';
  picks($('thenPick'), THEN[k].map(t => [t, THEN_NAME[t]]), then, v => { then = v; partRow(); }); if (!THEN[k].includes(then)) then = ''; partRow();
}
const partRow = () => { $('partRow').hidden = !(['summary', 'explain', 'cards'].includes(then) && stuffKind($('fKind').value)); };
$('fKind').onchange = () => { if (!editing) addKind = $('fKind').value; addDetails(); };
$('fClass').oninput = () => { for (const b of $('classPick').children) b.setAttribute('aria-pressed', b.textContent === $('fClass').value); };
function openAdd(i, kind = '') {
  addRun++; waiting = []; reading = null; then = ''; addKind = kind; $('addForm').reset(); $('addFiles').replaceChildren(); $('addMsg').textContent = ''; $('foundBox').hidden = true; $('moreBox').open = false;
  $('classNames').replaceChildren(...Object.values(data.courses).filter(c => !['b', 'h'].includes(c.id)).map(c => el('option', { value: c.name })));
  editing = i?.title ? i : null; $('fKind').value = kind;
  if (editing) { $('fKind').value = i.kind || ''; $('fMinutes').value = i.minutes || ''; $('fWeight').value = i.weight || ''; $('fImportance').value = i.importance || 0; $('fDifficulty').value = i.difficulty || 0; $('fTitle').value = i.title; $('fClass').value = data.courses[i.courseId].name; $('fText').value = i.text; if (i.dueAt) $('fDue').value = isoDay(i.dueAt); $('moreBox').open = true; }
  addStep(editing ? 3 : kind ? 2 : 1); if (!$('add').open) $('add').showModal();
}
// Fills in what it can from the text, without replacing anything already typed.
function useText(text, name) {
  if (!$('fTitle').value) { const first = text?.split('\n').map(s => s.trim()).find(s => /\p{L}{3}/u.test(s)) || ''; $('fTitle').value = name || first.slice(0, 70); }
  const due = !$('fDue').value && text && !stuffKind(addKind) && findDue(text); if (due) $('fDue').value = isoDay(due);
}
function takeFiles(list) {
  if (!$('add').open) openAdd(); const run = addRun, live = () => run === addRun && $('add').open, tell = t => { if (live()) $('addMsg').textContent = t; };
  const photos = list.filter(f => f instanceof HTMLCanvasElement || isPhoto(f)), files = list.filter(f => !photos.includes(f)), before = reading;
  const job = (async () => {
    await before; const jobs = [...files.map(f => ({ f, name: f.name })), ...(photos.length ? [{ photos, name: photos[0].name || PICS }] : [])];
    for (const j of jobs) {
      if (!live()) return; tell(`Reading ${j.name}`);
      if (j.f && /\.ics$/i.test(j.f.name)) { await addCalendar(await j.f.text()); return; }
      const r = j.photos ? await readPhotos(j.photos, tell) : await readFile(j.f, tell); if (!live()) return;
      const file = { id: newId(), name: j.name, ...r }; waiting.push(file);
      $('addFiles').append(el('li', { textContent: j.name + (r.status === 'read' ? '' : `: ${NOTE[r.status] || 'saved, but its text could not be read.'}`) }));
      if (r.fromPhoto) { $('foundBox').hidden = false; $('fFound').value = r.text; $('fFound').oninput = () => { file.text = $('fFound').value; }; }
      useText(r.text, j.photos && !/^(?!img|image|photo|pxl|dsc|screenshot|\d).+\./i.test(j.name) ? '' : j.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
    if (live()) tell($('fDue').value && !editing ? 'Check the date, then save.' : '');
  })().catch(e => { console.warn(e); tell('That could not be read. You can still save it.'); }).finally(() => { if (reading === job) { reading = null; if (live() && !$('add3').hidden) addDetails(); } });
  reading = job; addStep(3); return job;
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
  $('pasteBox').hidden = true; if (matchMedia('(pointer:coarse)').matches || !navigator.mediaDevices?.getUserMedia) return $('fPhoto').click();
  const run = addRun; $('addMsg').textContent = 'Starting the camera';
  try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); if (run !== addRun || !$('add').open || $('add2').hidden) return s.getTracks().forEach(t => t.stop()); camOff(); stream = s; $('cam').srcObject = s; $('camBox').hidden = false; $('addMsg').textContent = 'Fill the picture with the page and hold still.'; }
  catch { $('addMsg').textContent = 'The camera did not open. Allow it in Chrome, or choose Upload a file and pick a picture.'; }
};
$('camSnap').onclick = () => {
  const v = $('cam'); if (!v.videoWidth) return; const c = el('canvas', { width: v.videoWidth, height: v.videoHeight }); c.getContext('2d').drawImage(v, 0, 0); shots.push(c);
  $('camDone').hidden = false; $('camDone').textContent = `Use ${shots.length} picture${shots.length > 1 ? 's' : ''}`; $('camSnap').textContent = 'Take another'; $('addMsg').textContent = 'Got it. Take the next page, or use what you have.';
};
$('camDone').onclick = () => { const s = shots; $('camSnap').textContent = 'Take picture'; takeFiles(s); };
$('wayFile').onclick = () => $('fFiles').click(); $('wayType').onclick = () => { addStep(3); $('fTitle').focus(); };
$('wayPaste').onclick = () => { camOff(); $('addMsg').textContent = ''; $('pasteBox').hidden = false; $('fPaste').focus(); };
$('pasteGo').onclick = () => {
  const t = $('fPaste').value.trim(); if (!t) { $('addMsg').textContent = 'Paste something first.'; return $('fPaste').focus(); }
  waiting = waiting.filter(f => !f.pasted); if (stuffKind(addKind)) waiting.push({ id: newId(), name: 'Pasted text', status: 'read', text: t, pasted: true }); else $('fText').value = t;
  useText(t); $('addMsg').textContent = $('fDue').value ? 'Check the date, then save.' : ''; addStep(3);
};
$('addForm').onsubmit = async e => {
  e.preventDefault(); if ($('add3').hidden || $('addSave').disabled) return;
  const run = addRun; if (reading) { $('addSave').disabled = true; try { await reading; } finally { $('addSave').disabled = false; } if (run !== addRun || !$('add').open) return; }
  const title = $('fTitle').value.trim(); if (!title) { $('addMsg').textContent = 'Give it a name first.'; return $('fTitle').focus(); }
  if (!editing) dropSample();
  const id = editing?.id || newId(), d = $('fDue').value, next = then, part = $('fPart').value.trim(), cid = classId($('fClass').value); data.courses[cid].on = true;
  data.items[id] = { url: '', files: [], done: false, dueWas: null, ...editing, id, courseId: cid, kind: $('fKind').value, minutes: +$('fMinutes').value || 0, weight: +$('fWeight').value || 0, importance: +$('fImportance').value, difficulty: +$('fDifficulty').value, title, text: $('fText').value.trim(), dueAt: d ? +new Date(d + 'T23:59') : null, added: [...(editing?.added || []), ...waiting] };
  if (page !== 'calendar' || !data.items[picked]) backTo = page; picked = id; if (d) shown = new Date(d + 'T12:00');
  await save(); $('add').close(); say('Saved'); if (page !== 'todo') page = 'calendar'; draw(); if (next) runThen(id, next, part);
};
function runThen(id, t, part) {
  if (t === 'explain') { picked = id; show('calendar'); const box = aiPanel(data.items[id]); return box.explain(part); }
  openStudy(t, 'item:' + id); if (t !== 'homework') $('focus').value = part; if (t !== 'essay') return make();
}
$('add').onclose = () => { camOff(); addRun++; };
$('addBtn').onclick = () => openAdd();
$('addCancel').onclick = () => $('add').close();
for (const k of ['fFiles', 'fPhoto']) $(k).onchange = () => { const f = [...$(k).files]; $(k).value = ''; if (f.length) takeFiles(f); };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); const d = document.querySelector('dialog[open]'); if (me && (!d || d === $('add')) && e.dataTransfer.files.length) takeFiles([...e.dataTransfer.files]); });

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
