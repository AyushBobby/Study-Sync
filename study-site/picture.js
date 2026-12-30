// Diagrams: ask for one in plain words, then change it by asking again. Drawn as SVG, so it stays sharp and can be saved.
Object.assign(ICONS, {
  cloud: '<path class="b" d="M14 37a9 9 0 0 1-1-18 12 12 0 0 1 23-1 9.500 9.500 0 0 1-1 19z"/>', rain: '<path class="b" d="M14 29a8 8 0 0 1-1-16 11 11 0 0 1 21-1 8.500 8.500 0 0 1 0 17z"/><path d="M15 35l-3 7M24 35l-3 7M33 35l-3 7"/>', mountain: '<path class="g" d="M3 40L18 13l8 13 5-7 14 21z"/><path d="M13 22l5 3 4-4"/>', gear: '<path class="o" d="M21 5h6l1 6 4 2 5-3 4 5-4 4 1 5 6 2-1 6-6 0-3 4 2 6-5 3-4-5h-5l-4 5-5-3 2-6-3-4-6 0-1-6 6-2 1-5-4-4 4-5 5 3 4-2z"/><circle cx="24" cy="25" r="6" fill="#fff"/>',
  coin: '<circle class="y" cx="24" cy="24" r="18"/><path d="M30 17c-3-4-12-3-12 2 0 6 12 4 12 10 0 5-9 6-13 2M24 11v26"/>', flag: '<path class="o" d="M12 8c8-5 14 5 25 0v19c-11 5-17-5-25 0z"/><path d="M12 5v38"/>', paper: '<path class="b" d="M11 5h18l9 9v29H11z"/><path d="M29 5v9h9M17 22h14M17 29h14M17 36h8"/>', rocket: '<path class="o" d="M24 4c9 7 10 18 7 29H17C14 22 15 11 24 4z"/><circle cx="24" cy="18" r="4" fill="#fff"/><path d="M16 24l-7 9 8 0M32 24l7 9-8 0M21 38v5M27 38v5"/>', brain: '<path class="o" d="M23 9c-7-6-15 1-12 7-7 3-6 13 1 15-1 8 8 11 11 6zM25 9c7-6 15 1 12 7 7 3 6 13-1 15 1 8-8 11-11 6z"/><path d="M17 19c3 0 4 2 4 5M31 19c-3 0-4 2-4 5"/>' });
const PKINDS = { steps: 'things that happen in order', cycle: 'a process that repeats', web: 'one main idea with parts around it', timeline: 'events with dates', compare: 'two things side by side' };
const PCOLOR = { y: '#fbe98a', g: '#c8f0d8', b: '#cfe6fb', o: '#ffb27a' }, PBACK = { steps: '#cfe6fb', cycle: '#c8f0d8', web: '#fbe98a', timeline: '#ffd3c4', compare: '#cfe6fb' };

