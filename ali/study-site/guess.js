// Works out the class, type, date and name of new work from its own words, so nobody has to fill in a form. Runs on this computer and uses no credits.
const SUBJECT_HINTS = {
  Chemistry: [/\bchem(istry)?\b/i, 'stoich', 'mol(e|es|ar|arity)\\b', 'periodic table', 'covalent', 'ionic', 'titrat', 'redox', 'valence', 'reactant', 'balanc\\w+ (the |each )?(chemical )?equation', 'enthalpy', 'electronegativ', 'isotope', 'H2O?\\b', 'acids?\\b'],
  Biology: [/\bbio(logy)?\b/i, 'cells?\\b', 'mitosis', 'meiosis', 'photosynthe', 'dna\\b', 'rna\\b', 'enzyme', 'ecosystem', 'genetic', 'natural selection', 'organism', 'chloroplast', 'mitochondri', 'punnett', 'homeostasis', 'membrane'],
  Physics: [/\bphys(ics)?\b/i, 'velocity', 'accelerat', 'newton', 'momentum', 'kinetic energy', 'torque', 'friction', 'voltage', 'circuit', 'projectile', 'wavelength', 'free.body'],
  Algebra: [/\balg(ebra)?\b/i, 'quadratic', 'polynomial', 'slope', 'solve for', 'factor(ing)?\\b', 'linear equation', 'inequalit', 'exponent', 'y ?= ?m?x'],
  Geometry: [/\bgeom(etry)?\b/i, 'triangle', 'congruen', 'pythagor', 'perimeter', 'polygon', 'hypotenuse', 'parallel lines', 'circumference'],
  Calculus: [/\b(pre-?)?calc(ulus)?\b/i, 'derivative', 'integral', 'differentiat', 'limits?\\b.{0,20}approach', 'riemann', 'chain rule'],
  Statistics: [/\bstat(s|istics)\b/i, 'standard deviation', 'probabilit', 'regression', 'null hypothesis', 'normal distribution', 'z-score', 'sample mean'],
  'US History': [/\b(apush|(us|u\.s\.|american) history)\b/i, 'civil war', 'reconstruction', 'new deal', 'american revolution', 'declaration of independence', 'jim crow', 'manifest destiny', 'colonies'],
  'World History': [/\b(apwh|(world|european) history|history|hist)\b/i, 'renaissance', 'empire', 'world war', 'feudal', 'ottoman', 'mesopotamia', 'industrial revolution', 'imperialis', 'treaty of versailles', 'french revolution'],
  Government: [/\b(gov|government|civics)\b/i, 'supreme court', 'congress', 'amendment', 'federalis', 'checks and balances', 'electoral'],
  Economics: [/\becon(omics)?\b/i, 'supply and demand', 'inflation', 'gdp\\b', 'elasticity', 'monopol', 'opportunity cost', 'fiscal policy'],
  Psychology: [/\bpsych(ology)?\b/i, 'freud', 'cognitive', 'conditioning', 'pavlov', 'behaviorism', 'piaget', 'neurotransmitter'],
  English: [/\b(english|ela|lit(erature)?|lang)\b/i, 'metaphor', 'shakespeare', 'gatsby', 'macbeth', 'hamlet', 'symbolism', 'protagonist', 'rhetorical', 'poem', 'novel', 'imagery', 'narrator'],
  Spanish: [/\bspanish|espa[nñ]ol\b/i, 'conjug(ate|a\\b|ation).{0,40}(ar|er|ir)\\b', 'estar\\b', 'vocabulario', 'pret[eé]rito', 'escribe', 'pregunta', 'ustedes'],
  French: [/\bfrench|fran[cç]ais\b/i, 'pass[eé] compos[eé]', 'vocabulaire', '[eê]tre\\b', 'r[eé]pondez', 'aujourd'],
  'Computer Science': [/\b(cs|comp ?sci|computer science|coding|programming)\b/i, 'algorithm', 'python', 'java\\b', 'recursi', 'for loop', 'boolean', 'binary search', 'pseudocode'] };
