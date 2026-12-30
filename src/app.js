'use strict';
const $=s=>document.querySelector(s),main=$('#main');
const SERVICES=['Plow','Salt','Shovel','Mow','Cleanup','Other'];
let db={stops:[],visits:[]},view={name:'route'},editing=false,dirty=false,statusTimer,busy=false;
// What is saved on the phone: idb is the open store, rev the copy this page last read or wrote, kept the photos and docs already in it.
let idb,rev=0,kept=new Set(),saving=false,again=false,saved=true,ready=false;
const range={who:'',from:'',to:''};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pad=n=>String(n).padStart(2,'0');
const day=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const clock=t=>new Date(t).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
const date=t=>new Date(t).toLocaleDateString([], {weekday:'short',month:'short',day:'numeric',year:'numeric'});
const both=t=>date(t)+', '+clock(t);
const local=t=>day(t)+'T'+pad(new Date(t).getHours())+':'+pad(new Date(t).getMinutes());
const mins=v=>Math.max(0,Math.round((v.end-v.start)/60000));
const dur=m=>m<60?m+' min':Math.floor(m/60)+' hr '+m%60+' min';
const span=v=>dur(mins(v));
const spanOut=v=>clock(v.start)+' to '+(day(v.start)===day(v.end)?clock(v.end):both(v.end));
// Short form for list rows: the year only when it is not this year, and clock times alone for a visit under a day.
const rowWhen=v=>new Date(v.start).toLocaleDateString([], {weekday:'short',month:'short',day:'numeric',...(new Date(v.start).getFullYear()===new Date().getFullYear()?{}:{year:'numeric'})})+', '+(v.end-v.start<864e5?clock(v.start)+' to '+clock(v.end):spanOut(v));
const running=()=>db.visits.find(v=>!v.end);
const stopOf=id=>db.stops.find(s=>s.id===id);
const visitOf=id=>db.visits.find(v=>v.id===id);
const saltText=v=>!v.services.includes('Salt')?'':v.salt>0?`${v.salt} ${v.unit==='lb'?'lb':v.salt===1?'bag':'bags'}`:'amount not entered';
const work=v=>v.services.map(s=>s==='Salt'?`Salt (${saltText(v)})`:s).join(', ')||'No service picked';
const backupBtn=due=>{$('#fileBtn').classList.toggle('due',due);$('#fileBtn span').textContent=due?'Save backup':'Backup'};
// The backup button asks for a file only when the phone itself is not holding the changes.
const risky=()=>dirty&&!(idb&&saved);
const changed=()=>{dirty=true;backupBtn(risky());save()};
// A Safari tab's saved data can be cleared after a week unused; the Home Screen copy is kept, and it does not share data with the tab.
const homeTip=()=>navigator.standalone===false?'<p class="note">On an iPhone, add this to your Home Screen first (Share, then Add to Home Screen) and always open it from that icon. The phone keeps that copy of your log.</p>':'';
// A stop counts as done for 12 hours, or until a new round is started, so marks survive midnight but not the next storm.
const since=()=>Math.max(db.since||0,Date.now()-12*3600e3);
const doneOf=id=>db.visits.filter(v=>v.stopId===id&&v.end>since()).sort((a,b)=>b.end-a.end)[0];
const apple=/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
const mapUrl=(s,a)=>{const to=encodeURIComponent(s.address||s.name);return a?`https://maps.apple.com/?daddr=${to}&amp;dirflg=d`:`https://www.google.com/maps/dir/?api=1&amp;destination=${to}&amp;travelmode=driving`};
const mapLink=(s,a,cls,text)=>`<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${mapUrl(s,a)}">{{i:navigation}}${text}</a>`;
const docsOf=s=>s.docs||(s.docs=[]);
const docOf=id=>{for(const s of db.stops){const d=(s.docs||[]).find(d=>d.id===id);if(d)return{s,d}}};
const sizeOf=d=>{const kb=d.src.length*.75/1024;return kb<1000?Math.max(1,Math.round(kb))+' KB':(kb/1024).toFixed(1)+' MB'};
const shortDate=t=>new Date(t).toLocaleDateString([], {month:'short',day:'numeric',year:'numeric'});
const docsBtn=s=>{const n=(s.docs||[]).length;return `<button class="docs" data-go="docs" data-id="${s.id}">{{i:folder}}<span><strong>Docs</strong><small>${n?n+(n===1?' file':' files'):'Contract, site map, photos'}</small></span>{{i:chevron-right}}</button>`};
const dial=p=>p.replace(/[a-z].*$/i,'').replace(/[^\d+]/g,'');
const reach=s=>{const n=dial(s.phone||''),edit=`data-go="stopForm" data-id="${s.id}"`;
  if(!s.contact&&!s.phone&&!s.email)return `<button class="link dim" ${edit}>Add a contact for this stop</button>`;
  return `<section><div class="head"><h3>Contact</h3><button class="link dim" ${edit}>Change</button></div><p class="note">${esc([s.contact,s.phone,s.email].filter(Boolean).join('\n'))}</p>
    <div class="reach">${n?`<a class="mid" href="tel:${n}">{{i:phone}}Call</a><a class="mid" href="sms:${n}">{{i:message-square}}Text</a>`:''}${s.email?`<a class="mid" href="mailto:${esc(s.email)}">{{i:mail}}Email</a>`:''}</div></section>`};
const PARKED='<p class="parked">{{i:square-parking}}Use only while parked.</p>';
let lastBand=null;

function say(t){clearTimeout(statusTimer);$('#status').textContent=t;statusTimer=setTimeout(()=>$('#status').textContent='',4500)}
function ask(text,yes,no){return new Promise(done=>{
  const d=$('#ask');$('#askText').textContent=text;$('#askYes').textContent=yes;$('#askNo').textContent=no;
  const end=r=>{d.onclose=null;d.close();done(r)};
  $('#askYes').onclick=()=>end(true);$('#askNo').onclick=()=>end(false);d.onclose=()=>done(false);d.showModal()})}
