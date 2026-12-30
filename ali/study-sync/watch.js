// Tells the extension when you open or move around Google Classroom.
(() => {
  let last = '';
  const check = () => {
    if (location.href === last) return;
    last = location.href;
    try { chrome.runtime.sendMessage({ type: 'opened', url: last }).catch(() => {}); } catch { clearInterval(timer); }
  };
  const timer = setInterval(check, 1500);
  check();
})();
