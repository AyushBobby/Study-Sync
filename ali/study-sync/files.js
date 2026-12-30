// Turns a file into plain text. Works in the background and in the dashboard.
const unxml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');

async function unzip(buf, want) {
  const v = new DataView(buf), out = {};
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Not a valid Office file');
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const n = v.getUint16(p + 28, true), x = v.getUint16(p + 30, true), c = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, n));
    if (want.test(name)) {
      const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
      const blob = new Blob([new Uint8Array(buf, start, size)]);
      out[name] = await (method === 8 ? new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))) : new Response(blob)).text();
    }
    p += 46 + n + x + c;
  }
  return out;
}
const paragraphs = (xml, ns) => xml.split(`</${ns}:p>`)
  .map(p => unxml([...p.matchAll(new RegExp(`<${ns}:t(?: [^>]*)?>([^<]*)</${ns}:t>`, 'g'))].map(m => m[1]).join(''))).filter(s => s.trim()).join('\n');

async function fileToText(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return { status: 'pdf' };
  if (b[0] === 0x50 && b[1] === 0x4b) {
    const parts = await unzip(buf, /^(word\/document|ppt\/slides\/slide\d+)\.xml$/);
    if (parts['word/document.xml']) return { status: 'read', text: paragraphs(parts['word/document.xml'], 'w') };
    const num = s => +s.match(/(\d+)\.xml/)[1];
    const slides = Object.keys(parts).filter(k => k.startsWith('ppt/')).sort((a, z) => num(a) - num(z));
    if (slides.length) return { status: 'read', text: slides.map(k => `Slide ${num(k)}\n${paragraphs(parts[k], 'a')}`).join('\n\n') };
    return { status: 'unsupported' };
  }
  if (b.slice(0, 4000).includes(0)) return { status: 'unsupported' };
  const text = new TextDecoder().decode(b).replace(/^\ufeff/, '');
  if (/^\s*<(!doctype|html)/i.test(text)) return { status: 'blocked' };
  return { status: 'read', text: text.trim() };
}