function go(name,id){view={name,id};draw();scrollTo(0,0);main.focus({preventScroll:true})}

const screens={
route(){
  if(!db.stops.length){lastBand=null;return `<h2>Your route</h2>
    <div class="band"><p class="say">Start when you pull in. Done when you leave.</p><p>The log keeps the times, the work, the salt and the photos for each customer.</p><div class="acts" style="grid-template-columns:1fr"><button class="ink" data-go="stopForm">{{i:plus}}Add a stop</button></div></div>
    <button class="mid" data-go="paste">{{i:clipboard-paste}}Paste a list</button><button class="mid" data-do="example">Try it with example stops</button>
    <p class="dim">Already have a backup file? <button class="link" data-go="files">Open it</button></p><p class="dim">${idb&&saved?'What you enter is saved on this phone as you go.':'This browser is not letting the app save, so save a backup file before you close it.'}</p>${homeTip()}`}
  if(editing)return `<div class="head"><h2>Change route</h2><button class="mid slim sure" data-do="editing">{{i:check}}Finished</button></div><ol>${db.stops.map((s,i)=>`<li class="order"><b>${esc(s.name)}</b><button data-do="up" data-id="${s.id}" aria-label="Move ${esc(s.name)} up" ${i?'':'disabled'}>{{i:arrow-up}}</button><button data-do="down" data-id="${s.id}" aria-label="Move ${esc(s.name)} down" ${i<db.stops.length-1?'':'disabled'}>{{i:arrow-down}}</button><button data-go="stopForm" data-id="${s.id}" aria-label="Edit ${esc(s.name)}">{{i:pencil}}</button></li>`).join('')}</ol>
    <button class="big" data-go="stopForm">{{i:plus}}Add a stop</button><button class="mid" data-go="paste">{{i:clipboard-paste}}Paste a list</button>`;
  const n=db.stops.length,on=running(),marks=db.stops.map(s=>doneOf(s.id)),doneN=marks.filter(Boolean).length;
  const next=on&&stopOf(on.stopId)||db.stops.find((s,i)=>!marks[i]),no=db.stops.indexOf(next)+1;
  const rows=db.stops.map((s,i)=>{const live=on&&on.stopId===s.id,d=marks[i];
    return `<li><button class="stop ${live?'on':d?'done':s===next?'next':''}" data-go="stop" data-id="${s.id}"><b>${i+1}</b><span><strong>${esc(s.name)}</strong><small>${esc(s.address)}</small></span><em>${live?'On site':d?`<span>{{i:check}}Done</span>${clock(d.end)}`:'{{i:chevron-right}}'}</em></button></li>`}).join('');
  const recent=db.visits.filter(v=>v.end>since());
  const salts=['bag','lb'].map(u=>{const t=+recent.filter(v=>v.services.includes('Salt')&&v.unit===u).reduce((a,v)=>a+v.salt,0).toFixed(2);return t?`${t} ${u==='lb'?'lb':t===1?'bag':'bags'}`:''}).filter(Boolean).join(' and ');
  const tally=`<div class="tally"><p><b>${doneN} of ${n}</b> ${n===1?'stop':'stops'} done</p>${recent.length?`<small>${dur(recent.reduce((a,v)=>a+mins(v),0))} on site${salts?`, ${salts} of salt`:''}</small>`:''}${n<=60?`<div class="segs" aria-hidden="true">${db.stops.map((s,i)=>`<i class="${marks[i]?'d':s===next?'n':''}"></i>`).join('')}</div>`:''}</div>`;
  const flip=next&&lastBand&&lastBand!==next.id?'flip':'';lastBand=next?next.id:null;
  const open=next?`<button class="go" data-go="stop" data-id="${next.id}"><b class="num">${no}</b><span><strong>${esc(next.name)}</strong><small>${on?'On site since '+clock(on.start):esc(next.address)}</small></span>{{i:chevron-right}}</button>`:'';
  const band=!next?`<div class="allset"><p>{{i:circle-check}}All ${n} ${n===1?'stop':'stops'} done</p><p class="dim">Going around again? This clears the Done marks. Your visits stay in History.</p><button class="big" data-do="round">Start a new round</button></div>`
    :on?`<div class="band">${open}<div class="acts one"><p class="clock" id="clock" role="timer"></p><button class="ink" data-go="stop" data-id="${next.id}">Open visit</button></div></div>`
    :`<div class="band ${flip}">${open}<div class="acts">${mapLink(next,apple,'line','Directions')}<button class="ink" data-do="start" data-id="${next.id}">Start</button></div>${PARKED}</div>`;
  return `<div class="head"><h2>Your route</h2><button class="mid slim" data-do="editing">{{i:pencil}}Change route</button></div>${tally}${band}<ol class="stops">${rows}</ol>
    ${doneN&&next?'<button class="link dim" data-do="round">Start a new round</button>':''}`},

stopForm(id){const s=stopOf(id)||{};
  return `<h2>${id?'Edit stop':'Add a stop'}</h2><form data-form="stop" style="display:grid;gap:16px">
    <div><label for="name">Customer or place</label><input id="name" required maxlength="80" autocomplete="off" value="${esc(s.name)}"></div>
    <div><label for="address">Address</label><input id="address" maxlength="160" autocomplete="off" value="${esc(s.address)}"></div>
    <div><label for="contact">Contact name</label><input id="contact" maxlength="80" autocomplete="off" value="${esc(s.contact)}"></div>
    <div><label for="phone">Phone</label><input id="phone" type="tel" maxlength="40" autocomplete="off" value="${esc(s.phone)}"></div>
    <div><label for="email">Email</label><input id="email" type="email" maxlength="120" autocomplete="off" value="${esc(s.email)}"></div>
    <div><label for="notes">Notes for this stop</label><textarea id="notes" maxlength="600" placeholder="Where to pile snow, what to watch for">${esc(s.notes)}</textarea></div>
    <button class="big">Save stop</button><button type="button" class="mid" data-go="${id&&!editing?'stop':'route'}" data-id="${id||''}">Cancel</button>
    ${id?`<button type="button" class="mid red apart" data-do="removeStop" data-id="${id}">Remove from route</button>`:''}</form>`},

paste(){return `<h2>Paste a list</h2><p>Put one stop on each line, name first, then the address. Rows copied from a spreadsheet work too, and stop numbers are left off.</p>
  <form data-form="paste" style="display:grid;gap:16px"><div><label for="list">Stops</label><textarea id="list" required style="min-height:220px" placeholder="Smith house, 12 Example Rd"></textarea></div>
  <button class="big">Add these stops</button><button type="button" class="mid" data-go="route">Cancel</button></form>`},

stop(id){const s=stopOf(id);if(!s)return screens.route();
  const v=db.visits.find(v=>v.stopId===id&&!v.end);
  const head=`<div><button class="back" data-go="route">{{i:chevron-left}}Back to route</button><div class="place"><b>${db.stops.indexOf(s)+1}</b><div><h2>${esc(s.name)}</h2>${s.address?`<p class="dim">${esc(s.address)}</p>`:''}${v?`<p>Arrived ${clock(v.start)}</p>`:''}</div></div></div>${v?'':reach(s)}${s.notes?`<section><h3>Site notes</h3><p class="note">${esc(s.notes)}</p></section>`:''}${docsBtn(s)}`;
  if(!v){const past=db.visits.filter(v=>v.stopId===id).sort((a,b)=>b.start-a.start).slice(0,3);
    return head+`<section><h3>Directions from where you are</h3><div class="maps">${mapLink(s,true,'mid','Apple Maps')}${mapLink(s,false,'mid','Google Maps')}</div></section><section><h3>Last visits</h3>${past.some(v=>v.end)?`<div class="visits">${past.map(visitRow).join('')}</div>`:'<p class="dim">None yet.</p>'}</section>
      <div class="foot"><button class="ink" data-do="start" data-id="${id}">Start</button>${PARKED}</div>`}
  return head+details(v)+reach(s)+`<button class="mid red apart" data-do="cancel" data-id="${v.id}">Started by mistake</button>
    <div class="foot"><div class="run"><p class="clock" id="clock" role="timer"></p><button class="ink" data-do="done" data-id="${v.id}">{{i:check}}Done</button></div>${PARKED}</div>`},

docs(id){const s=stopOf(id);if(!s)return screens.route();const list=docsOf(s);
  return `<div><button class="back" data-go="stop" data-id="${id}">{{i:chevron-left}}Back to stop</button><h2>Docs</h2><p class="dim">${esc(s.name)}</p></div>
  ${list.length?`<div class="visits">${list.map(d=>`<button class="visit" data-go="doc" data-id="${d.id}"><strong>${esc(d.name)}</strong><span class="dim">${d.kind==='pdf'?'PDF':'Photo'}, ${sizeOf(d)}, added ${shortDate(d.at)}</span>{{i:chevron-right}}</button>`).join('')}</div>`:'<p>Nothing here yet. Keep the contract, a site map or photos of the property with this account.</p>'}
  <label class="file main">{{i:file-plus}}Add a doc<input type="file" id="doc" accept="image/*,application/pdf" multiple></label>
  <p class="dim">Photos and PDFs. ${idb&&saved?'They are kept on this phone and go in the backup file too.':'They go in the backup file with everything else.'}</p>`},

doc(id){const x=docOf(id);if(!x)return screens.route();const d=x.d;
  return `<div><button class="back" data-go="docs" data-id="${x.s.id}">{{i:chevron-left}}Back to docs</button><h2>${esc(d.name)}</h2><p class="dim">${esc(x.s.name)}, added ${shortDate(d.at)}</p></div>
  <div class="pics paper" id="pages">${d.kind==='pdf'?'<p class="dim">Opening the PDF</p>':`<img src="${d.src}" width="${d.w}" height="${d.h}" alt="${esc(d.name)}">`}</div>
  <div><label for="docName">Name</label><input id="docName" maxlength="80" autocomplete="off" value="${esc(d.name)}"></div>
  <button class="mid" data-do="copyDoc" data-id="${id}">{{i:share}}Send or save a copy</button><div id="out"></div>
  <button class="mid red apart" data-do="removeDoc" data-id="${id}">Remove this doc</button>`},

history(){const list=found();return `<h2>History</h2>${filters()}<p class="dim">${count(list)}</p><div ${list.length?'class="visits"':''}>${list.map(v=>visitRow(v,true)).join('')||(db.visits.some(v=>v.end)?'<p>No visits match. Try wider dates or all customers.</p>':'<p>Finished visits show up here.</p>')}</div>`},

visit(id){const v=visitOf(id);if(!v)return screens.history();
  return `<div><button class="back" data-go="history">{{i:chevron-left}}Back to history</button><h2>${esc(v.name)}</h2><p class="dim">${esc(v.address)}</p></div>
  <dl class="facts"><div><dt>Date</dt><dd>${date(v.start)}</dd></div><div><dt>Time</dt><dd>${spanOut(v)} (${span(v)})</dd></div>${v.was?`<div><dt>Corrected</dt><dd>${fixText(v)}</dd></div>`:''}
  <div><dt>Work</dt><dd>${esc(work(v))}</dd></div>${v.note?`<div><dt>Note</dt><dd>${esc(v.note)}</dd></div>`:''}</dl>
  ${pics(v)}<button class="mid" data-go="fix" data-id="${id}">Change this visit</button>`},

fix(id){const v=visitOf(id);if(!v)return screens.history();
  return `<h2>Change visit</h2><p>${esc(v.name)}, ${date(v.start)}</p>
  <form data-form="times" data-id="${id}" class="two"><div><label for="t1">Arrived</label><input id="t1" type="datetime-local" required value="${local(v.start)}"></div><div><label for="t2">Finished</label><input id="t2" type="datetime-local" required value="${local(v.end)}"></div>
  <button class="mid" style="grid-column:1/-1">Save new times</button></form><p class="dim">If you change a time, the record shows it was corrected and keeps the original.</p>${details(v)}
  <button class="big" data-go="visit" data-id="${id}">Finished</button><button class="mid red apart" data-do="deleteVisit" data-id="${id}">Delete this visit</button>`},

send(){const names=people();if(!names.length)return `<h2>Send a record</h2><p>Finish a visit first. Then you can make a PDF or spreadsheet for that customer here.</p>`;
  if(!names.some(n=>n.key===range.who))range.who=names[0].key;const list=found();
  return `<h2>Send a record</h2>${filters(true)}<p>${count(list)}</p><button class="big" data-do="pdf" ${list.length?'':'disabled hidden'}>{{i:file-text}}Make a PDF</button><button class="mid" data-do="csv" ${list.length?'':'hidden'}>{{i:sheet}}Make a spreadsheet</button>
  <p class="dim">The PDF includes photos. The spreadsheet does not.</p><div id="out"></div>`},

files(){return `<h2>Backup</h2>${idb&&saved?`<p>Your log is saved on this phone as you go. A backup file is a second copy, for a new phone or in case this one is lost or its browser data is cleared.</p><p class="dim">${db.backup?'Last backup file: '+shortDate(db.backup):'No backup file saved yet.'}</p>${homeTip()}`:'<p class="note">This phone is not saving the log right now. Save a backup file before you close the app, then open that file next time.</p>'}
  <button class="big" data-do="save">{{i:download}}Save a backup file</button>
  <label class="file">{{i:folder-open}}Open a backup file<input type="file" id="open" accept=".json,application/json,text/plain"></label>
  <p class="dim">The file holds your whole route, every visit, the photos and the docs.</p><button class="mid" data-go="route">Back to route</button><div id="out"></div>`}
};

