// Runs inside a Classroom page. Only reads what is on screen: it never clicks, types or submits.
// It relies on link addresses and visible words, not on Google's style names, which change often.
(async () => {
  const DOCS = 'https://docs.google.com';
  const DRIVE = 'https://drive.google.com';
  // Chrome slows timers in background tabs, so the add-on keeps time instead.
  const sleep = ms => chrome.runtime.sendMessage({ type: "wait", ms }).catch(() => new Promise(r => setTimeout(r, ms)));
  const visible = el => el.getClientRects().length > 0;
  const clean = s => (s || '').replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  const path = location.pathname.replace(/^\/u\/\d+/, '');
  const detail = path.match(/^\/c\/([^/]+)\/(a|m|sa|mc)\/([^/]+)/);
  const work = path.match(/^\/w\/([^/]+)/);
  const page = detail ? 'detail' : work ? 'classwork' : /^\/(h)?$/.test(path) ? 'home' : 'other';
  const links = () => [...document.querySelectorAll('a[href]')].filter(visible);
  const pathOf = a => { try { const u = new URL(a.href); return u.origin === location.origin ? u.pathname.replace(/^\/u\/\d+/, '') : ''; } catch { return ''; } };

  // Wait until the page stops changing.
  let before = -1, same = 0;
  for (let i = 0; i < 30 && same < 3; i++) {
    await sleep(400);
    if (page === 'classwork') scrollTo(0, document.body.scrollHeight);
    const size = document.body.innerText.length + links().length;
    same = size === before && size > 40 ? same + 1 : 0;
    before = size;
  }

  const who = [...document.querySelectorAll("a[aria-label*=\"@\"],button[aria-label*=\"@\"]")].map(a => a.getAttribute("aria-label").match(/[\w.+-]+@[\w.-]+\w/)?.[0]).find(Boolean) || "";
  const out = { page, account: who, url: location.href, courses: [], items: [], detail: null };

  if (page === 'home') {
    const found = new Map();
    for (const a of links()) {
      const m = pathOf(a).match(/^\/c\/([^/]+)\/?$/);
      if (!m) continue;
      const heading = a.querySelector('h1,h2,h3,[role=heading]') || a.querySelector('div') || a;
      const name = clean(heading.innerText || a.getAttribute('aria-label')).split('\n')[0];
      if (name && !found.has(m[1])) found.set(m[1], name);
    }
    out.courses = [...found].map(([id, name]) => ({ id, name }));
  }

  if (page === 'classwork') {
    const found = new Map();
    for (const a of links()) {
      const m = pathOf(a).match(/^\/c\/([^/]+)\/(a|m|sa|mc)\/([^/]+)/);
      if (m) found.set(m[3], { id: m[3], kind: m[2], sig: clean((a.closest("li") || a).innerText) });
    }
    // Closed rows have no link, but carry the item's number. The address uses that number in base64.
    for (const el of document.querySelectorAll('[data-stream-item-id]')) {
      if (!visible(el)) continue;
      const raw = el.getAttribute('data-stream-item-id');
      const id = /^\d+$/.test(raw) ? btoa(raw).replace(/=+$/, '') : raw;
      if (![...found.keys()].some(k => k.replace(/=+$/, '') === id)) found.set(id, { id, kind: "", sig: clean(el.innerText) });
    }
    out.items = [...found.values()];
  }

  if (page === 'detail') {
    const heads = [...document.querySelectorAll('h1,[role=heading][aria-level="1"]')].filter(visible);
    const head = heads.filter(h => !h.closest('header,nav,[role=banner],[role=navigation]')).pop();
    if (head) {
      const title = clean(head.innerText).split('\n')[0];
      let box = head;
      const main = head.closest('main,[role=main]');
      while (box.parentElement && box.parentElement !== document.body && box !== main) box = box.parentElement;
      const all = clean(box.innerText);
      const due = (all.match(/^(?:Due|Due date)[: ]+(.+)$/mi) || [])[1] || '';
      let body = all.slice(all.indexOf(title) + title.length);
      const end = body.search(/^(Class comments|Private comments|Your work|Add class comment.*|Add private comment.*|Add comment.*|Mark as done)$/mi);
      if (end >= 0) body = body.slice(0, end);
      const files = new Map();
      for (const a of box.querySelectorAll('a[href]')) {
        if (!visible(a)) continue;
        const href = a.href;
        let m, f = null;
        if (href.startsWith(DOCS) && (m = href.match(/\/(document|presentation|spreadsheets|forms)\/(?:u\/\d+\/)?d\/(?:e\/)?([\w-]+)/))) f = { type: m[1], id: m[2] };
        else if (href.startsWith(DRIVE) && (m = href.match(/\/file\/(?:u\/\d+\/)?d\/([\w-]+)|[?&]id=([\w-]+)/))) f = { type: 'file', id: m[1] || m[2] };
        else if (/^https?:/.test(href) && new URL(href).origin !== location.origin && !/^(accounts|support|policies|myaccount)\.google\./.test(new URL(href).hostname)) f = { type: 'link', id: href };
        if (!f) continue;
        const name = clean(a.getAttribute('aria-label') || a.title || a.innerText).split('\n')[0].replace(/^Attachment:\s*/i, '').replace(/^Google (Docs|Slides|Sheets|Forms):\s*/i, '');
        if (!files.has(f.id) || (!files.get(f.id).name && name)) files.set(f.id, { ...f, name: name || 'Untitled', url: href });
      }
      const names = new Set([...files.values()].map(f => f.name));
      for (const a of box.querySelectorAll('a[href]')) if (visible(a)) clean(a.innerText).split('\n').forEach(l => names.add(l));
      const text = body.split('\n').filter(l => l && !names.has(l) &&
        !/^(Due\b.*|No due date|\d+ points?|Google (Docs|Slides|Sheets|Forms)|PDF|Microsoft \w+|more_vert|Instructions|Student work|Assigned|Turned in|Missing)$/i.test(l)).join('\n');
      out.detail = { courseId: detail[1], kind: detail[2], id: detail[3], title, due, text, files: [...files.values()] };
    }
  }

  // Counts only, no class content. Used by "Copy problem report".
  out.report = { page, path: path.replace(/[\w-]{8,}/g, 'ID'), links: links().length, h1: document.querySelectorAll('h1').length,
    itemRows: document.querySelectorAll('[data-stream-item-id]').length, courses: out.courses.length, items: out.items.length,
    detail: !!out.detail, due: !!out.detail?.due, files: out.detail?.files.map(f => f.type) || [] };
  return out;
})();