const SUBJECT_TEST = Object.fromEntries(Object.entries(SUBJECT_HINTS).map(([k, [name, ...w]]) => [k, { name, words: w.map(x => new RegExp('(?<![\\p{L}])' + x, 'iu')) }]));
// Broad class names that cover several subjects.
const BROAD = [[/\bscience\b/i, ['Chemistry', 'Biology', 'Physics']], [/\bmath\w*\b/i, ['Algebra', 'Geometry', 'Calculus', 'Statistics']], [/\b(history|social studies)\b/i, ['US History', 'World History', 'Government', 'Economics']], [/\b(language arts|writing|reading|composition)\b/i, ['English']]];
const covers = (name, subject) => { const own = Object.keys(SUBJECT_TEST).filter(k => SUBJECT_TEST[k].name.test(name)); if (own.includes('US History') && subject === 'World History') return 0; return own.includes(subject) ? 2 : BROAD.some(([r, list]) => r.test(name) && list.includes(subject)) ? 1 : 0; };
const PLAIN_WORDS = /^(chapter|question|questions|worksheet|answer|answers|homework|assignment|section|explain|describe|following|complete|student|students|teacher|because|before|between|should|example|review|number|points|period|january|february|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday)$/;
const bigWords = t => new Set((t.toLowerCase().match(/\p{L}{6,}/gu) || []).filter(w => !PLAIN_WORDS.test(w)));