const visitRow=(v,name)=>v.end?`<button class="visit" data-go="visit" data-id="${v.id}">${name===true?`<strong>${esc(v.name)}</strong>`:''}<span>${rowWhen(v)}</span><span class="dim">${esc(work(v))}${v.photos.length?`, ${v.photos.length} photo${v.photos.length>1?'s':''}`:''}</span>{{i:chevron-right}}</button>`:'';
const fixText=v=>`Times changed by hand. First recorded as ${both(v.was.start)} to ${both(v.was.end)}.`;
const pics=v=>v.photos.length?`<div class="pics">${v.photos.map(p=>`<img src="${p.src}" width="${p.w}" height="${p.h}" alt="Photo added ${esc(both(p.at))}">`).join('')}</div>`:'';
function details(v){return `<div data-visit="${v.id}" style="display:grid;gap:20px">
  <fieldset><legend>Work done</legend><div class="chips">${SERVICES.map(s=>`<button type="button" data-do="service" data-s="${s}" aria-pressed="${v.services.includes(s)}">${s}</button>`).join('')}</div></fieldset>
  <fieldset id="saltBox" ${v.services.includes('Salt')?'':'hidden'}><legend>Salt used</legend><div class="salt"><button type="button" data-do="less" aria-label="Less salt">{{i:minus}}</button><input id="salt" type="number" inputmode="decimal" min="0" step="any" aria-label="Amount of salt" value="${v.salt||''}" placeholder="0"><button type="button" data-do="more" aria-label="More salt">{{i:plus}}</button></div>
  <div class="unit"><button type="button" data-do="unit" data-u="bag" aria-pressed="${v.unit==='bag'}">Bags</button><button type="button" data-do="unit" data-u="lb" aria-pressed="${v.unit==='lb'}">Pounds</button></div></fieldset>
  <label class="file">{{i:camera}}Take a photo<input type="file" id="photo" accept="image/*" capture="environment"></label><div id="pics">${pics(v)}</div>
  <div><label for="note">Note</label><textarea id="note" maxlength="1000">${esc(v.note)}</textarea></div></div>`}

