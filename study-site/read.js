// Reads PDFs and other files into plain text.
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/';
// Fonts and letters that a PDF uses but does not carry inside it.
const PDF_LOOK = { cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/', cMapPacked: true, standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/standard_fonts/' };
const pdfLib = async () => { const lib = await import(PDFJS + "pdf.min.mjs"); lib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.mjs"; return lib; };
async function pdfText(buf, say = () => {}) {
  const lib = await pdfLib();
  const doc = await lib.getDocument({ data: buf, isEvalSupported: false }).promise; let out = '';
  const total = Math.min(doc.numPages, 1500), pages = [];
  // Eight pages at a time, so a thousand pages do not take long.
  for (let n = 1; n <= total; n += 8) { pages.push(...await Promise.all(Array.from({ length: Math.min(8, total - n + 1) }, async (_, k) => { const pg = await doc.getPage(n + k), t = (await pg.getTextContent()).items.map(t => t.str + (t.hasEOL ? '\n' : '')).join(''); pg.cleanup(); return t; }))); if (total > 40) say(`Reading page ${Math.min(n + 7, total)} of ${total}`); }
  out = pages.join('\n\f'); return /\S/.test(out) ? out.trimEnd() : ""; // an empty first page still counts, so page numbers stay right
}
async function readAny(buf, say) {
  try {
    const r = await fileToText(buf);
    if (r.status !== 'pdf') return r;
    const text = await pdfText(buf, say); return text ? { status: 'read', text } : { status: 'scan' };
  } catch { return { status: 'unsupported' }; }
}

// Reads the words in a picture, on this computer. The reader downloads once, the first time it is used.
let ocrJob = null, ocrNote = () => {};
function ocr() {
  return ocrJob ||= (async () => {
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; s.integrity = 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F'; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => no(new Error('reader')); document.head.append(s); });
    return Tesseract.createWorker('eng', 1, { logger: m => { if (m.status === 'recognizing text') ocrNote(m.progress); } });
  })().catch(e => { ocrJob = null; throw e; });
}
const toCanvas = async blob => { const b = await createImageBitmap(blob), k = Math.min(1, 2200 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return c; };
const isPhoto = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name || '');
// Several pictures become one file with a page for each.
async function readPhotos(blobs, say = () => {}) {
  const pages = [], photos = [];
  try {
    const w = await (say('Getting the picture reader ready'), ocr());
    for (const [n, b] of blobs.entries()) {
      ocrNote = x => say(`Reading picture ${n + 1} of ${blobs.length}: ${Math.round(x * 100)}%`);
      const c = b instanceof HTMLCanvasElement ? b : await toCanvas(b); photos.push(await new Promise(ok => c.toBlob(ok, 'image/jpeg', .8)));
      pages.push((await w.recognize(c)).data.text.trim());
    }
  } catch (e) { console.warn(e); return { status: e.message === 'reader' ? 'offline' : 'badphoto', photos }; } finally { ocrNote = () => {}; }
  const text = pages.join("\n\f").trimEnd(); return text.replace(/\s/g, '').length > 3 ? { status: 'read', text, photos, fromPhoto: true } : { status: 'blank', photos };
}
async function readScan(buf, say) {
  const doc = await (await pdfLib()).getDocument({ data: buf, isEvalSupported: false }).promise, pages = [];
  for (let n = 1; n <= Math.min(doc.numPages, 20); n++) { const pg = await doc.getPage(n), v = pg.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; pages.push(c); }
  const r = await readPhotos(pages, say); delete r.photos; return r;
}
async function readFile(f, say = () => {}) {
  if (isPhoto(f)) return readPhotos([f], say);
  const buf = await f.arrayBuffer(), r = await readAny(buf.slice(0), say); return r.status === 'scan' ? readScan(buf, say) : r;
}