// The class this belongs to: one of the student's own if it fits, a new one if the subject is clear, or null.
function guessClass(title, text, mine) {
  const body = text.slice(0, 20000), all = title + '\n' + body, named = mine.filter(c => c.name.length > 2 && new RegExp(`(?<![\\p{L}\\d])${c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'iu').test(title + '\n' + body.slice(0, 600))).sort((a, b) => b.name.length - a.name.length)[0];
  if (named) return { name: named.name };
  const rank = Object.entries(SUBJECT_TEST).map(([k, t]) => [k, (t.name.test(title) ? 4 : t.name.test(body.slice(0, 300)) ? 2 : 0) + t.words.reduce((n, w) => n + (w.test(title) ? 2 : w.test(body) ? 1 : 0), 0)]).sort((a, b) => b[1] - a[1]), [subject, score] = rank[0], sure = score >= 2 && score > rank[1][1];
  if (score >= 2) for (const [k, s] of rank.filter(r => r[1] === score || r[1] >= 2)) { const fit = mine.map(c => [c, covers(c.name, k)]).filter(x => x[1]).sort((a, b) => b[1] - a[1])[0]; if (fit && (s === score || !sure)) return { name: fit[0].name }; if (sure) break; }
  // Words this shares with only one class's earlier work.
  const words = bigWords(all), seen = mine.map(c => [c, bigWords(items().filter(i => i.courseId === c.id).map(i => i.title + '\n' + material(i).slice(0, 4000)).join('\n'))]);
  const near = seen.map(([c, w]) => [c, [...words].filter(x => w.has(x) && !seen.some(([d, v]) => d !== c && v.has(x))).length]).sort((a, b) => b[1] - a[1])[0];
  if (near?.[1] >= 5 && !sure) return { name: near[0].name };
  return sure ? { name: subject, fresh: true } : null;
}
function guessKind(title, text, files = []) {
  const head = title + '\n' + text.slice(0, 400), has = r => r.test(title) || r.test(head.split('\n').slice(0, 5).join('\n'));
  if (/\b(essay|paper|report|thesis)\b/i.test(title)) return 'essay'; if (/\b(project|presentation|poster)\b/i.test(title)) return 'project';
  if (/\bquiz\b/i.test(title)) return 'quiz'; if (/\b(test|exam|midterm|finals?)\b/i.test(title) && !/\b(test|exam) (review|corrections?|notes)\b/i.test(title)) return 'test';
  if (/\b(worksheet|homework|hw|problems?|packet|lab)\b/i.test(title)) return 'work';
  if (files.some(f => /\.pptx$/i.test(f.name)) || /\b(slides?|lecture|notes|study guide)\b/i.test(title)) return 'notes';
  if (text.length > 60000 || /\b(textbook|novel)\b/i.test(title)) return 'book';
  if (has(/\b(write|draft) (an? )?([\w-]+ ){0,3}essay\b/i)) return 'essay'; if (has(/\bquiz\b/i)) return 'quiz'; if (questions(text.slice(0, 20000)).length > 1 || has(/\b(worksheet|homework|assignment|due)\b/i)) return 'work';
  if (/\bchapter\b/i.test(title) && !/\bread\b/i.test(title) && text) return 'book';
  return text.length > 3000 && files.length ? 'notes' : 'work';
}
// Finds a date in something short, like "chem quiz friday", and gives back the words without it.
function quickDate(t, now = new Date()) {
  const lead = '(?:\\s*[,-]?\\s*\\b(?:is\\s+)?(?:due|by|on|for|before)\\b(?:\\s+(?:on|by))?)?\\s*:?\\s*', day = n => { const d = new Date(now); d.setHours(23, 59, 0, 0); d.setDate(d.getDate() + n); return +d; };
  const cut = m => t.replace(m[0], ' ').replace(/\s+/g, ' ').trim(), find = r => t.match(new RegExp(lead.replace(')?\\s*:?', ')\\s*:?') + r, 'i')) || t.match(new RegExp(lead + r, 'i')); let m;
  if ((m = find('\\b(day after tomorrow)\\b'))) return { at: day(2), rest: cut(m) };
  if ((m = find('\\b(today|tonight)\\b'))) return { at: day(0), rest: cut(m) };
  if ((m = find('\\b(tomorrow|tmrw?|tmr)\\b'))) return { at: day(1), rest: cut(m) };
  if ((m = find('\\bin (\\d{1,2}|a) (day|week)s?\\b'))) return { at: day((m[1] === 'a' ? 1 : +m[1]) * (/week/i.test(m[2]) ? 7 : 1)), rest: cut(m) };
  if ((m = find('\\b(next |this )?(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(day|sday|nesday|rsday|urday)?\\b'))) {
    const want = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(m[2].slice(0, 3).toLowerCase()), n = (want - now.getDay() + 7) % 7 || 7; return { at: day(n + (/next/i.test(m[1] || '') && now.getDay() + n < 7 ? 7 : 0)), rest: cut(m) };
  }
  if ((m = find('\\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*20\\d{2})?\\b') || t.match(/\s*\b(?:due|by|on)\s+\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i) || t.match(/\s+\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s*$/))) { const at = findDue('due ' + m[0].replace(/^[\s,:-]*(?:is\s+)?(?:(?:due|by|on|for|before)\s*)*:?\s*/i, ''), now); if (at) return { at, rest: cut(m) }; }
  return { at: null, rest: t };
}
// A heading from the text if there is a clear one, otherwise the file's name.
function guessTitle(text, name = '') {
  const file = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(), junk = !file || /^(img|image|photo|picture|pasted|pxl|dsc|scan|screenshot|document|untitled|download|file)\b|^[\d\s]+$/i.test(file);
  const head = text.split('\n').slice(0, 8).map(s => s.trim()).find(s => /\p{L}{3}/u.test(s) && s.length < 61 && /\s/.test(s) && !/^(name|date|period|class|teacher|due|directions|instructions|page)\b|_{3}|[.?!:;,]$|^\d+[.)]/i.test(s));
  const t = head || (junk ? text.split('\n').map(s => s.trim()).find(s => /\p{L}{3}/u.test(s))?.slice(0, 70) : '') || file; return t ? t[0].toUpperCase() + t.slice(1) : '';
}