// One stop per line: "Name, address", "1. Name - address", or spreadsheet columns (stop number, name, address, notes).
function parseStops(text){return text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>{
  let f=l.split('\t').map(x=>x.trim());
  if(f.length>2&&/^(\d+[.)]?|stop|#)$/i.test(f[0]))f.shift();
  if(f.length<2){l=l.replace(/^\d+[.)]\s+/,'');const m=l.match(/\s[-\u2013\u2014]\s|,/);f=m?[l.slice(0,m.index),l.slice(m.index+m[0].length)]:[l]}
  return{id:uid(),name:f[0].trim().slice(0,80),address:(f[1]||'').trim().slice(0,160),notes:f.slice(2).join(' ').slice(0,600)}}).filter(s=>s.name&&!(/^(name|customer)$/i.test(s.name)&&/^address$/i.test(s.address)))}
const keyOf=v=>v.stopId;
function people(){const m=new Map();db.visits.filter(v=>v.end).forEach(v=>m.set(keyOf(v),stopOf(v.stopId)?.name||v.name));return [...m].map(([key,name])=>({key,name})).sort((a,b)=>a.name.localeCompare(b.name))}
function filters(must){return `<div style="display:grid;gap:12px"><div><label for="who">Customer</label><select id="who">${must?'':'<option value="">All customers</option>'}${people().map(p=>`<option value="${p.key}" ${p.key===range.who?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>
  <div class="two"><div><label for="from">From</label><input id="from" type="date" value="${range.from}"></div><div><label for="to">To</label><input id="to" type="date" value="${range.to}"></div></div></div>`}
function found(){return db.visits.filter(v=>v.end&&(!range.who||keyOf(v)===range.who)&&(!range.from||day(v.start)>=range.from)&&(!range.to||day(v.start)<=range.to)).sort((a,b)=>b.start-a.start)}
const count=l=>range.from&&range.to&&range.from>range.to?'The From date is after the To date.':l.length+(l.length===1?' visit':' visits');

function draw(){
  main.innerHTML=(screens[view.name]||screens.route)(view.id);
  const inVisit=!!$('.foot');$('#tabs').hidden=inVisit;document.body.classList.toggle('visit-open',inVisit);document.body.style.paddingBottom=inVisit?'calc(140px + env(safe-area-inset-bottom))':'';
  const tab={stop:'route',stopForm:'route',paste:'route',docs:'route',doc:'route',visit:'history',fix:'history'}[view.name]||view.name;
  document.querySelectorAll('#tabs button').forEach(b=>b.dataset.go===tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));tick();if(view.name==='doc')showPdf()}
function tick(){const c=$('#clock');if(!c)return;const v=view.name==='stop'?db.visits.find(v=>v.stopId===view.id&&!v.end):running();if(!v)return;
  const s=Math.max(0,Math.floor((Date.now()-v.start)/1000)),h=Math.floor(s/3600);c.textContent=(h?h+':'+pad(Math.floor(s/60)%60):Math.floor(s/60))+':'+pad(s%60)}
setInterval(tick,1000);
const current=el=>visitOf(el.closest('[data-visit]').dataset.visit);

const actions={
  editing(){editing=!editing;draw()},
  example(){['Harbor Cafe|1 Example St|Pile snow behind the dumpster. Watch the curb by the door.','Maple Apartments|22 Sample Ave|Both lots, then the walkway.','Dr. Reed Dental|305 Test Rd|Open by 7 AM.'].forEach(x=>{const [name,address,notes]=x.split('|');db.stops.push({id:uid(),name,address,notes})});changed();draw()},
  up:b=>move(b,-1),down:b=>move(b,1),
  async round(){if(!db.stops.every(s=>doneOf(s.id))&&!await ask('Clear the Done marks and start the route over? Your visits stay in History.','Start over','Go back'))return;db.since=Date.now();changed();draw();scrollTo(0,0);say('New round started')},
  async removeStop(b){const id=b.dataset.id;if(db.visits.some(v=>v.stopId===id&&!v.end))return say('Finish the visit at this stop first.');
    const n=(stopOf(id).docs||[]).length;
    if(await ask(`Remove this stop from the route? Its past visits stay in History.${n?` Its ${n===1?'doc is':n+' docs are'} removed too.`:''}`,'Remove it','Keep it')){db.stops=db.stops.filter(s=>s.id!==id);changed();go('route')}},
  async start(b){const s=stopOf(b.dataset.id),open=running();
    if(open){if(!await ask(`You're still on the clock at ${open.name}. Finish it now and start here?`,'Finish and start here','Go back'))return;open.end=Date.now()}
    const last=db.visits.filter(v=>v.stopId===s.id&&v.end).sort((a,b)=>b.start-a.start)[0];
    db.visits.push({id:uid(),stopId:s.id,name:s.name,address:s.address,start:Date.now(),end:0,services:last?[...last.services]:[],salt:0,unit:last?.unit||'bag',note:'',photos:[]});changed();go('stop',s.id)},
  async done(b){if(busy)return say('Still adding your photo. Try again in a second.');const v=visitOf(b.dataset.id),at=Date.now();
    if(!v.services.length&&!await ask('No work is picked for this visit.','Finish anyway','Go back'))return;
    v.end=at;changed();go('route');say(`${v.name} done, ${span(v)}`)},
  async cancel(b){if(await ask('Throw away this visit?','Throw it away','Keep it')){db.visits=db.visits.filter(v=>v.id!==b.dataset.id);changed();go('route')}},
  async deleteVisit(b){if(await ask('Delete this visit and its photos? This cannot be undone.','Delete it','Keep it')){db.visits=db.visits.filter(v=>v.id!==b.dataset.id);changed();go('history')}},
  async removeDoc(b){const x=docOf(b.dataset.id);if(await ask(`Remove ${x.d.name} from this account?`,'Remove it','Keep it')){x.s.docs=x.s.docs.filter(d=>d!==x.d);changed();go('docs',x.s.id)}},
  copyDoc(b){const d=docOf(b.dataset.id).d,pdf=d.kind==='pdf';hand(new Blob([bytes(d.src)],{type:pdf?'application/pdf':'image/jpeg'}),(d.name.replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')||'doc')+(pdf?'.pdf':'.jpg'))},
  service(b){const v=current(b),s=b.dataset.s,on=!v.services.includes(s);v.services=SERVICES.filter(x=>x===s?on:v.services.includes(x));b.setAttribute('aria-pressed',on);$('#saltBox').hidden=!v.services.includes('Salt');changed()},
  less:b=>salt(b,-1),more:b=>salt(b,1),
  unit(b){current(b).unit=b.dataset.u;document.querySelectorAll('.unit button').forEach(x=>x.setAttribute('aria-pressed',x===b));changed()},
  save(){hand(new Blob([JSON.stringify({app:'plow-to-mow',v:1,...db})],{type:'application/json'}),`plow-log-backup-${day(Date.now())}.json`,()=>{dirty=false;db.backup=Date.now();backupBtn(false);save();if(view.name==='files')draw()})},
  csv(){const l=found().reverse(),safe=x=>{x=String(x??'');if(/^[=+\-@\t]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'};
    const rows=[['Customer','Address','Date','Arrived','Finished','Minutes','Work','Salt amount','Salt unit','Note','Photos','Time corrections'],...l.map(v=>{const s=v.services.includes('Salt');return[v.name,v.address,day(v.start),local(v.start).replace('T',' '),local(v.end).replace('T',' '),mins(v),v.services.join(', '),s?v.salt||'':'',s&&v.salt?(v.unit==='lb'?'pounds':'bags'):'',v.note,v.photos.length,v.was?fixText(v):'']})];
    hand(new Blob(['\ufeff'+rows.map(r=>r.map(safe).join(',')).join('\r\n')],{type:'text/csv'}),fileName('csv'),null,plain(l))},
  pdf(){const l=found().reverse();hand(makePdf(l),fileName('pdf'),null,plain(l))}
};
function move(b,d){const i=db.stops.findIndex(s=>s.id===b.dataset.id);[db.stops[i],db.stops[i+d]]=[db.stops[i+d],db.stops[i]];changed();draw()}
function salt(b,d){const v=current(b);v.salt=Math.max(0,+((v.salt||0)+d*(v.unit==='lb'?10:1)).toFixed(2));$('#salt').value=v.salt||'';changed()}
const fileName=x=>`${people().find(p=>p.key===range.who).name.replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')||'customer'}-record.${x}`;
const plain=l=>l.map(v=>[v.name,date(v.start)+', '+spanOut(v)+' ('+span(v)+')',work(v),v.note,v.was?fixText(v):''].filter(Boolean).join('\n')).join('\n\n');

async function hand(blob,name,ok,text){
  const file=new File([blob],name,{type:blob.type});let sent=false;
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]});sent=true}catch(e){if(e.name==='AbortError')return say('Nothing was sent or saved.')}}
  if(!sent){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
  const out=$('#out');if(!out)return;
  out.innerHTML=(sent?'<p>File handed to your phone.</p>':`<p>Look for <b>${esc(name)}</b> in your downloads.</p>`)+(text?`<label for="copy" style="margin-top:14px">If no file showed up, copy this instead</label><textarea id="copy" readonly style="min-height:180px">${esc(text)}</textarea>`:'')+(ok?'<p style="margin:12px 0">Check that the file is really there before you close this page.</p><button class="mid" id="gotIt">I have the file</button>':'');
  if(ok)$('#gotIt').onclick=()=>{ok();say('Backup marked as saved')};out.scrollIntoView({block:'nearest'})}

function makePdf(list){
  const doc=new window.jspdf.jsPDF({unit:'pt',format:'letter'}),L=48,W=516;let y=56;
  const room=h=>{if(y+h>740){doc.addPage();y=56}};
  const line=(t,size=11,bold=false,gap=4)=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);for(const s of doc.splitTextToSize(String(t).replace(/[\u202f\u00a0]/g,' '),W)){room(size+gap);doc.text(s,L,y);y+=size+gap}};
  line(list[0].name,20,true,8);if(list[0].address)line(list[0].address,12);
  line(`Service record, ${date(list[0].start)} to ${date(list.at(-1).start)}. ${list.length} ${list.length===1?'visit':'visits'}.`,12,false,10);y+=8;
  for(const v of list){room(70);doc.setDrawColor(190);doc.line(L,y-8,L+W,y-8);y+=10;line(date(v.start),13,true);line(`${spanOut(v)} (${span(v)})`);line('Work: '+work(v));if(v.note)line('Note: '+v.note);if(v.was)line(fixText(v),10);
    for(const p of v.photos){const k=Math.min(300/p.w,260/p.h),w=p.w*k,h=p.h*k;room(h+12);doc.addImage(p.src,'JPEG',L,y,w,h);y+=h+12}y+=12}
  const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(90);doc.text(`Times come from the phone's clock.   Page ${i} of ${n}`,L,768)}
  return doc.output('blob')}

