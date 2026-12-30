// One focus block per local profile. The deadline survives sleep and refresh.
const sessions = (() => {
  const strip = $('blockStrip'), modal = $('blockModal');
  const current = () => data.block && data.items[data.block.id];
  const remaining = s => Math.max(0, s.end ? s.end - Date.now() : s.left);
  let alarm;
  function tick() {
    const s = data.block, clock = $('blockClock');
    if (!s || !clock) return;
    const seconds = Math.ceil(remaining(s) / 1000);
    clock.textContent = seconds ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : 'Time’s up';
    $('blockMeter').value = 1 - remaining(s) / s.total;
    if (!seconds) {
      $('blockToggle').hidden = true;
      clearInterval(alarm);
    }
  }
  function render() {
    clearInterval(alarm);
    const s = data.block, item = current();
    strip.hidden = !item || item.done || !data.courses[item.courseId]?.on;
    strip.replaceChildren();
    if (strip.hidden) return;
    const toggle = btn(s.end ? 'Pause' : 'Resume', () => {
      if (s.end) { s.left = remaining(s); s.end = null; }
      else s.end = Date.now() + s.left;
      save(); render(); $('blockToggle').focus();
    });
    toggle.id = 'blockToggle';
    strip.append(el('strong', {id:'blockClock', role:'timer'}), btn(item.title, () => go(item), 'blockLink'),
      toggle, btn('Finish', () => finish(item), 'main'),
      el('progress', {id:'blockMeter', max:1, ariaLabel:'Focus session progress'}));
    alarm = setInterval(tick, 500);
    tick();
  }
  function finish(item) {
    const s = data.block;
    const elapsed = Math.floor((s.total - remaining(s)) / 60000);
    const close = (done, log) => {
      modal.close();
      if (data.block !== s) return;
      if (log && elapsed > 0) {
        (data.blocks ||= []).push({id:item.id, at:Date.now(), minutes:elapsed});
        data.blocks = data.blocks.slice(-500);
      }
      delete data.block;
      if (done) setDone(item, true);
      else { save(); draw(); }
    };
    modal.replaceChildren(el('h2',{textContent:'How did it go?'}),
      p(item.title), p(elapsed ? span(elapsed) + ' of focus will be logged today.' : 'Under a minute. No time will be logged.', 'soft'),
      el('div',{className:'actions'},btn('Task complete',()=>close(true,true),'main'),
        btn('Keep working later',()=>close(false,true)),btn('Discard session',()=>close(false,false)),btn('Go back',()=>modal.close())));
    modal.showModal();
  }
  function start(item, minutes) {
    if (current() && !current().done && data.courses[current().courseId]?.on) {
      modal.close(); return finish(current());
    }
    const total = minutes * 60000;
    data.block = {id:item.id, total, left:total, end:Date.now()+total};
    modal.close(); save(); go(item);
  }
  function plan(only) {
    if (current() && !strip.hidden) return finish(current());
    const sorted = only ? [only] : tasks().filter(i=>!i.done).sort(smart);
    const budget = el('input',{type:'number', min:1,max:480,step:1,value:data.budget || 30, required:true});
    const list = el('div',{className:'planRows'}), summary = p('','soft');
    summary.setAttribute('aria-live','polite');
    function update() {
      list.replaceChildren();
      if (!budget.validity.valid) { summary.textContent='Choose 1 to 480 whole minutes.'; return; }
      let free = Number(budget.value), total = 0;
      for (const item of sorted) {
        const needed = minutesLeft(item), take = Math.min(free,needed);
        total += needed;
        if (!take) continue;
        free -= take;
        const label = take < needed ? ' · partial' : '';
        list.append(el('div',{},el('div',{},el('b',{textContent:item.title}),
          p(data.courses[item.courseId].name + ' · ' + span(take) + label, 'soft')),
          btn('Start',()=>{data.budget=+budget.value; start(item,take);},list.childElementCount?'':'main')));
      }
      const rest = total - Number(budget.value);
      summary.textContent = rest > 0 ? span(rest) + ' of estimated work falls outside this plan.' :
        free ? 'Everything fits with ' + span(free) + ' to spare.' : 'Everything fits your time.';
    }
    budget.oninput = update;
    modal.replaceChildren(el('h2',{textContent:only?'Focus on this task':'Plan a study session'}),
      el('label',{},'Minutes available',budget),list,summary,
      p('Start one block at a time. Deadlines stay the same.','soft'),btn('Cancel',()=>modal.close()));
    update(); modal.showModal(); budget.select();
  }
  function spotlight(item) {
    const logged = (data.blocks||[]).filter(x=>sameDay(x.at,Date.now())).reduce((a,x)=>a+x.minutes,0);
    const info = [data.courses[item.courseId].name, span(minutesLeft(item)), item.dueAt ? 'Due '+shortDay(item.dueAt) : 'Flexible'].join('  ·  ');
    const art = document.createElementNS('http://www.w3.org/2000/svg','svg');
    art.setAttribute('viewBox','0 0 380 300'); art.setAttribute('class','art blockFox'); art.setAttribute('aria-hidden','true');
    const use = document.createElementNS(art.namespaceURI,'use');
    use.setAttribute('href','#foxbooks'); art.append(use);
    return el('section',{className:'nextUp spotlight'},el('div',{},
      p('Up next' + (logged ? '   /   '+span(logged)+' focused today':''),'blockLabel'),
      el('h2',{textContent:item.title}),p(info),p(reason(item),'blockReason'),
      el('div',{className:'actions'},btn('Open task',()=>go(item),'main'),
      ...(!strip.hidden ? [] : [btn('Plan my time',()=>plan())]),
      btn('Mark as done',()=>setDone(item,true),'quiet'))),art);
  }
  return {plan, render, spotlight};
})();

