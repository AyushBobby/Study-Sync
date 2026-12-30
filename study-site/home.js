// The homepage demos. Each one plays an example of a real tool, in a few short parts.
const h = (cls, ...k) => el('div', { className: cls }, ...k), at = (n, node) => { node.style.setProperty('--at', n + 's'); node.classList.add('step'); return node; };
const week = marks => h('dWeek', ...['Mon 4', 'Tue 5', 'Wed 6', 'Thu 7', 'Fri 8'].map((d, n) => h('dDay', h('dNum', d), ...(marks[n] || []))));
const grow = (label, right, pct, cls = '') => { const i = el('i'); i.style.width = pct + '%'; return h('dGrade ' + cls, el('b', { textContent: label }), el('span', { textContent: right }), h('dBar', i)); };
const mark = t => el('mark', { textContent: t }), opt = (t, c = '') => h('dOpt ' + c, t);
const rates = on => h('dBtns', ...[['Missed it', 'again now'], ['Hard', 'in 1 day'], ['Got it', 'in 3 days'], ['Easy', 'in 16 days']].map(([t, s]) => h('dBtn' + (t === on ? ' on' : ''), t, el('small', { textContent: s }))));
// What a student types, word by word, then the button they press.
const ask = (text, go) => { const words = text.split(' '), end = .3 + words.length * .13; return h('dAsk', h('dTyped', ...words.map((w, n) => { const s = at(.3 + n * .13, el('span', { textContent: w + ' ' })); return s; })), (() => { const b = h('dGo', go); b.style.setProperty('--at', end + .3 + 's'); return b; })()); };
const work = (from, ...rows) => rows.map((t, n) => at(from + n * .75, h('dRow', el('span', { textContent: t }), at(from + .6 + n * .75, h('dTick', 'Done')))));
const picW = () => clamp(($('home').hidden ? $('result').clientWidth - 60 : $('stage').clientWidth - 44) || 580, 400, 640);
const box = (icon, label, note, when) => ({ icon, label, note, when });
const SAMPLE_PICS = {
  water: { title: 'The water cycle', kind: 'cycle', boxes: [box('sun', 'Evaporation', 'Sun turns water into vapor'), box('cloud', 'Condensation', 'Vapor cools into clouds'), box('rain', 'Precipitation', 'Rain or snow falls'), box('water', 'Collection', 'Water fills rivers and seas')] },
  cells: { title: 'Mitosis or meiosis?', kind: 'compare', left: 'Mitosis', leftIcon: 'cell', right: 'Meiosis', rightIcon: 'atom', boxes: [{ label: 'Cells made', a: '2 cells', b: '4 cells' }, { label: 'Chromosomes', a: 'Same number as the parent', b: 'Half as many as the parent' }, { label: 'Used for', a: 'Growth and repair', b: 'Making egg and sperm cells' }] },
  space: { title: 'The space race', kind: 'timeline', boxes: [box('globe', 'Sputnik 1', 'First satellite in orbit', '1957'), box('people', 'Yuri Gagarin', 'First person in space', '1961'), box('rocket', 'Apollo 11', 'First people on the Moon', '1969')] },
  bill: { title: 'How a bill becomes a law', kind: 'steps', boxes: [box('idea', 'Introduced', 'A member proposes it'), box('people', 'Committee', 'A small group studies it'), box('building', 'First vote', 'One chamber passes it'), box('scale', 'Second vote', 'The other chamber agrees'), box('pencil', 'Signed', 'The president signs it'), box('paper', 'Law', 'It takes effect')] } };