const where=()=>new Promise(r=>{if(!navigator.geolocation)return r(null);const t=setTimeout(()=>r(null),8000);navigator.geolocation.getCurrentPosition(p=>{clearTimeout(t);r(p.coords)},()=>{clearTimeout(t);r(null)},{enableHighAccuracy:true,timeout:7000,maximumAge:30000})});
const readAs=(f,how)=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r[how](f)});
async function addPhoto(input){const f=input.files[0],v=current(input),at=Date.now();if(!f)return;busy=true;say('Adding photo');
  try{const img=new Image();const got=where();img.src=await readAs(f,'readAsDataURL');await img.decode();const pos=await got;
    const k=Math.min(1,1280/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
    const x=c.getContext('2d');x.drawImage(img,0,0,c.width,c.height);const size=Math.max(14,Math.round(c.width/30)),lines=['Added '+both(at),pos?`${pos.latitude.toFixed(5)}, ${pos.longitude.toFixed(5)} (within ${Math.round(pos.accuracy)} m)`:'Location not available'],h=size*3.1;
    x.fillStyle='rgba(0,0,0,.72)';x.fillRect(0,c.height-h,c.width,h);x.fillStyle='#fff';x.font=`700 ${size}px sans-serif`;lines.forEach((t,i)=>x.fillText(t,size*.6,c.height-h+size*(1.2+i*1.3),c.width-size*1.2));
    v.photos.push({id:uid(),src:c.toDataURL('image/jpeg',.72),w:c.width,h:c.height,at,lat:pos?.latitude,lon:pos?.longitude});changed();
    const box=$(`[data-visit="${v.id}"] #pics`);if(box)box.innerHTML=pics(v);say(pos?'Photo added':'Photo added without a location')
  }catch(e){say('That photo could not be read. Try taking it again.')}finally{busy=false;input.value=''}}

// Docs are kept per stop as a photo (scaled JPEG) or a PDF, so both can be shown on the page and travel in the backup file.
const bytes=src=>Uint8Array.from(atob(src.slice(src.indexOf(',')+1)),c=>c.charCodeAt(0));
async function addDocs(input){const s=stopOf(view.id),at=Date.now();let added=0,why='';say('Adding');
  for(const f of input.files){const name=f.name.replace(/\.[^.]*$/,'').trim().slice(0,80),isPdf=f.type==='application/pdf'||/\.pdf$/i.test(f.name);
    try{if(isPdf){if(f.size>12e6){why=`${f.name} is too big. PDFs can be up to 12 MB.`;continue}
        const b64=(await readAs(f,'readAsDataURL')).split(',')[1]||'';if(!b64.startsWith('JVBERi'))throw 0;
        docsOf(s).push({id:uid(),name:name||'PDF',kind:'pdf',src:'data:application/pdf;base64,'+b64,w:0,h:0,at})}
      else if(f.type.startsWith('image/')){const img=new Image();img.src=await readAs(f,'readAsDataURL');await img.decode();
        const k=Math.min(1,2400/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
        const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);
        docsOf(s).push({id:uid(),name:!name||/^image$/i.test(name)?'Photo':name,kind:'image',src:c.toDataURL('image/jpeg',.82),w:c.width,h:c.height,at})}
      else{why='Only photos and PDFs can be added for now.';continue}
      added++}catch(e){why=`${f.name} could not be read.`}}
  input.value='';if(added)changed();if(view.name==='docs'&&view.id===s.id)draw();say(why||(added===1?'Doc added':added+' docs added'))}

// The PDF reader loads in the background when the app opens, so PDFs still open later with no signal.
// Full addresses are used because the test viewer runs the page sandboxed, where './pdf.js' cannot be resolved from a script.
let pdfLib;
const pdfjs=()=>pdfLib??=import(new URL('./pdf.js',document.baseURI).href).then(async m=>{m.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.js',document.baseURI).href;const worker=new m.PDFWorker();await worker.promise;return{m,worker}}).catch(e=>{pdfLib=null;throw e});
async function showPdf(){const mine=view,d=docOf(view.id)?.d,box=$('#pages');if(!d||d.kind!=='pdf')return;
  try{const {m,worker}=await pdfjs(),pdf=await m.getDocument({data:bytes(d.src),worker}).promise;
    try{for(let n=1;n<=pdf.numPages&&view===mine;n++){const page=await pdf.getPage(n),vp=page.getViewport({scale:Math.min(3,1500/page.getViewport({scale:1}).width)}),c=document.createElement('canvas');
        c.width=Math.round(vp.width);c.height=Math.round(vp.height);await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
        if(view!==mine)break;if(n===1)box.innerHTML='';
        const img=new Image(c.width,c.height);img.alt=`Page ${n} of ${pdf.numPages}`;img.src=c.toDataURL('image/jpeg',.85);box.append(img);c.width=c.height=0}
    }finally{pdf.destroy()}
  }catch(e){if(view===mine)box.innerHTML='<p class="note">This PDF could not be shown here. Use Send or save a copy to open it another way.</p>'}}
addEventListener('load',()=>pdfjs().catch(()=>{}));

function readBackup(text){const d=JSON.parse(text);if(d.app!=='plow-to-mow'||!Array.isArray(d.stops)||!Array.isArray(d.visits))throw 0;const id=x=>{if(!/^[a-z0-9]+$/.test(x))throw 0;return x};
  return{since:Number.isFinite(d.since)?d.since:0,stops:d.stops.map(s=>({id:id(s.id),name:String(s.name),address:String(s.address||''),contact:String(s.contact||''),phone:String(s.phone||''),email:String(s.email||''),notes:String(s.notes||''),docs:(s.docs||[]).map(d=>{const pdf=d.kind==='pdf';if(!(pdf?/^data:application\/pdf;base64,[a-z0-9+/=]+$/i:/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i).test(d.src))throw 0;return{id:id(d.id),name:String(d.name),kind:pdf?'pdf':'image',src:d.src,w:+d.w||0,h:+d.h||0,at:+d.at||0}})})),
    visits:d.visits.map(v=>{if(!Number.isFinite(v.start)||!Number.isFinite(v.end))throw 0;return{id:id(v.id),stopId:id(v.stopId),name:String(v.name),address:String(v.address||''),start:v.start,end:v.end,services:SERVICES.filter(s=>v.services.includes(s)),salt:+v.salt||0,unit:v.unit==='lb'?'lb':'bag',note:String(v.note||''),
      ...(v.was?{was:{start:+v.was.start,end:+v.was.end}}:{}),photos:v.photos.map(p=>{if(!/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(p.src))throw 0;return{id:p.id?id(p.id):uid(),src:p.src,w:+p.w,h:+p.h,at:+p.at,lat:p.lat,lon:p.lon}})}})}}
async function openBackup(input){const f=input.files[0];if(!f)return;let next;try{next=readBackup(await readAs(f,'readAsText'))}catch(e){input.value='';return say('That is not a backup file from this app.')}
  input.value='';if((db.stops.length||db.visits.length)&&!await ask('Opening this file replaces what is on the screen now.','Open the file','Go back'))return;
  db=next;db.backup=Date.now();dirty=false;lastBand=null;range.who=range.from=range.to='';backupBtn(false);save();go('route');say(`Opened ${db.stops.length} stops and ${db.visits.length} visits`)}

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!ready)return;if(b.dataset.go){if(b.dataset.go==='stopForm'||b.dataset.go!=='route'||view.name!=='stopForm'&&view.name!=='paste')editing=b.dataset.go==='stopForm'?editing:false;go(b.dataset.go,b.dataset.id)}else if(b.dataset.do)actions[b.dataset.do](b)});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='note'&&t.closest('[data-visit]')){current(t).note=t.value;changed()}if(t.id==='docName'){const x=docOf(view.id);x.d.name=t.value.trim()||'Untitled';$('h2').textContent=x.d.name;changed()}if(t.id==='salt'){current(t).salt=Math.max(0,parseFloat(t.value)||0);changed()}});
document.addEventListener('change',e=>{const t=e.target;if(t.id==='photo')addPhoto(t);if(t.id==='open')openBackup(t);if(t.id==='doc')addDocs(t);if(['who','from','to'].includes(t.id)){range[t.id]=t.value;const id=t.id;draw();$('#'+id)?.focus({preventScroll:true})}});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;
  if(f.dataset.form==='stop'){const d={name:$('#name').value.trim(),address:$('#address').value.trim(),contact:$('#contact').value.trim(),phone:$('#phone').value.trim(),email:$('#email').value.trim(),notes:$('#notes').value.trim()};if(!d.name)return say('Give the stop a name.');const s=stopOf(view.id);s?Object.assign(s,d):db.stops.push({id:uid(),...d});changed();s&&!editing?go('stop',s.id):go('route')}
  if(f.dataset.form==='paste'){const add=parseStops($('#list').value);if(!add.length)return say('No stops found in that list.');db.stops.push(...add);changed();go('route');say(`${add.length} ${add.length===1?'stop':'stops'} added`)}
  if(f.dataset.form==='times'){const v=visitOf(f.dataset.id),a=$('#t1').value,b=$('#t2').value,start=a===local(v.start)?v.start:+new Date(a),end=b===local(v.end)?v.end:+new Date(b);if(!(end>=start))return say('The finish time has to be after the arrival time.');if(end>Date.now()+60000)return say('The finish time cannot be in the future.');
    if(start!==v.start||end!==v.end){v.was??={start:v.start,end:v.end};v.start=start;v.end=end;changed()}say('Times saved')}});