// A local preview only. Never write hypothetical scores into the gradebook.
function previewGrades(g) {
  const box = $('gradePreview');
  box.hidden = !g || g.w <= 0 || g.w >= 100;
  if (box.hidden) return;
  const slider = $('trialScore');
  const showTrial = () => {
    const value = (g.now * g.w + Number(slider.value) * (100 - g.w)) / 100;
    $('trialSummary').textContent = 'With ' + slider.value + '% on the remaining ' +
      Number((100-g.w).toFixed(2)) + '%, your final grade would be ' + value.toFixed(2) + '%.';
  };
  slider.oninput = showTrial;
  showTrial();
}

// Allow pasted notes or two columns copied from a spreadsheet. Reject incomplete rows.
function parsePairs(text) {
  const cards = [], bad = [], seen = new Set();
  text.split(/\r?\n/).forEach((line,n) => {
    if (!line.trim()) return;
    const pos = line.includes('\t') ? line.indexOf('\t') : line.indexOf(':');
    const front = line.slice(0,pos).trim(), back = line.slice(pos+1).trim();
    if (pos < 1 || !front || !back) { bad.push(n+1); return; }
    const key = JSON.stringify([front,back]);
    if (!seen.has(key)) cards.push({front,back,next:0});
    seen.add(key);
  });
  return {cards,bad};
}
$('pasteDeck').onclick = async () => {
  const {cards,bad} = parsePairs($('deckLines').value);
  const status = $('deckNote');
  if (bad.length) { status.textContent = 'Check both sides on line ' + bad.join(', ') + '.'; return; }
  if (!cards.length || cards.length > 300) { status.textContent = 'Paste between 1 and 300 pairs.'; return; }
  const src = $('src').value;
  const r = {id:newId(), tool:'cards', at:Date.now(), courseId:courseOf(src),
    itemId:src.startsWith('item:') ? src.slice(5) : '', name:$('focus').value.trim() || cards[0].front.slice(0,64),
    data:{cards}, src};
  $('pasteDeck').disabled = true;
  (data.saved ||= []).unshift(r);
  try { await save(); }
  catch {
    data.saved = data.saved.filter(x=>x!==r);
    status.textContent = 'Could not save. Check browser storage and try again.';
    return;
  } finally { $('pasteDeck').disabled = false; }
  $('deckLines').value = ''; status.textContent = ''; $('bulkDeck').open = false;
  if (page === 'study' && tool === 'cards') { showRec(r); $('result').scrollIntoView({block:'start'}); }
};

// Export a one-time snapshot, with stable event identifiers and UTF-8 line folding.
function calendarText(list, now = Date.now()) {
  const stamp = ms => new Date(ms).toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
  const escapeText = value => String(value).replace(/[\\;,]/g,'\\$&').replace(/\r\n|\r|\n/g,'\\n');
  const encoder = new TextEncoder();
  const fold = line => {
    let bytes = 0, text = '';
    for (const char of line) {
      const size = encoder.encode(char).length;
      if (bytes + size > 75) { text += '\r\n '; bytes = 1; }
      text += char;
      bytes += size;
    }
    return text;
  };
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Study Sync//Planner//EN','CALSCALE:GREGORIAN'];
  for (const i of list) {
    lines.push('BEGIN:VEVENT','UID:'+encodeURIComponent(i.id)+'@study-sync.local',
      'DTSTAMP:'+stamp(now),'DTSTART:'+stamp(i.dueAt),'TRANSP:TRANSPARENT',
      'SUMMARY:'+escapeText('Due: '+i.title),'DESCRIPTION:'+escapeText(data.courses[i.courseId].name),'END:VEVENT');
  }
  return [...lines,'END:VCALENDAR',''].map(fold).join('\r\n');
}
$('calendarCopy').onclick = () => {
  const list = tasks().filter(i=>!i.done && i.dueAt >= Date.now()).sort(byDue);
  if (!list.length) return toast('No upcoming deadlines to export.');
  const url = URL.createObjectURL(new Blob([calendarText(list)],{type:'text/calendar;charset=utf-8'}));
  el('a',{href:url,download:'study-sync-deadlines.ics'}).click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
};
