// Accounts, plans and the guided tour. In this test version accounts live in this browser only.
const PLANS = {
  free: { name: 'Free', price: 0, uses: 25, parts: 4, tries: { video: 1, lesson: 1, test: 1 }, tools: ['homework', 'essay', 'summary', 'cards'], line: 'See what it can do', gets: ['Calendar, classes, files and reminders', 'Homework help and essay drafts', 'Summaries and flashcards', 'A taste every month: 1 video lesson, 1 step-by-step lesson and 1 practice test', '25 AI credits a month'] },
  plus: { name: 'Plus', price: 5, uses: 250, parts: 8, tries: { video: 3, grade: 2 }, tools: ['homework', 'essay', 'summary', 'cards', 'lesson', 'test', 'diagram', 'check'], line: 'Get ready for tests', gets: ['Everything in Free', 'Practice tests, lessons and diagrams any time', 'Skill checks that find weak topics', 'Stronger AI for hard homework questions', '3 video lessons and 2 graded essays a month', '250 AI credits a month'] },
  pro: { name: 'Pro', price: 10, uses: 800, parts: 20, tries: {}, tools: ['homework', 'essay', 'summary', 'cards', 'lesson', 'test', 'diagram', 'check', 'grade', 'video'], line: 'Aim for a better grade', gets: ['Everything in Plus', 'Video lessons any time, built around what you missed', "Grading any time with your teacher's rubric", 'Reads much longer files at once', '800 AI credits a month, over 3 times as many as Plus'] } };
// One credit covers up to this much Claude cost in dollars. Bigger jobs use more, but prices and actual costs still need measuring.
const ANSWER_COST = .005, STRONG_USES = 5, TOOL_USES = { video: 5, grade: 3 }, usesOf = t => TOOL_USES[t] || 1;
const creditWord = n => `${n} credit${n === 1 ? '' : 's'}`, CREDIT_HELP = 'Most things use 1 credit. A grade uses 3, and a video or the stronger AI uses 5. Very long books and big jobs can use more.';
const kv = { get: k => store('readonly', s => s.get(k)), put: (k, v) => store('readwrite', s => s.put(v, k)), del: k => store('readwrite', s => s.delete(k)) };
const GUEST = () => ({ id: 'guest', name: 'Guest', plan: 'free' });
const plan = () => PLANS[me?.plan] || PLANS.free, thisMonth = () => new Date().toISOString().slice(0, 7);
const used = () => me?.uses?.month === thisMonth() ? me.uses.n : 0;
async function saveMe() { if (me.id === 'guest') return kv.put('guest', me); const all = await kv.get('accounts') || {}; all[me.id] = me; await kv.put('accounts', all); }
const needs = t => Object.values(PLANS).find(x => x.tools.includes(t));
// Tools outside a plan can still be tried a few times a month.
const triesUsed = t => me?.tries?.month === thisMonth() ? me.tries[t] || 0 : 0, triesLeft = t => plan().tools.includes(t) ? Infinity : Math.max(0, (plan().tries[t] || 0) - triesUsed(t));
const countTry = t => { if (plan().tools.includes(t)) return; me.tries = { ...(me.tries?.month === thisMonth() ? me.tries : {}), month: thisMonth(), [t]: triesUsed(t) + 1 }; saveMe(); drawMe(); };
const locked = t => !triesLeft(t), creditsLeft = () => Math.max(0, plan().uses - used());
const tierTag = t => !me || triesLeft(t) === Infinity ? [] : [el('span', { className: 'tier', textContent: locked(t) ? needs(t).name : `${triesLeft(t)} to try` })];
pickTool('homework'); // here because it needs the plan rules above

