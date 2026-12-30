// Local practice, sharing and weekly planning. No model or network needed.
const reviewHub = (() => {
  const box = el('dialog',{id:'reviewHub',ariaLabel:'Study Sync tools'});
  document.body.append(box);
  if (location.protocol === 'file:') $('portableHint').hidden = false;
  const heading = text => el('h2',{textContent:text});
  const label = text => el('span',{className:'rhTag',textContent:text});
  const actions = (...kids) => el('div',{className:'actions'},...kids);
  function panel(title, ...kids) {
    box.replaceChildren(el('div',{className:'rhHeader'},heading(title),btn('Close',()=>box.close())), ...kids);
    if (!box.open) box.showModal();
    box.scrollTop = 0;
  }
  function week() {
    const now = Date.now(), today = dayOf(now), open = tasks().filter(i=>!i.done);
    const log = data.blocks || [];
    const days = Array.from({length:7},(_,k)=>addDays(today,k-6));
    const activity = days.map(d=>log.filter(x=>sameDay(x.at,d)).reduce((n,x)=>n+x.minutes,0));
    const total = activity.reduce((a,b)=>a+b,0);
    const chart = el('div',{className:'rhChart'},...days.map((d,n)=>{
      const min = activity[n];
      const col = el('i');
      col.style.height = Math.max(3, Math.round(min/Math.max(1,...activity)*74))+'px';
      return el('div', {title:shortDay(d)+' · '+span(min)},el('b',{textContent:min}),col,
        el('small',{textContent:new Date(d).toLocaleDateString([],{weekday:'short'})}));
    }));
    const duration = el('select',{ariaLabel:'Catch-up period'},...[1,3,7,14,30].map(n=>
      el('option',{value:n,textContent:'Last '+n+(n===1?' day':' days')})));
    duration.value='7';
    const results=el('div',{className:'rhList'});
    const refresh=()=>{
      const since=addDays(today,1-Number(duration.value));
      const overdue=open.filter(i=>i.dueAt && i.dueAt<now && i.dueAt>=since).sort(byDue);
      const soon=open.filter(i=>i.dueAt>=now && i.dueAt<addDays(today,7)).sort(byDue);
      const group=(name,list,empty)=>el('section',{},el('h3',{textContent:name+' · '+list.length}),
        ...(list.length ? list.map(i=>btn(i.title+' · '+shortDay(i.dueAt)+' · '+span(minutesLeft(i)),
          ()=>{box.close();go(i);},'rhRow')):[p(empty,'soft')]));
      const forecast = el('div',{className:'rhForecast'});
      const load = open.map(i=>({minutes:minutesLeft(i),days:studyPlan(i)}));
      for(let k=0;k<7;k++){
        const day=addDays(today,k);
        const min=Math.round(load.reduce((sum,t)=>sum+(t.days.includes(day)?t.minutes/t.days.length:0),0));
        const date=btn('',()=>{box.close();picked=null;pickDay(day);show('calendar');});
        date.append(el('span',{textContent:k?DAYS[new Date(day).getDay()]:'Today'}),
          el('b',{textContent:min+'m'}));
        date.ariaLabel=shortDay(day)+' · '+span(min)+(min>perDay()?' · over budget':'');
        if(min>perDay())date.className='rhOver';
        forecast.append(date);
      }
      const estimate=soon.reduce((n,i)=>n+minutesLeft(i),0);
      results.replaceChildren(el('h3',{textContent:'Suggested study minutes'}),forecast,
        p('Based on dated work. Underlined days exceed your daily goal of '+span(perDay())+'.','soft'),
        group('Missed deadlines',overdue,'No open tasks were due in that period.'),
        group('Next seven days',soon,'No upcoming deadlines this week.'),
        p('Estimated upcoming work · '+span(estimate),'soft'));
    };
    duration.onchange=refresh; refresh();
    panel('My week',label('Focus minutes · last 7 days'),heading(span(total)),chart,
      el('div',{className:'rhHeader'},heading('Catch me up'),duration),results,
      actions(...(open.length && $('blockStrip').hidden?[btn('Plan my time',()=>{box.close();sessions.plan();},'main')]:[]),
        btn('All tasks',()=>{box.close();picked=null;show('todo');})));
  }
  const mix=arr=>{
    const out=[...arr];
    for(let n=out.length-1;n>0;n--){
      const j=Math.floor(Math.random()*(n+1));
      [out[n],out[j]]=[out[j],out[n]];
    }
    return out;
  };
  function practice(r, pool=r.data.cards) {
    const cards=mix(pool).sort((a,b)=>Number(a.next>Date.now())-Number(b.next>Date.now())).slice(0,10);
    const missed=[], answers=[...new Set(r.data.cards.map(c=>c.back))];
    let index=0;
    function next() {
      if(index===cards.length) {
        const right=cards.length-missed.length;
        panel('Round complete',label(r.name),heading(right+' of '+cards.length+' correct'),
          p(missed.length?'Review these pairs, then retry just the ones you missed.':'All correct. Your review dates have been updated.'),
          ...missed.map(c=>el('p',{},el('b',{textContent:c.front}),' — '+c.back)),
          actions(...(missed.length?[btn('Retry missed',()=>practice(r,missed),'main')]:[]),
            btn('Open deck',()=>{box.close();openStudy('cards','');showRec(r);})));
        return;
      }
      const c=cards[index], choices=mix([c.back,...mix(answers.filter(a=>a!==c.back)).slice(0,3)]);
      const feedback=p('');feedback.setAttribute('role','status');
      const options=el('div',{className:'rhOptions'});
      const advance=btn(index+1===cards.length?'See results':'Next question',()=>{index++;next();},'main');
      advance.hidden=true;
      const meter=el('progress',{max:cards.length,value:index,ariaLabel:'Questions answered'});
      for(const a of choices) {
        const b=btn(a,()=>{
          if (!advance.hidden) return;
          const ok=a===c.back;
          for(const x of options.children){x.disabled=true;if(x.textContent===c.back)x.classList.add('rhRight');}
          if(!ok){missed.push(c);b.classList.add('rhWrong');}
          rateCard(c,ok?3:1);
          record(r.courseId,r.name,ok?1:0,.5);
          save();
          meter.value=index+1;
          feedback.textContent=ok?'Correct.':'Correct answer — '+c.back;
          advance.hidden=false;advance.focus();
        });
        options.append(b);
      }
      panel('Quick quiz',label('Question '+(index+1)+' of '+cards.length),meter,heading(c.front),options,feedback,advance);
      options.firstChild.focus();
    }
    next();
  }
  function exportDeck(r) {
    const payload={format:'study-sync-deck-1',name:r.name,cards:r.data.cards.map(({front,back})=>({front,back}))};
    const raw=JSON.stringify(payload,null,2);
    if (new Blob([raw]).size>4000000 || payload.cards.length>1000 || payload.cards.some(c=>c.front.length>10000 || c.back.length>10000)) {
      return panel('Deck too large',p('Use up to 1,000 cards, 10,000 characters per side and 4 MB per deck.'));
    }
    panel('Share a copy',p('Only the title, prompts and answers below will be included. Check for personal details.'),
      heading(r.name),el('div',{className:'rhPreview'},...payload.cards.map(c=>el('p',{},el('b',{textContent:c.front}),' — '+c.back))),
      btn('Download deck',()=>{
        const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
        el('a',{href:url,download:'Study-Sync-deck.json'}).click();
        setTimeout(()=>URL.revokeObjectURL(url),10000);box.close();
      },'main'));
  }
  async function load(file) {
    if(!file)return;
    try{
      if(file.size>4000000)throw Error();
      const parsed=JSON.parse(await file.text());
      const valid=t=>typeof t==='string' && t.trim() && t.length<=10000;
      if(parsed.format!=='study-sync-deck-1'||!valid(parsed.name)||!Array.isArray(parsed.cards)||
        !parsed.cards.length||parsed.cards.length>1000||parsed.cards.some(c=>!valid(c.front)||!valid(c.back)))throw Error();
      const cards=parsed.cards.map(c=>({front:c.front.trim(),back:c.back.trim(),next:0}));
      const select=el('select',{ariaLabel:'Save to class'},el('option',{value:'',textContent:'Personal deck'}),
        ...Object.values(data.courses).filter(c=>c.on).map(c=>el('option',{value:c.id,textContent:c.name})));
      const add=btn('Save a copy',async()=>{
        add.disabled=true;
        const r={id:newId(),name:parsed.name.slice(0,120),courseId:select.value,tool:'cards',at:Date.now(),data:{cards}};
        data.saved.unshift(r);
        try{await save();}catch{data.saved=data.saved.filter(d=>d!==r);add.disabled=false;return panel('Could not save',p('Check your browser storage and try again.'));}
        box.close();openStudy('cards','');showRec(r);$('result').scrollIntoView();
      },'main');
      panel('Import deck',heading(parsed.name.slice(0,120)),label(cards.length+' cards'),p(cards[0].front+' — '+cards[0].back),actions(select,add));
    }catch{panel('Could not open this file',p('Choose a Study Sync deck JSON file up to 4 MB with 1–1,000 complete cards.'));}
  }
  function deckBar(r) {
    const choices=new Set(r.data.cards.map(c=>c.back));
    const quiz=btn('Quick quiz',()=>practice(r),'main');
    quiz.disabled=choices.size<2;
    const share=btn('Share deck',()=>exportDeck(r));
    share.disabled=!choices.size;
    return el('div',{className:'rhDeck'},actions(quiz,share),
      p(quiz.disabled?'Add two cards with different answers to unlock a quiz.':'Up to 10 questions, due cards first. Each answer updates your review schedule.','soft'));
  }
  function entry() {
    const pick=el('input',{id:'packFile',type:'file',accept:'.json',hidden:true});
    pick.onchange=()=>{load(pick.files[0]);pick.value='';};
    const recent=data.saved.find(r=>r.tool==='cards' && (!r.courseId||data.courses[r.courseId]?.on) && new Set(r.data.cards.map(c=>c.back)).size>1);
    return el('section',{className:'rhEntry'},el('div',{},label('No AI credits needed'),heading('Practice from a deck'),
      p(recent?'Quick quiz · '+recent.name:'Paste your notes as pairs or open a shared deck.')),
      actions(...(recent?[btn('Quick quiz',()=>practice(recent),'main')]:[]),
        btn('Paste cards',()=>{openStudy('cards','');$('bulkDeck').open=true;$('deckLines').focus();}),
        btn('Import deck',()=>pick.click()),pick));
  }
  function shortcut() {
    const deck=data.saved.find(r=>r.tool==='cards' && (!r.courseId||data.courses[r.courseId]?.on) &&
      r.data.cards.some(c=>c.next<=Date.now()) && new Set(r.data.cards.map(c=>c.back)).size>1);
    if(!deck)return [];
    return [btn('Review · '+deck.name,()=>practice(deck),'rhShortcut')];
  }
  return {week,deckBar,entry,shortcut};
})();