const pic = k => at(.1, drawPicture(SAMPLE_PICS[k], picW()));
// Best first. [name, plan, text, parts]. Each part is [seconds, what to show]; the second part is the result.
const DEMOS = [
  ['Diagrams', 'Plus', 'Say what you want to see. It picks the layout, chooses the pictures and draws it.', [
    [5, () => [ask('Show me how the water cycle works', 'Draw it'), ...work(2.2, 'Choosing the best layout', 'Picking the pictures', 'Drawing it')]],
    [6.5, () => [pic('water')]],
    [3.2, () => [ask('Compare mitosis and meiosis for my test', 'Draw it'), ...work(2, 'Drawing it')]],
    [5.5, () => [pic('cells')]],
    [3.2, () => [ask('Make a timeline of the space race', 'Draw it'), ...work(1.9, 'Drawing it')]],
    [5.5, () => [pic('space')]],
    [6.5, () => [pic('bill')]]]],
  ['Practice tests', 'Plus', 'It writes a test from your own class files, scores it by topic, then teaches only what you missed.', [
    [4.8, () => [ask('Test me on chapter 5, 8 questions', 'Make a practice test'), ...work(2, 'Reading your chapter', 'Writing 8 questions')]],
    [5, () => [at(.1, h('dScore', '6 of 8 correct')), at(.8, grow('Cell energy', '3 of 3', 100)), at(1.3, grow('Organelles', '2 of 2', 100)), at(1.8, grow('Transport', '1 of 3', 33)), at(2.8, h('dBtns', h('dBtn on', 'Teach me what I missed'), h('dBtn', 'Make flashcards of these')))]],
    [6, () => [at(.1, h('dLine', 'Part 1 of 3')), at(.3, h('dQ', 'How things cross the membrane')), at(1, h('dLine', 'Think of a crowded room with one open door. People drift out to where there is more space. Molecules do the same, moving from crowded to less crowded. That is diffusion.')), at(2.8, h('dQ', 'Which way do molecules move?')), at(3.3, opt('From crowded to less crowded', 'ok')), at(3.6, opt('From less crowded to crowded'))]]]],
  ['Rubric grader', 'Pro', "Paste your teacher's rubric and your draft. It scores every line, quotes the part of your work it judged, and says how to earn the rest.", [
    [5.5, () => [at(.1, h('dPaper', 'The war had many causes. Alliances turned a local dispute into a much larger fight. Some countries also wanted more land.')), at(.8, h('dBtns', h('dBtn on', 'Grade it'))), ...work(1.4, 'Clear thesis, 10 points', 'Evidence, 20 points', 'Organization, 10 points', 'Grammar, 10 points')]],
    [6, () => [at(.1, h('dScore', '41 of 50 points (82%)')), at(.6, grow('Clear thesis', '9 of 10', 90)), at(1.2, grow('Evidence', '13 of 20', 65)), at(1.8, grow('Organization', '10 of 10', 100)), at(2.4, grow('Grammar', '9 of 10', 90))]],
    [6, () => [at(.1, h('dQ', 'Evidence: 13 of 20')), at(.8, h('dLine', 'You name alliances as a cause, but you do not say which countries or when.')), at(1.6, h('dLine', 'From your work: "Alliances turned a local dispute into a much larger fight."')), at(2.6, h('dNote', 'To earn more: name one alliance and add a source that explains what it promised.'))]]]],
  ['Homework help', 'Free', 'It works through the whole worksheet and shows every step. You can also get a hint, check your own answer, or practice one like it.', [
    [5.5, () => [at(.1, h('dForm', el('b', { textContent: 'Algebra worksheet.pdf' }))), at(.6, h('dBtns', h('dBtn on', 'Do them all'))), ...work(1.2, '1. Solve x² - 5x + 6 = 0', '2. Factor x² + 7x + 12', '3. Solve 2x² = 50', '4. Find the vertex of y = x² - 4x + 1')]],
    [7, () => [at(.1, h('dQ', 'Solve x² - 5x + 6 = 0')), at(.8, h('dLine', '1. Find two numbers that multiply to 6 and add to -5: -2 and -3')), at(1.7, h('dLine', '2. Factor: (x - 2)(x - 3) = 0')), at(2.6, h('dLine', '3. Set each part to zero: x = 2 or x = 3')), at(3.5, h('dLine', '4. Check x = 2: 4 - 10 + 6 = 0')), at(4.3, h('dAns', 'x = 2 or x = 3'))]]]],
  ['Essay drafts', 'Free', 'Give it the question, a length and your own ideas. Edit the draft or just say what to change.', [
    [4.8, () => [ask('Should schools start later? 500 words', 'Write it'), ...work(2, 'Planning the essay', 'Writing it')]],
    [6.5, () => [at(.1, h('dPaper', at(.2, el('b', { textContent: 'Let Us Sleep' })), el('br'), at(.7, el('span', { textContent: 'At seven in the morning, most teenagers are awake only because an alarm says so. ' })), at(1.8, el('span', { textContent: 'Their bodies are set to fall asleep later than adults do, so an early bell cuts into sleep they need. ' })), at(3, el('span', { textContent: 'Schools should start later because rested students learn more. ' })), at(4, mark('[add source]'))))]],
    [5, () => [ask('Make the first line shorter', 'Change it'), at(2, h('dPaper', at(2.2, mark('Most teenagers are not really awake at seven. ')), 'Their bodies are set to fall asleep later than adults do, so an early bell cuts into sleep they need.')), at(3.2, h('dNote', 'Changed. You can undo it.'))]]]],
  ['Skill check', 'Plus', 'Questions get harder or easier as you answer. It finds what you are missing, then plans how to fix it.', [
    [5, () => [at(.1, h('dLine', 'Question 3 of 8: Photosynthesis')), at(.4, h('dQ', 'Where does the oxygen that plants release come from?')), at(.8, opt('Carbon dioxide', 'no')), at(1, opt('Water')), at(1.2, opt('Sugar')), at(2.6, h('dNote', 'Not quite, it comes from water. The next one is easier.'))]],
    [6, () => [at(.1, h('dQ', 'Start with photosynthesis')), at(.6, grow('Photosynthesis', 'Needs the basics', 27)), at(1.2, grow('Cellular respiration', 'Developing', 52)), at(1.8, grow('Cell membrane', 'Proficient', 82)), at(2.4, grow('Organelles', 'Advanced', 95))]],
    [4.5, () => [at(.1, h('dBtns', h('dBtn on', 'Plan my practice'))), at(.6, week({ 0: [at(1.2, h('dChip y', 'Practice photo-synthesis'))], 1: [at(1.7, h('dChip p', 'Practice respiration'))] })), at(2.6, h('dNote', 'Your practice is planned, with another check in a week.'))]]]],
  ['Flashcards', 'Free', 'Makes the cards for you. Each one comes back right before you would forget it.', [
    [3.8, () => [ask('Flashcards for chapter 5', 'Make flashcards'), ...work(1.6, 'Reading your chapter', 'Making 12 cards')]],
    [5, () => [at(.1, h('dCard', 'What does the cell membrane do?', at(1.4, h('dBack', 'Controls what enters and leaves the cell')))), at(2.2, rates('Got it'))]]]],
  ['Assistant', 'Free', 'It knows your deadlines, your weak topics and your class files, so its advice fits your week.', [
    [8.5, () => [at(.2, h('dMsg me', 'I have 30 minutes. What should I do?')), at(1.6, h('dMsg', 'Do the Cells worksheet. It is due Friday and takes about 20 minutes. Photosynthesis is your weakest topic, so use the last 10 on those flashcards.')), at(4.2, h('dMsg me', 'What is question 2 asking?')), at(5.6, h('dMsg', 'It wants to know why muscles need so much energy. Think about which cell part releases energy from food.'))]]]]];