function outOfUses(note, need = 1) {
  const left = creditsLeft(), d = new Date(); if (left >= need) return false;
  note.replaceChildren((left ? `This uses ${creditWord(need)}, and you have ${left} left. ` : `You have used all ${plan().uses} credits for this month. `) + `You get more on ${new Date(d.getFullYear(), d.getMonth() + 1, 1).toLocaleDateString([], { month: 'long', day: 'numeric' })}. `, el('button', { type: 'button', textContent: 'See plans', onclick: () => show('plan') })); return true;
}
function countUse(n = 1) { me.uses = { month: thisMonth(), n: Math.min(plan().uses, used() + n) }; saveMe(); drawMe(); }
function drawMe() {
  if (!me) return; const x = plan(), n = used();
  $('planName').textContent = `${x.name} plan`; $('planUse').textContent = `${Math.max(0, x.uses - n)} credits left`; $('planBar').style.width = Math.min(100, n / x.uses * 100) + '%';
  $('whoName').textContent = me.id === 'guest' ? 'Guest' : me.name; $('face').textContent = me.name[0].toUpperCase();
  $('acctInfo').textContent = me.id === 'guest' ? 'You are looking around without an account.' : `${me.name}, ${me.email}`;
  $('signOut').textContent = me.id === 'guest' ? 'Leave' : 'Sign out'; $('acctDelete').textContent = me.id === 'guest' ? 'Create an account' : 'Delete account';
  drawTools();
}
function drawPlans(box) {
  box.replaceChildren(...Object.entries(PLANS).map(([id, x]) => {
    const mine = me && me.plan === id;
    return el('section', { className: 'plan ' + id }, el('h3', { textContent: x.name }), el('p', { textContent: x.line }), el('p', { className: 'price' }, el('strong', { textContent: '$' + x.price }), x.price ? ' a month' : ' forever'),
      el('ul', {}, ...x.gets.map(g => el('li', { textContent: g }))), el('button', { className: mine ? '' : 'main', disabled: !!mine, textContent: mine ? 'Your plan' : me ? `Switch to ${x.name}` : x.price ? `Choose ${x.name}` : 'Start free', onclick: () => me && me.id !== 'guest' ? choosePlan(id) : openAuth('up', id) }));
  }));
}
function drawPlan() { $('planNow').textContent = `You are on ${plan().name} and have used ${used()} of ${plan().uses} credits this month. ${CREDIT_HELP}`; drawPlans($('planPage').querySelector('.plans')); }
function choosePlan(id) {
  const x = PLANS[id]; $('buyTitle').textContent = x.price ? `Try ${x.name}` : 'Switch to Free';
  $('buyText').textContent = x.price ? `${x.name} will be $${x.price} a month. Payments are not turned on in this test version, so you can use it now and nothing is charged.` : 'You keep all your classes and saved work. Tools that are not in Free will be locked.';
  $('buyGo').textContent = x.price ? `Use ${x.name}, no charge` : 'Switch to Free';
  $('buyGo').onclick = async () => { me.plan = id; await saveMe(); $('buy').close(); drawMe(); pickTool(tool); say(`You are on ${x.name}`); draw(); };
  $('buy').showModal();
}
$('buyClose').onclick = () => $('buy').close();

// Passwords are never stored, only a slow one-way hash of them.
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function hashPass(pass, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 600000 }, k, 256)); }
let authMode = 'up', wantPlan = 'free';
function openAuth(mode, planId = 'free') {
  authMode = mode; wantPlan = planId; const up = mode === 'up';
  $('authTitle').textContent = up ? 'Create your account' : 'Welcome back'; $('authGo').textContent = up ? 'Create account' : 'Sign in'; $('aNameRow').hidden = !up;
  $('authHelp').textContent = up ? 'At least 8 characters. This test account is saved only in this browser and cannot be recovered, so use a password you do not use anywhere else.' : 'Sign in with the account you made in this browser.';
  $('authAsk').textContent = up ? 'Already have an account?' : 'New here?'; $('authSwap').textContent = up ? 'Sign in' : 'Create an account';
  $('aPass').autocomplete = up ? 'new-password' : 'current-password'; $('authMsg').textContent = ''; if (!$('auth').open) $('auth').showModal(); (up ? $('aName') : $('aEmail')).focus();
}
$('authSwap').onclick = () => openAuth(authMode === 'up' ? 'in' : 'up', wantPlan); $('authClose').onclick = () => { $('authForm').reset(); $('auth').close(); };
for (const b of document.querySelectorAll('[data-auth]')) b.onclick = () => openAuth(b.dataset.auth);
$('authForm').onsubmit = async e => {
  e.preventDefault(); const up = authMode === 'up', name = $('aName').value.trim(), email = $('aEmail').value.trim().toLowerCase(), pass = $('aPass').value;
  const bad = (t, f) => { $('authMsg').textContent = t; $(f).focus(); };
  if (up && !name) return bad('Type your first name.', 'aName'); if (!/^\S+@\S+\.\S+$/.test(email)) return bad('Type a full email address.', 'aEmail'); if (up ? pass.length < 8 : !pass) return bad(up ? 'Use at least 8 characters.' : 'Type your password.', 'aPass');
  $('authGo').disabled = true; $('authMsg').textContent = '';
  try {
    const all = await kv.get('accounts') || {}, found = Object.values(all).find(a => a.email === email); let id;
    if (up) {
      if (found) return bad('There is already an account with that email. Sign in instead.', 'aEmail');
      const salt = crypto.randomUUID(); id = crypto.randomUUID(); all[id] = { id, name, email, salt, hash: await hashPass(pass, salt), plan: 'free', wants: wantPlan === 'free' ? null : wantPlan, toured: false };
      const old = await kv.get('data'); // anything added before signing up comes along
      if (old) { data = old; dropSample(); await moveFiles('data', 'data:' + id); await kv.put('data:' + id, data); await kv.del('data'); }
      await kv.put('accounts', all); await kv.del('guest');
    } else { if (!found || await hashPass(pass, found.salt) !== found.hash) return bad('That email and password do not match an account in this browser.', 'aPass'); id = found.id; }
    await kv.put('session', id); $('authForm').reset(); location.hash = ''; location.reload();
  } finally { $('authGo').disabled = false; }
};
$('lookAround').onclick = async () => { me = await kv.get('guest') || GUEST(); await kv.put('guest', me); await kv.put('session', 'guest'); const old = await kv.get('data'); if (!old || !Object.keys(old.courses).length) { if (old) data = old; await $('demo').onclick(); } location.reload(); };
$('signOut').onclick = async () => { await kv.del('session'); location.reload(); };
$('acctDelete').onclick = async () => {
  if (me.id === 'guest') return openAuth('up');
  if (!confirm(`Delete ${me.email} and all its classes and saved work from this browser? This cannot be undone.`)) return;
  const all = await kv.get('accounts'); delete all[me.id]; await kv.put('accounts', all); await kv.del(filesIn('data:' + me.id)); await kv.del('data:' + me.id); await kv.del('session'); location.reload();
};