addEventListener('beforeunload',e=>{if(risky()||saving)e.preventDefault()});

// Kept on the phone in IndexedDB. The route and visits are one small record and each photo or doc is its own record, so a tap never rewrites the big files.
const filesIn=d=>[...d.visits.flatMap(v=>v.photos),...d.stops.flatMap(s=>s.docs||[])];
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
// A phone sometimes never answers here, so stop waiting after 8 seconds; a late answer is closed rather than left open.
const openDb=()=>new Promise((ok,no)=>{const r=indexedDB.open('plow-to-mow',1);setTimeout(()=>{r.onsuccess=()=>r.result.close();no(Error('slow'))},8000);r.onupgradeneeded=()=>{r.result.createObjectStore('main');r.result.createObjectStore('files')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function load(){
  idb??=await openDb();
  const tx=idb.transaction(['main','files']),f=tx.objectStore('files'),[got,keys,vals]=await Promise.all([req(tx.objectStore('main').get('db')),req(f.getAllKeys()),req(f.getAll())]);
  if(!got){rev=0;kept=new Set();return false}
  const src=new Map(keys.map((k,i)=>[k,vals[i]]));db=got.db;rev=got.rev;kept=new Set(keys);filesIn(db).forEach(x=>x.src=src.get(x.id));return true}
// Everything goes in one transaction, so a failed write leaves the last good copy. A photo or doc never changes once added, so one already stored is not written again.
async function write(){
  do{again=false;const files=filesIn(db),ids=new Set(files.map(x=>x.id)),next=uid(),lean=JSON.stringify(db,(k,v)=>k==='src'?undefined:v);
    const tx=idb.transaction(['main','files'],'readwrite'),m=tx.objectStore('main'),f=tx.objectStore('files'),end=new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=()=>no(tx.error)});end.catch(()=>{});
    // Another tab saved since this one read: show its copy instead of writing over it. If the saved copy is gone (site data cleared), write this one back.
    if(((await req(m.get('db')))?.rev||0)!==rev){tx.abort();if(await load()){draw();say('This log was changed in another tab. Showing the newest copy.');break}again=true;continue}
    files.forEach(x=>kept.has(x.id)||f.put(x.src,x.id));kept.forEach(id=>ids.has(id)||f.delete(id));
    m.put({rev:next,db:JSON.parse(lean)},'db');await end;rev=next;kept=ids}while(again);saved=true}
// One write at a time; a change made during a write is written right after it.
async function save(){if(!idb)return;if(saving){again=true;return}saving=true;
  try{await write()}
  // A phone can drop the store while the app sits in the background, so open it again and try once more before saying so.
  catch(e){saved=false;backupBtn(risky());try{idb.close();idb=await openDb();await write()}catch(e){say('Could not save on this phone. Save a backup file now.')}}
  finally{saving=false;backupBtn(risky())}}

// Drawn before the service worker is set up, so the app still opens where a browser refuses one.
load().then(had=>{if(had)navigator.storage?.persist?.()},()=>{}).then(()=>{ready=true;draw()});
// Keeps the app's own files on the phone so it opens with no signal. A newer version takes over on the spot if nothing has been tapped yet.
if('serviceWorker' in navigator){const had=navigator.serviceWorker.controller;let used=false;addEventListener('pointerdown',()=>used=true,{once:true});
  navigator.serviceWorker.register('./sw.js');navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!used)location.reload()})}