function drawPicture(d, W = 900) {
  const kind = d.kind, boxes = d.boxes, N = boxes.length, ink = '#1a1a1a', small = W < 560, LS = small ? 14 : 17, NS = small ? 12 : 14, sans = 'Figtree, Segoe UI, Arial, sans-serif';
  const wrap = (s, w, size, max) => { const per = Math.max(6, Math.floor(w / (size * .53))), out = ['']; for (const x of String(s || '').split(/\s+/)) { if (out.at(-1) && (out.at(-1) + ' ' + x).length > per) out.push(''); out[out.length - 1] = (out.at(-1) + ' ' + x).trim(); } if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].slice(0, per - 1) + '…'; } return out.filter(Boolean).map(l => l.length > per + 3 ? l.slice(0, per + 1) + '…' : l); };
  const text = (lines, x, y, size, a = {}) => sv('text', { x, y, 'font-size': size, 'text-anchor': 'middle', fill: ink, 'font-family': sans, ...a }, ...lines.map((l, n) => sv('tspan', { x, dy: n ? size * 1.25 : 0 }, l)));
  let when = .25; const show = (g, gap = .3) => { g.setAttribute('class', 'dg'); g.setAttribute('style', `--at:${when.toFixed(2)}s`); when += gap; return g; };
  const art = (name, x, y, size) => { const g = sv('g', { transform: `translate(${x - size / 2} ${y}) scale(${size / 48})`, fill: 'none', stroke: ink, 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }); g.innerHTML = ICONS[name].replace(/class="([ygbo])"/g, (_, c) => `fill="${PCOLOR[c]}"`); return g; };
  const pill = (t, x, y, size = NS) => { const w = t.length * size * .56 + 22; return [sv('rect', { x: x - w / 2, y: y - size * .95, width: w, height: size * 1.9, rx: size, fill: ink }), text([t], x, y + size * .35, size, { fill: '#fff', 'font-weight': 600 })]; };
  const tl = wrap(d.title, W - 60, small ? 25 : 34, 2), th = small ? 25 : 34, top = 30 + tl.length * th * 1.2, IC = small ? 38 : 50, ordered = kind === 'steps' || kind === 'cycle';
  const round = kind === 'cycle' || kind === 'web', cols = W >= 800 && N !== 4 ? 3 : W >= 520 ? 2 : 1, wideLine = W >= 700;
  const cw = round ? W * (N > 6 ? .235 : small ? .31 : W < 760 ? .295 : .25) : kind === 'steps' ? Math.min(cols === 1 ? W - 70 : 260, (W - 60 - (cols - 1) * 56) / cols) : wideLine ? W * .38 : W - 110;
  const parts = boxes.map(b => ({ b, l: wrap(b.label, cw - 20, LS, 2), m: wrap(b.note, cw - 22, NS, 3), ic: ICONS[b.icon] })), size = q => 14 + (q.b.when ? NS + 8 : 0) + (q.ic ? IC + 6 : 6) + q.l.length * LS * 1.25 + q.m.length * NS * 1.3 + 12, ch = Math.max(...parts.map(size));
  const node = (q, x, y, n) => {
    let t = y - size(q) / 2 + 14 + (q.b.when ? NS + 8 : 0); const g = sv('g', {}, sv('rect', { x: x - cw / 2, y: y - ch / 2, width: cw, height: ch, rx: 16, fill: '#fff', stroke: ink, 'stroke-width': 2 }));
    if (q.ic) { g.append(art(q.b.icon, x, t, IC)); t += IC + 6; } else t += 6;
    g.append(text(q.l, x, t + LS * .85, LS, { 'font-weight': 700 })); t += q.l.length * LS * 1.25; if (q.m.length) g.append(text(q.m, x, t + NS, NS));
    if (ordered) g.append(sv('circle', { cx: x - cw / 2 + 6, cy: y - ch / 2 + 6, r: 13, fill: ink }), text([String(n + 1)], x - cw / 2 + 6, y - ch / 2 + 11, 14, { fill: '#fff', 'font-weight': 700 }));
    if (q.b.when) g.append(...pill(String(q.b.when).slice(0, 18), x, y - ch / 2 + 2)); return g;
  };
  const back = [], front = [], arrow = (path, a = {}) => sv('path', { d: path, fill: 'none', stroke: ink, 'stroke-width': 2.5, 'stroke-linecap': 'round', 'marker-end': 'url(#arrow)', ...a });
  const edge = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(dx ? (cw / 2 + 8) / Math.abs(dx) : 9, dy ? (ch / 2 + 8) / Math.abs(dy) : 9); return [a[0] + dx * t, a[1] + dy * t]; };
  const pos = []; let H;
  if (kind === 'compare') {
    const hw = (W - 52) / 2, two = [W / 2 - hw / 2 - 6, W / 2 + hw / 2 + 6]; let y = top + 8; const hh = small ? 92 : 112;
    two.forEach((x, s) => { const name = wrap(s ? d.right : d.left, hw - 20, LS + 3, 1), ic = s ? d.rightIcon : d.leftIcon, g = sv('g', {}, sv('rect', { x: x - hw / 2, y, width: hw, height: hh, rx: 16, fill: s ? '#ffd3c4' : '#c8f0d8', stroke: ink, 'stroke-width': 2 })); if (ICONS[ic]) g.append(art(ic, x, y + 10, IC)); g.append(text(name, x, y + hh - 16, LS + 3, { 'font-weight': 700 })); front.push(show(g)); });
    y += hh + 26;
    for (const b of boxes) {
      const a = wrap(b.a, hw - 26, NS + 1, 3), c = wrap(b.b, hw - 26, NS + 1, 3), h = Math.max(a.length, c.length) * (NS + 1) * 1.3 + 34, g = sv('g', {}, sv('rect', { x: 20, y, width: W - 40, height: h, rx: 14, fill: '#fff', stroke: ink, 'stroke-width': 2 }), sv('line', { x1: W / 2, y1: y + 14, x2: W / 2, y2: y + h, stroke: ink, 'stroke-width': 1.5, 'stroke-dasharray': '4 5' }));
      [a, c].forEach((l, s) => g.append(text(l, two[s], y + 26 + (h - 34 - l.length * (NS + 1) * 1.3) / 2 + NS, NS + 1))); g.append(...pill(String(b.label).slice(0, 26), W / 2, y)); front.push(show(g, .45)); y += h + 24;
    }
    H = y + 4;
  } else if (kind === 'timeline') {
    const gap = wideLine ? Math.max(ch * .62, ch / 2 + 22) : ch + 30, x0 = wideLine ? W / 2 : 40; boxes.forEach((_, n) => pos.push([wideLine ? W / 2 + (n % 2 ? 1 : -1) * (cw / 2 + 34) : 66 + cw / 2, top + ch / 2 + 16 + n * gap]));
    H = pos.at(-1)[1] + ch / 2 + 30; back.push(sv('line', { x1: x0, y1: pos[0][1], x2: x0, y2: pos.at(-1)[1], stroke: ink, 'stroke-width': 3 }));
    parts.forEach((q, n) => { const [x, y] = pos[n], g = sv('g', {}, sv('line', { x1: x0, y1: y, x2: x + (x > x0 ? -cw / 2 : cw / 2), y2: y, stroke: ink, 'stroke-width': 2 }), sv('circle', { cx: x0, cy: y, r: 9, fill: PCOLOR.o, stroke: ink, 'stroke-width': 2.5 }), node(q, x, y, n)); front.push(show(g, .5)); });
  } else if (kind === 'steps') {
    const gx = cols > 1 ? (W - 60 - cw * cols) / (cols - 1) : 0, gx2 = Math.min(gx, 90), left = (W - cw * cols - gx2 * (cols - 1)) / 2 + cw / 2;
    boxes.forEach((_, n) => { const r = Math.floor(n / cols), c = n % cols; pos.push([left + (r % 2 ? cols - 1 - c : c) * (cw + gx2), top + 14 + ch / 2 + r * (ch + 52)]); }); H = Math.max(...pos.map(q => q[1])) + ch / 2 + 30;
    parts.forEach((q, n) => { if (n) { const a = edge(pos[n - 1], pos[n]), b = edge(pos[n], pos[n - 1]); front.push(show(arrow(`M${a}L${b}`), .15)); } front.push(show(node(q, ...pos[n], n), .35)); });
  } else {
    // Cards sit around an oval that grows until nothing touches.
    const rx = W / 2 - cw / 2 - 22, hubW = W * (small ? .3 : .26), hub = wrap(d.title, hubW - 26, LS, 3), hubH = 40 + hub.length * LS * 1.25; let ry = Math.max(rx * .55, kind === 'cycle' ? ch * 1.12 : 0), cy; const angle = n => -Math.PI / 2 + n * 2 * Math.PI / N, at = a => [W / 2 + Math.cos(a) * rx, Math.sin(a) * ry];
    const hits = () => boxes.some((_, i) => { const p = at(angle(i)); if (kind === 'web' && Math.abs(p[0] - W / 2) < (cw + hubW) / 2 + 12 && Math.abs(p[1]) < (ch + hubH) / 2 + 22) return true; return boxes.some((_, j) => { if (j <= i) return false; const q = at(angle(j)); return Math.abs(p[0] - q[0]) < cw + 12 && Math.abs(p[1] - q[1]) < ch + 34; }); });
    while (hits() && ry < 1500) ry += 8; boxes.forEach((_, n) => pos.push(at(angle(n)))); cy = top + 14 + ch / 2 - Math.min(...pos.map(q => q[1])); pos.forEach(q => { q[1] += cy; }); H = Math.max(...pos.map(q => q[1])) + ch / 2 + 28;
    if (kind === 'web') {
      const g = sv('g', {}, sv('rect', { x: W / 2 - hubW / 2, y: cy - hubH / 2, width: hubW, height: hubH, rx: hubH / 2, fill: ink }), text(hub, W / 2, cy - (hub.length - 1) * LS * .625 + LS * .35, LS, { fill: '#fff', 'font-weight': 700 })); g.dataset.hub = 1; const first = show(g);
      parts.forEach((q, n) => { back.push(show(sv('line', { x1: W / 2, y1: cy, x2: pos[n][0], y2: pos[n][1], stroke: ink, 'stroke-width': 2.5 }), .1)); front.push(show(node(q, ...pos[n], n), .3)); }); front.push(first);
    } else parts.forEach((q, n) => {
      front.push(show(node(q, ...pos[n], n), .3)); const t = (n + 1) % N, inside = (x, y, k, m) => Math.abs(x - pos[k][0]) < cw / 2 + m && Math.abs(y - pos[k][1]) < ch / 2 + m, pts = [];
      for (let k = 0; k <= 60; k++) { const [x, y] = at(angle(n) + k / 60 * 2 * Math.PI / N), Y = y + cy; if (inside(x, Y, n, 7)) { pts.length = 0; continue; } if (inside(x, Y, t, 10)) break; pts.push(`${x.toFixed(1)} ${Y.toFixed(1)}`); }
      if (pts.length > 2) front.push(show(arrow('M' + pts.join('L')), .2));
    });
  }
  const names = boxes.map(b => kind === 'compare' ? `${b.label}: ${b.a}, ${b.b}` : [b.when, b.label].filter(Boolean).join(' ')).join('; ');
  return sv('svg', { viewBox: `0 0 ${W} ${Math.ceil(H)}`, width: W, height: Math.ceil(H), class: 'pic', role: 'img', 'aria-label': `${d.title}. ${kind === 'compare' ? `${d.left} and ${d.right}. ` : ''}${names}` }, sv('defs', {}, sv('marker', { id: 'arrow', viewBox: '0 0 10 10', refX: 7, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, sv('path', { d: 'M0 0L10 5L0 10z', fill: ink }))), sv('rect', { width: W, height: Math.ceil(H), rx: 22, fill: PBACK[kind] }), ...back, text(tl, W / 2, 24 + th * .85, th, { 'font-family': 'Newsreader, Georgia, serif' }), ...front);
}

