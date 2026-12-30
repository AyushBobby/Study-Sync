// The Settings page, and how the site looks: color, light or dark, headings, spacing and what Home shows. Saved with the student's own data.
const LOOKS = {
  mode: ['Brightness', [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Same as my device']]],
  color: ['Color', [['mint', 'Mint'], ['sky', 'Sky'], ['butter', 'Butter'], ['peach', 'Peach'], ['lilac', 'Lilac'], ['plain', 'Plain']]],
  font: ['Lettering', [['classic', 'Classic'], ['clean', 'Clean'], ['easy', 'Easy to read']]],
  space: ['Spacing', [['roomy', 'Roomy'], ['cozy', 'Compact']]] };
const HOME_PARTS = { shortcuts: ['Quick buttons', 'Get help in one click'], week: ['This week', 'Seven days at a glance'], next: ['Do this next', 'The most important thing right now'], soon: ['Coming up', 'What is due soon'], reading: ['Keep reading', 'Files you opened last'], review: ['Worth a review', 'Tests coming up and weak topics'] };
const LOOK_FIRST = { mode: 'light', color: 'mint', font: 'classic', space: 'roomy' };
const lookOf = k => LOOKS[k][1].some(x => x[0] === data.look?.[k]) ? data.look[k] : LOOK_FIRST[k], homeShows = k => data.look?.home?.[k] !== false, deviceDark = matchMedia('(prefers-color-scheme:dark)');
function applyLook() {
  const d = document.documentElement.dataset; if (!me) { for (const k in LOOKS) delete d[k]; localStorage.removeItem('look'); return; }
  for (const k in LOOKS) d[k] = lookOf(k); if (d.mode === 'auto') d.mode = deviceDark.matches ? 'dark' : 'light';
  localStorage.look = JSON.stringify({ ...d }); // read in the page's head, so dark mode never flashes white
  const dark = d.mode === 'dark'; $('modeBtn').setAttribute('aria-label', dark ? 'Switch to light' : 'Switch to dark'); $('modeBtn').title = dark ? 'Switch to light' : 'Switch to dark';
}
deviceDark.addEventListener('change', () => { applyLook(); if (page === 'settings') drawLook(); });
const setLook = (k, v) => { (data.look ||= {})[k] = v; applyLook(); save(); if (page === 'settings') drawLook(); };
$('modeBtn').onclick = () => setLook('mode', document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark');

// Every choice shows what it looks like.
const LOOK_PIC = {
  mode: v => el('span', { className: 'mini ' + v }, el('i'), el('i'), el('i'), el('i')),
  color: () => el('span', { className: 'swatch' }),
  font: v => el('span', { className: 'fontPic ' + v, textContent: 'Aa' }),
  space: v => el('span', { className: 'spacePic ' + v }, el('i'), el('i'), el('i')) };
function drawLook() {
  const at = document.activeElement?.dataset.pick;
  $('lookRows').replaceChildren(...Object.entries(LOOKS).map(([k, [name, list]]) => el('fieldset', {}, el('legend', { textContent: name }), el('div', { className: 'looks ' + k }, ...list.map(([v, t]) => {
    const b = btn('', () => setLook(k, v), 'look'); b.dataset.pick = k + v; if (k === 'color' || k === 'mode') b.dataset.swatch = k === 'color' ? v : lookOf('color'); b.append(LOOK_PIC[k](v), el('span', { textContent: t })); b.setAttribute('aria-pressed', lookOf(k) === v); return b;
  })))), btn('Go back to the original look', () => { const home = data.look?.home; data.look = home ? { home } : {}; applyLook(); save(); drawLook(); }, 'quiet'));
  if (at) $('lookRows').querySelector(`[data-pick="${at}"]`)?.focus();
}
const switchRow = (name, small, on, set) => { const b = el('input', { type: 'checkbox', className: 'switch', checked: on }); b.onchange = () => set(b.checked); return el('label', { className: 'setRow' }, el('span', {}, el('b', { textContent: name }), ...(small ? [el('small', { textContent: small })] : [])), b); };

const SECTIONS = { look: 'Look', home: 'Home page', account: 'Account', classes: 'Classes', calendars: 'Calendars', reminders: 'Reminders', study: 'Studying', data: 'AI and data' };
let setHold = 0;
const setAt = k => { for (const b of $('setNav').children) b.setAttribute('aria-current', b.dataset.k === k); };
function jumpTo(k) { setHold = Date.now() + 400; $('set-' + k).scrollIntoView({ block: 'start' }); setAt(k); const b = $('setNav').querySelector(`[data-k=${k}]`); $('setNav').scrollLeft = b.offsetLeft - 20; }
$('setNav').append(...Object.entries(SECTIONS).map(([k, t]) => { const b = btn(t, () => jumpTo(k)); b.dataset.k = k; return b; }));
addEventListener('scroll', () => {
  if (page !== 'settings' || Date.now() < setHold) return; const all = Object.keys(SECTIONS), end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  setAt(end ? all.at(-1) : all.filter(k => $('set-' + k).getBoundingClientRect().top < 160).at(-1) || all[0]);
}, { passive: true });
function openSettings(k = 'look') { picked = null; show('settings'); jumpTo(k); if (k === 'look') scrollTo(0, 0); }

function drawPrefs() {
  drawLook(); if (![...$('setNav').children].some(b => b.getAttribute('aria-current') === 'true')) setAt('look');
  $('homeRows').replaceChildren(...Object.entries(HOME_PARTS).map(([k, [t, s]]) => switchRow(t, s, homeShows(k), on => { (data.look ||= {}).home = { ...data.look.home, [k]: on }; save(); })));
  $('acctNameRow').hidden = me.id === 'guest'; $('acctName').value = me.name; $('setPlan').textContent = `${plan().name} plan`; $('setCredits').textContent = `${creditsLeft()} of ${plan().uses} credits left this month`; $('acctDelete').className = me.id === 'guest' ? 'main' : 'danger';
  const cs = Object.values(data.courses);
  $('classes').replaceChildren(...cs.map(c => { const b = el('input', { type: 'checkbox', className: 'switch', checked: c.on }); b.setAttribute('aria-label', `Show ${c.name}`); b.onchange = () => { c.on = b.checked; save(); draw(); }; return el('div', { className: 'setRow' }, el('span', {}, el('b', {}, dot(c), c.name)), Object.assign(btn('Edit', () => openClass(c)), { ariaLabel: `Edit ${c.name}` }), b); }), ...(cs.length ? [] : [p('No classes yet.', 'soft')]));
  $('perDay').value = perDay(); const w = data.weights || {};
  $('learnRows').replaceChildren(...Object.entries(LEARN).map(([k, t]) => { const b = btn(t, () => { data.learnBy = k; save(); for (const x of $('learnRows').children) x.setAttribute('aria-pressed', x === b); }); b.setAttribute('aria-pressed', learnBy() === k); return b; }));
  $('weightBox').replaceChildren(...Object.entries(WEIGHTS).map(([k, [t, d]]) => { const v = el('span', { className: 'soft', textContent: w[k] ?? d }), x = el('input', { type: 'range', min: 0, max: 50, step: 5, value: w[k] ?? d, oninput: () => { (data.weights ||= {})[k] = +x.value; v.textContent = x.value; save(); } }); return el('label', { className: 'slide' }, t, x, v); }));
  for (const c of document.querySelectorAll('#remindAt input')) c.checked = (data.remindAt || [24]).includes(+c.value);
  $('remindAt').disabled = !data.remind;
}
$('perDay').onchange = () => { data.perDay = clamp(+$('perDay').value || 60, 10, 600); $('perDay').value = data.perDay; save(); }; $('weightReset').onclick = () => { delete data.weights; save(); drawPrefs(); };
$('acctName').onchange = async () => { const n = $('acctName').value.trim(); if (!n) { $('acctName').value = me.name; return; } me.name = n; await saveMe(); drawMe(); };
$('menuBtn').onclick = () => openSettings(); $('setPlans').onclick = () => { show('plan'); scrollTo(0, 0); }; $('setClassAdd').onclick = () => openClass();

// Seven days at a glance, with a dot in the class's color for each thing due.
function weekStrip() {
  const work = tasks().filter(i => !i.done && i.dueAt), today = new Date(); today.setHours(0, 0, 0, 0);
  return el('div', { className: 'weekStrip' }, ...[...Array(7)].map((_, n) => {
    const d = new Date(today); d.setDate(d.getDate() + n); const due = work.filter(i => sameDay(i.dueAt, d)), b = btn('', () => { if (due.length === 1) return go(due[0]); picked = null; pickDay(d); show('calendar'); }, n ? '' : 'today');
    b.append(el('span', { textContent: n ? DAYS[d.getDay()] : 'Today' }), el('b', { textContent: d.getDate() }), el('i', {}, ...due.slice(0, 4).map(i => dot(data.courses[i.courseId])))); b.title = due.map(i => i.title).join(', ');
    b.setAttribute('aria-label', `${d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}, ${due.length ? due.map(i => i.title).join(', ') + ' due' : 'nothing due'}`); return b;
  }));
}