// Demos play by themselves while they are on screen. Picking one stays on it for a while, then the rest carry on.
let demoAt = 0, demoPart = 0, demoTimer = null, playing = true, demoSeen = false, stayUntil = 0, homeWatch = null;
const pickDemo = (n, k = 0) => { stayUntil = Date.now() + 20000; playDemo(n, k); };
function playDemo(n, part = 0) {
  demoAt = n; demoPart = part; const [name, tier, text, parts] = DEMOS[n], secs = parts[part][0];
  $('stage').replaceChildren(h('scene', ...parts[part][1]())); $('demoText').textContent = text; $('demoTitle').textContent = name; $('demoTier').textContent = tier === 'Free' ? 'In every plan' : tier === 'Plus' ? 'Any time in Plus and Pro' : 'Any time in Pro'; document.querySelector('.deck').style.setProperty('--c', ['#c8f0d8', '#fbe98a', '#cfe6fb', '#ffd3c4'][n % 4]);
  $('demoDots').replaceChildren(...parts.map((_, k) => { const b = el('button', { onclick: () => { pickDemo(n, k); $('demoDots').children[k].focus(); } }, el('i')); b.setAttribute('aria-label', `Part ${k + 1} of ${parts.length}`); b.setAttribute('aria-current', k === part); b.classList.toggle('past', k < part); return b; })); $('demoDots').style.setProperty('--secs', secs + 's');
  [...$('demoList').children].forEach((b, i) => b.setAttribute('aria-current', i === n)); const on = $('demoList').children[n]; if (on) $('demoList').scrollTo({ left: on.offsetLeft - $('demoList').offsetLeft - 60, behavior: 'smooth' });
  const go = playing && demoSeen; $('demoPlay').textContent = playing ? 'Pause' : 'Play'; $('stage').classList.toggle('still', !playing); $('demoDots').classList.toggle('go', go);
  clearTimeout(demoTimer); if (go) demoTimer = setTimeout(() => part + 1 < parts.length ? playDemo(n, part + 1) : playDemo(Date.now() < stayUntil ? n : (n + 1) % DEMOS.length), secs * 1000);
}
// The homepage story: "I don't get this", what the app already knows, then the lesson it makes. The opening scene comes from the same code real lessons use.
const friday = () => { const d = new Date(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7)); return +d; };
const SAMPLE_KNOWN = () => ({ files: [{ i: { title: 'Unit 4 slides' } }], due: { title: 'Biology test', dueAt: friday() }, missed: { q: 'Where does the oxygen come from?', picked: 'carbon dioxide' }, weak: null, strong: { topic: 'Organelles' } });
function storyPlayer() {
  const player = videoPlayer({ ...SAMPLE_VIDEO, }), root = el('div'), story = el('section', { className: 'video' }); let timer = null, showing = false;
  const type = 'I don\'t get photosynthesis'.split(' ').map((w, n) => at(.2 + n * .12, el('span', { textContent: w + ' ' }))), facts = factCards(knownFacts(SAMPLE_KNOWN())); [...facts.children].forEach((f, n) => at(1.2 + n * .25, f));
  const fresh = () => { story.replaceChildren(el('div', { className: 'vScreen story' }, h('stAsk dTyped', ...type), at(.9, el('h3', { textContent: 'I know your class. Let me check your work.' })), facts, at(2.4, h('stGo', 'Making a lesson that fixes this', h('stBar', el('i'))))), el('div', { className: 'vSegs' }), el('div', { className: 'vBar' }, btn('Watch the lesson with sound', () => root.play(), 'main'))); story.setAttribute('aria-label', 'Example: a student asks for help'); root.replaceChildren(story); };
  const swap = () => { clearTimeout(timer); showing = false; root.replaceChildren(player); };
  root.preview = () => { if (showing || !player.idle() || root.firstChild === player) return; showing = true; fresh(); timer = setTimeout(() => { swap(); player.preview(); }, 4200); };
  root.rest = () => { clearTimeout(timer); showing = false; if (root.firstChild !== player) return; if (player.idle()) { player.rest(); fresh(); } };
  root.play = () => { swap(); player.play(true); }; fresh(); return root;
}
function startHome() {
  $('demoList').replaceChildren(...DEMOS.map(([t, tier], n) => el('button', { onclick: () => pickDemo(n) }, t, ...(tier === 'Free' ? [] : [el('span', { className: 'tier', textContent: tier })]))));
  $('demoPlay').onclick = () => { playing = !playing; playDemo(demoAt, demoPart); }; playDemo(0); $("homeVideo").replaceChildren(storyPlayer()); $("loopPic").replaceChildren(drawPicture(LOOP, clamp($("loopPic").clientWidth || 640, 400, 760)));
  homeWatch?.disconnect(); homeWatch = new IntersectionObserver(all => { for (const x of all) {
    if (x.target.id === 'homeVideo') { const v = x.target.firstChild; if (x.isIntersecting) v?.preview(); else v?.rest(); }
    else if (x.isIntersecting !== demoSeen) { demoSeen = x.isIntersecting; if (demoSeen) playDemo(demoAt, demoPart); else clearTimeout(demoTimer); } } }, { threshold: .35 });
  homeWatch.observe($('homeVideo')); homeWatch.observe($('stage'));
  $('proVideo').onclick = () => { $('lessons').scrollIntoView(); $('homeVideo').firstChild.play(); };
  $('proGrade').replaceChildren(h('scene still', ...DEMOS.find(d => d[0] === 'Rubric grader')[3][1][1]()));
  // How much each plan reads at once: parts of 12,000 letters, about 2,000 words each.
  $('proRead').replaceChildren(h('scene still', ...Object.values(PLANS).map(x => grow(x.name, `about ${(x.parts * 2000).toLocaleString()} words`, x.parts / PLANS.pro.parts * 100))));
}
// Shown on the Study page until something is made.
const DEMO_FOR = { essay: 'Essay drafts', homework: 'Homework help', cards: 'Flashcards', test: 'Practice tests', grade: 'Rubric grader', check: 'Skill check', diagram: 'Diagrams' };
const EXAMPLES = {
  video: () => [videoPlayer(SAMPLE_VIDEO)],
  summary: () => [h('dQ', 'Chapter 5: Cells'), h('dLine', 'Cells are the basic units of living things. A membrane controls what enters and leaves. The nucleus stores DNA, and mitochondria release energy from food.'), h('dNote', 'Key term: Membrane, the thin layer around a cell')],
  lesson: () => [h('dLine', 'Part 1 of 4'), h('dQ', 'Why cells need a membrane'), h('dLine', 'Think of a door with a guard. The membrane lets in what the cell needs and keeps other things out.'), h('dOpt', 'Check: what does the membrane control?')] };
function showExample(t) { const d = DEMO_FOR[t]; $('result').replaceChildren(h('example', p('Example of what you will get', 'soft'), h('scene still', ...(EXAMPLES[t] || DEMOS.find(x => x[0] === d)[3][1][1])()))); }
const LOOP = { title: 'Everything you do makes it smarter', kind: 'cycle', boxes: [box('book', 'Your class files', 'Slides, notes, worksheets'), box('idea', 'Lessons', 'Made from your files'), box('pencil', 'Quizzes', 'See what stuck'), box('chart', 'Weak topics', 'Found from your answers'), box('clock', 'Your calendar', 'Practice before the test')] };