const pictureShape = kind => S.obj(kind === 'compare' ? { title: S.str, left: S.str, leftIcon: S.pick(Object.keys(ICONS)), right: S.str, rightIcon: S.pick(Object.keys(ICONS)), boxes: S.arr(S.obj({ label: S.str, a: S.str, b: S.str }), 3, 6) } : { title: S.str, boxes: S.arr(S.obj({ ...(kind === 'timeline' ? { when: S.str } : {}), icon: S.pick(Object.keys(ICONS)), label: S.str, note: S.str }), 3, kind === "timeline" || kind === "steps" ? 7 : 6) });
const pictureRules = kind => `"title" is at most 6 words. ` + (kind === 'compare' ? '"left" and "right" name the two things. Give 3 to 6 rows that show real differences or similarities. In each row "label" is what is compared, in at most 3 words, and "a" and "b" are the facts for the left and right, each at most 10 words.' : `Give 3 to 6 boxes in the order they belong. "label" is at most 3 words, using the real term. "note" is at most 9 words and says something specific.${kind === 'timeline' ? ' "when" is the date or year.' : ''} "icon" is the closest picture.`);
const pickKind = async (ask, want) => want !== 'auto' ? want : (await think(`${ask}\n\nWhich diagram explains this best? ${Object.entries(PKINDS).map(([k, t]) => `"${k}" is for ${t}`).join('. ')}.`, { schema: S.obj({ kind: S.pick(Object.keys(PKINDS)) }) })).kind;
TOOLS.diagram = { name: 'Diagram', hint: 'Say what you want to see. It picks a layout, chooses pictures and draws it.', go: 'Draw it', focus: 'What should it show?' };
MAKE.diagram = async () => {
  const m = getMaterial(), d = await digest(m.text); note('Choosing the best layout'); const kind = await pickKind(about(m, d), $('picKind').value);
  note('Drawing it'); const r = await think(`${about(m, d)}Plan a clear diagram that teaches this. It is ${PKINDS[kind]}. ${pictureRules(kind)}`, { system: TEACH, schema: pictureShape(kind) });
  return { name: r.title || m.name, data: { ...r, kind }, after: basis(m, d) };
};
SHOW.diagram = r => {
  const box = el('div'), n = p('', 'soft'), ask = el('input', { type: 'text', placeholder: 'Make it a timeline, add a step, use simpler words' }), draw = () => box.replaceChildren(drawPicture(r.data, clamp($('result').clientWidth || 640, 400, 900)));
  const undo = btn('Undo change', () => { r.data = r.before; delete r.before; undo.hidden = true; keep(); draw(); }); undo.hidden = !r.before; n.setAttribute('aria-live', 'polite'); ask.setAttribute('aria-label', 'What to change'); draw();
  const change = () => { const c = ask.value.trim(); if (!c) return ask.focus(); return withAI(n, async () => {
    const now = JSON.stringify(r.data), kind = await pickKind(`A student has this diagram: ${now}\nThey ask for this change: ${c}\nKeep the kind "${r.data.kind}" unless the change needs another.`, 'auto');
    const v = await think(`This is a diagram: ${now}\n\nRedo it with this change: ${c}\nKeep everything else that still fits. ${pictureRules(kind)}`, { system: TEACH, schema: pictureShape(kind) }); r.before = r.data; r.data = { ...v, kind }; keep(); draw(); undo.hidden = false; ask.value = ''; }); };
  ask.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); change(); } };
  return [box, el('div', { className: 'askRow' }, ask, btn('Change it', change)), n, el('div', { className: 'actions' }, btn('Save as a picture', () => savePicture(drawPicture(r.data, 900), r.name)), undo)];
};