// The guided tour opens each page as it explains it.
const TOUR = [['home', 'navHome', 'Home', 'Shows what to do next, what is coming up and what to review.'], ['calendar', 'navCal', 'Calendar', 'Every due date, with study days planned before it. Switch to the to-do list at the top.'], ['classes', 'navClasses', 'Classes', 'Each class has its own page with its work, files and study tools.'], ['library', 'navFiles', 'Files', 'Open a PDF and highlight anything to ask about it.'], ['study', 'navStudy', 'Study', 'Learn anything your way, get homework help, flashcards, practice tests and your progress.'], ['calendar', 'askBtn', 'Ask', 'Opens your assistant on any page. It finds the right class files by itself.'], ['home', 'addBtn', 'Add', 'Homework, tests, slides, anything. Drop it in or type it, and the class and date fill in. Start here.']];
let tourAt = 0;
function tourStep(n) {
  tourAt = n; const [pg, on, title, text] = TOUR[n]; picked = null; atTools = true; closeChat(); show(pg); const id = $(on).offsetWidth ? on : 'sideClasses'; $('tour').hidden = false;
  $('tourCount').textContent = `${n + 1} of ${TOUR.length}`; $('tourTitle').textContent = title; $('tourText').textContent = text; $('tourNext').textContent = n + 1 < TOUR.length ? 'Next' : 'Finish'; $('tourBack').hidden = !n; $('tourEnd').hidden = n + 1 === TOUR.length;
  $(id).scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = $(id).getBoundingClientRect(), s = $('tourSpot').style, c = $('tourCard'), pad = 5;
  s.left = r.left - pad + 'px'; s.top = r.top - pad + 'px'; s.width = r.width + pad * 2 + 'px'; s.height = r.height + pad * 2 + 'px';
  const w = c.offsetWidth, h = c.offsetHeight, right = r.right + 20 + w < innerWidth, x = right ? r.right + 20 : Math.max(12, Math.min(r.right - w, innerWidth - w - 12)), y = right ? r.top - 10 : r.bottom + 16 + h < innerHeight ? r.bottom + 16 : r.top - h - 16;
  c.style.left = x + 'px'; c.style.top = Math.max(12, Math.min(y, innerHeight - h - 12)) + 'px'; $('tourNext').focus();
}
const endTour = () => { $('tour').hidden = true; if (!me.toured) { me.toured = true; saveMe(); } show('home'); };
$('tourNext').onclick = () => tourAt + 1 < TOUR.length ? tourStep(tourAt + 1) : endTour(); $('tourBack').onclick = () => tourStep(tourAt - 1); $('tourEnd').onclick = endTour; $('tourBtn').onclick = () => tourStep(0);
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('tour').hidden) endTour(); }); addEventListener('resize', () => { if (!$('tour').hidden) tourStep(tourAt); });

async function boot() {
  const id = await kv.get('session'); me = id === 'guest' ? await kv.get('guest') || GUEST() : id ? (await kv.get('accounts') || {})[id] : null;
  $('home').hidden = !!me; $('shell').hidden = !me;
  applyLook(); if (!me) {
    if (await kv.get('guest')) $('lookAround').textContent = 'Resume guest workspace';
    drawPlans($('pricing').querySelector('.plans')); document.querySelector('.creditHelp').textContent = CREDIT_HELP; startHome(); return; }
  data = { ...EMPTY(), ...await kv.get(dataKey()) }; if (data.items.s1 && !data.sampled) { sampleHistory(); await save(); } drawMe(); pickTool(tool); draw(); drawFeeds(); refreshFeeds(); remind();
  const first = !Object.keys(data.courses).length;
  if (me.wants) { const w = me.wants; me.wants = null; await saveMe(); show('plan'); $('buy').onclose = () => { $('buy').onclose = null; if (first) openWelcome(); else if (!me.toured) tourStep(0); }; choosePlan(w); } else if (first) openWelcome(); else if (!me.toured) tourStep(0);
}
