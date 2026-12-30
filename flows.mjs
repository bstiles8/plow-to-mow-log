// Walks every screen at phone size. Run from a Playwright session: await run({chromium, url, shot})
const fs=await import('fs');
export async function run({chromium,url,shot}){
const out=[],errs=[],ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);
const B=await chromium.launch({channel:'chromium',headless:true});
try{
const fresh=()=>B.newContext({viewport:{width:375,height:740},geolocation:{latitude:43.9,longitude:-69.9,accuracy:12},permissions:['geolocation'],acceptDownloads:true,timezoneId:'America/New_York',locale:'en-US'});
const tab=async(C,time='2026-12-26T23:40:00-05:00')=>{const p=await C.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()=='error'&&errs.push(m.text()));p.on('dialog',d=>d.accept());
  await p.clock.install({time:new Date(time)});await p.goto(url);await p.waitForSelector('#main h2');return p};
const C=await fresh();let P=await tab(C);
const kept=p=>p.waitForFunction(()=>!saving&&saved);
const snap=async()=>shot(await P.screenshot()),btn=(n,o={})=>P.getByRole('button',{name:n,...o}),txt=()=>P.locator('main').innerText();
const over=async n=>ok('no sideways scroll '+n,await P.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
const get=async(b,to)=>{const w=P.waitForEvent('download');await b.click();const d=await w;await d.saveAs(to);return d.suggestedFilename()};
await snap();
await btn('Paste a list').click();await P.fill('#list','Smith & <b>Sons</b>, 12 Example Rd, Bath\nMaple Apts\t22 Sample Ave\n\nDental');await btn('Add these stops').click();
ok('paste 3',await P.locator('.stop').count()==3);ok('markup escaped',await P.locator('.stop b b').count()==0);ok('address keeps comma',(await txt()).includes('12 Example Rd, Bath'));
await btn('Change route').click();await btn('Move Maple Apts up').click();ok('reorder',(await P.locator('.order b').first().innerText())=='Maple Apts');await snap();
await btn('Edit Maple Apts').click();await P.fill('#notes','Both lots first. Pile behind the dumpster.');await P.fill('#contact','Dana Reed');await P.fill('#phone','(207) 555-0142 ext 12');await P.fill('#email','dana@example.com');await btn('Save stop').click();
await btn('Add a stop').click();await P.fill('#name','Harbor Cafe');await P.fill('#address','1 Example St');await btn('Save stop').click();await btn('Finished').click();ok('4 stops',await P.locator('.stop').count()==4);
await C.route(/maps\.apple\.com|google\.com\/maps/,r=>r.fulfill({contentType:'text/html',body:'map'}));
await P.locator('.stop').first().click();const pop=P.waitForEvent('popup');await P.getByRole('link',{name:'Apple Maps'}).click();const map=await pop;await map.waitForURL(/maps\.apple\.com/);
ok('Apple Maps opens a route to the address: '+map.url(),map.url()=='https://maps.apple.com/?daddr=22%20Sample%20Ave&dirflg=d');await map.close();
ok('Google Maps link',await P.getByRole('link',{name:'Google Maps'}).getAttribute('href')=='https://www.google.com/maps/dir/?api=1&destination=22%20Sample%20Ave&travelmode=driving');
const href=n=>P.getByRole('link',{name:n}).getAttribute('href');
ok('contact shown with Call, Text and Email',(await P.locator('.note').first().innerText())=='Dana Reed\n(207) 555-0142 ext 12\ndana@example.com'&&await href('Call')=='tel:2075550142'&&await href('Text')=='sms:2075550142'&&await href('Email')=='mailto:dana@example.com');await over('stop');await snap();
await btn('Back to route').click();await P.locator('.stop').nth(2).click();ok('no address falls back to the name',(await P.getByRole('link',{name:'Apple Maps'}).getAttribute('href')).includes('daddr=Dental&'));
await btn('Add a contact for this stop').click();await P.fill('#phone','207-555-0199');await btn('Save stop').click();
ok('a contact added from the stop page shows there',(await P.locator('h2').innerText())=='Dental'&&await href('Call')=='tel:2075550199'&&await P.getByRole('link',{name:'Email'}).count()==0);await btn('Back to route').click();
ok('PDF reader loads in the background',await P.evaluate(()=>pdfLib.then(()=>1))==1);
ok('app files are stored on the phone',await P.evaluate(()=>navigator.serviceWorker.ready.then(r=>!!r.active)));await P.waitForFunction(()=>navigator.serviceWorker.controller);
await C.setOffline(true);
await P.locator('.stop').first().click();await btn('Start',{exact:true}).click();await P.clock.fastForward(1500000);
await btn('Plow',{exact:true}).click();await btn('Salt',{exact:true}).click();await btn('More salt').click();await btn('More salt').click();await P.fill('#note','=Slick by the door');
await P.setInputFiles('#photo','/tmp/p.jpg');await P.waitForSelector('#pics img');ok('timer 25 min',(await P.locator('#clock').innerText()).startsWith('25:'));await P.evaluate(()=>scrollTo(0,0));await snap();await over('visit');
await P.evaluate(()=>scrollTo(0,9999));await snap();
await btn('Done',{exact:true}).click();ok('row says done after midnight',(await P.locator('.stop').first().innerText()).includes('Done'));
ok('progress counts the done stop',(await txt()).includes('1 of 4 stops done')&&(await txt()).includes('2 bags of salt'));ok('sign shows the next stop',(await P.locator('.band .go strong').innerText())=='Smith & <b>Sons</b>'&&await P.locator('.stop.next').count()==1);
ok('sign has directions to the next stop',(await P.getByRole('link',{name:'Directions'}).getAttribute('href')).includes('destination=12%20Example%20Rd%2C%20Bath'));await over('route');
await P.locator('.stop').nth(1).click();await btn('Start',{exact:true}).click();await btn('Done',{exact:true}).click();ok('asks when no work picked',await btn('Finish anyway').isVisible());await btn('Go back').click();
await btn('Back to route').click();await P.locator('.stop').nth(2).click();await btn('Start',{exact:true}).click();await snap();await btn('Finish and start here').click();
ok('second visit running',await P.locator('#clock').isVisible());await btn('Started by mistake').click();await btn('Throw it away').click();await snap();
await btn('History').click();ok('history 2',await P.locator('.visit').count()==2);await snap();
await P.locator('.visit').last().click();ok('salt text',(await txt()).includes('Salt (2 bags)'));
await btn('Change this visit').click();await P.fill('#t1','2026-12-26T23:30');await btn('Save new times').click();await btn('Finished').click();ok('correction shown',(await txt()).includes('First recorded as'));await snap();
await btn('Send',{exact:true}).click();await P.selectOption('#who',{label:'Maple Apts'});
out.push('pdf name '+await get(btn('Make a PDF'),'/tmp/r.pdf'));ok('pdf has photo',fs.statSync('/tmp/r.pdf').size>10000);await snap();
await get(btn('Make a spreadsheet'),'/tmp/r.csv');out.push(fs.readFileSync('/tmp/r.csv','utf8'));
await P.fill('#from','2026-12-27');ok('date filter uses arrival date',(await txt()).includes('0 visits'));await P.fill('#from','');
// Docs for one account: add a PDF and a photo, read the PDF with no signal, rename, save a copy, remove.
await btn('Route',{exact:true}).click();await P.locator('.stop').first().click();ok('stop page has an empty Docs button',(await P.locator('.docs').innerText()).includes('Contract, site map, photos'));await snap();
await P.locator('.docs').click();await P.setInputFiles('#doc',['/tmp/r.pdf','/tmp/p.jpg']);await P.waitForFunction(()=>document.querySelectorAll('.visit').length==2);
ok('PDF and photo listed: '+(await P.locator('.visit').allInnerTexts()).join(' | ').replace(/\n/g,' '),/PDF, \d+ KB, added Dec 2[67], 2026/.test(await txt())&&(await txt()).includes('Photo, '));await over('docs');await snap();
await P.setInputFiles('#doc','/tmp/r.csv');await P.waitForFunction(()=>document.querySelector('#status').textContent.includes('Only photos and PDFs'));ok('other file types refused',await P.locator('.visit').count()==2);
await P.locator('.visit').first().click();await P.waitForSelector('#pages img');await P.waitForFunction(()=>!document.querySelector('#pages p'));
ok('PDF page drawn with no signal',await P.evaluate(async()=>{const i=document.querySelector('#pages img');await i.decode();return i.naturalWidth>=1200&&i.alt.startsWith('Page 1 of ')}));await over('doc');await snap();
await P.fill('#docName','Contract 2026');ok('rename shows in the heading',(await P.locator('h2').innerText())=='Contract 2026');
ok('copy is named after the doc',await get(btn('Send or save a copy'),'/tmp/d.pdf')=='Contract-2026.pdf');ok('copy matches the file that was added',fs.readFileSync('/tmp/d.pdf').equals(fs.readFileSync('/tmp/r.pdf')));
await btn('Back to docs').click();ok('new name in the list',(await P.locator('.visit strong').first().innerText())=='Contract 2026');
await P.locator('.visit').last().click();ok('photo doc shown',await P.evaluate(async()=>{const i=document.querySelector('#pages img');await i.decode();return i.naturalWidth>0}));await P.evaluate(()=>scrollTo(0,0));await snap();
await btn('Remove this doc').click();await btn('Remove it').click();ok('removed doc is gone',await P.locator('.visit').count()==1);
await btn('Back to stop').click();ok('Docs button counts files',(await P.locator('.docs').innerText()).includes('1 file'));
// Saved on the phone: a reload with no signal brings back the route, the visits, the photo, the doc and a visit that was running.
ok('header button does not ask for a backup file',(await P.locator('#fileBtn').innerText()).trim()=='Backup');
await btn('Back to route').click();await btn('Start',{exact:true}).click();await P.clock.fastForward(60000);await kept(P);await P.reload();await P.waitForSelector('.stop');
ok('opens with no signal after a reload',await P.locator('.stop').count()==4&&(await txt()).includes('2 of 4 stops done'));
ok('running visit keeps its clock: '+await P.locator('#clock').innerText(),await btn('Open visit').isVisible()&&(await P.locator('#clock').innerText()).startsWith('1:0'));await snap();
await btn('Open visit').click();await btn('Started by mistake').click();await btn('Throw it away').click();
await btn('History').click();await P.locator('.visit').last().click();ok('visits and photo come back',await P.evaluate(async()=>{const i=document.querySelector('.pics img');await i.decode();return i.naturalWidth>0})&&(await txt()).includes('First recorded as'));
await btn('Route',{exact:true}).click();await P.locator('.stop').first().click();await P.locator('.docs').click();await P.locator('.visit').first().click();await P.waitForSelector('#pages img');
await btn('Back to docs').click();await btn('Back to stop').click();ok('contact comes back after a reload',await href('Text')=='sms:2075550142');await P.locator('.docs').click();await P.locator('.visit').first().click();await P.waitForSelector('#pages img');
ok('doc comes back and opens with no signal',(await P.locator('h2').innerText())=='Contract 2026');
await P.locator('#fileBtn').click();ok('backup screen says where the log is',(await txt()).includes('saved on this phone')&&(await txt()).includes('No backup file saved yet'));await snap();
await get(btn('Save a backup file'),'/tmp/b.json');await btn('I have the file').click();ok('backup screen shows the last backup',/Last backup file: Dec 2[67], 2026/.test(await txt()));
// The phone refuses a write (out of room): the app says so and asks for a backup file, then recovers.
await P.evaluate(()=>{const put=IDBObjectStore.prototype.put;window.fix=()=>IDBObjectStore.prototype.put=put;IDBObjectStore.prototype.put=function(...a){const r=put.apply(this,a);this.transaction.abort();return r}});
await btn('Route',{exact:true}).click();await btn('Change route').click();await btn('Move Smith').first().click();await P.waitForFunction(()=>document.querySelector('#status').textContent.includes('Could not save on this phone'));
ok('a failed save asks for a backup file',(await P.locator('#fileBtn').innerText()).trim()=='Save backup');await P.locator('#fileBtn').click();ok('backup screen says the phone is not saving',(await txt()).includes('not saving the log right now'));
await P.evaluate(()=>fix());await btn('Route',{exact:true}).click();await btn('Change route').click();await btn('Move Smith').last().click();await btn('Finished').click();await kept(P);ok('saving recovers',(await P.locator('#fileBtn').innerText()).trim()=='Backup');
// Two tabs: the one that is behind shows the newer copy instead of writing over it.
const T=await tab(C);ok('second tab opens the saved log',await T.locator('.stop').count()==4);
await btn('Change route').click();await btn('Add a stop').click();await P.fill('#name','Tab One');await btn('Save stop').click();await btn('Finished').click();await kept(P);
await T.getByRole('button',{name:'Change route'}).click();await T.getByRole('button',{name:'Paste a list'}).click();await T.fill('#list','Tab Two');await T.getByRole('button',{name:'Add these stops'}).click();
await T.waitForFunction(()=>document.querySelector('#status').textContent.includes('changed in another tab'));const seen=await T.locator('.stop strong').allInnerTexts();
ok('the tab that was behind shows the newer copy',seen.length==5&&seen.includes('Tab One')&&!seen.includes('Tab Two'));await T.close();
// Site data cleared while the app is open: the next change writes the whole log back.
await P.evaluate(()=>new Promise(r=>{const tx=idb.transaction(['main','files'],'readwrite');tx.objectStore('main').clear();tx.objectStore('files').clear();tx.oncomplete=r}));
await btn('Change route').click();await btn('Edit Tab One').click();await btn('Remove from route').click();await btn('Remove it').click();await kept(P);await P.reload();await P.waitForSelector('.stop');
ok('log is written back after the saved copy was cleared',await P.locator('.stop').count()==4&&await P.evaluate(()=>db.visits.length==2&&filesIn(db).length==2&&filesIn(db).every(x=>x.src.startsWith('data:'))));
// The phone never answers when the store is opened again: the app says so instead of waiting forever, and saves again once it can.
await P.evaluate(()=>{const o=indexedDB.open;window.fix=()=>indexedDB.open=o;indexedDB.open=()=>({});idb.close()});await btn('Start',{exact:true}).click();await P.clock.fastForward(8000);
await P.waitForFunction(()=>document.querySelector('#status').textContent.includes('Could not save on this phone'));ok('a store that never answers is reported',(await P.locator('#fileBtn').innerText()).trim()=='Save backup');
await P.evaluate(()=>fix());await btn('Started by mistake').click();await btn('Throw it away').click();await kept(P);ok('saving picks up again',(await P.locator('#fileBtn').innerText()).trim()=='Backup');
// The phone drops the store while the app is in the background: the next change opens it again and is kept.
await P.evaluate(()=>idb.close());await btn('Start',{exact:true}).click();await kept(P);await P.reload();await P.waitForSelector('.stop');ok('a dropped store is opened again and the change kept',await btn('Open visit').isVisible());
await btn('Open visit').click();await btn('Started by mistake').click();await btn('Throw it away').click();await kept(P);
await C.close();P=await tab(await fresh(),'2026-12-27T01:00:00-05:00');ok('a new browser starts empty',await btn('Try it with example stops').isVisible()&&(await txt()).includes('saved on this phone'));
await btn('Open it').click();await P.setInputFiles('#open','/tmp/r.csv');await P.waitForFunction(()=>document.querySelector('#status').textContent.includes('not a backup'));ok('wrong file refused',true);
await P.setInputFiles('#open','/tmp/b.json');await P.waitForSelector('.stop');await btn('History').click();ok('visits restored',await P.locator('.visit').count()==2);await P.locator('.visit').last().click();ok('photo restored',await P.locator('.pics img').count()==1);
await btn('Route',{exact:true}).click();await P.locator('.stop').first().click();await P.locator('.docs').click();ok('doc restored from the backup',await P.locator('.visit').count()==1&&(await txt()).includes('Contract 2026'));
await P.locator('.visit').first().click();await P.waitForSelector('#pages img');ok('restored PDF opens',true);await btn('Back to docs').click();await btn('Back to stop').click();ok('contact restored from the backup',(await txt()).includes('Dana Reed')&&await href('Email')=='mailto:dana@example.com');await btn('Back to route').click();
await btn('Route',{exact:true}).click();await btn('Change route').click();await btn('Paste a list').click();await P.fill('#list','Stop\tName\tAddress\n1\tMill Lofts\t40 Sample St, Bath, ME\n2. Pine Court - 9 Test Rd, Brunswick, ME\n12 Example Rd');await btn('Add these stops').click();
const names=await P.locator('.stop strong').allInnerTexts();ok('sheet rows and numbered lines: '+names.slice(-3).join(' | '),names.length==7&&names.slice(-3).join('|')=='Mill Lofts|Pine Court|12 Example Rd');
const adds=await P.locator('.stop small').allInnerTexts();ok('addresses kept whole',adds[4]=='40 Sample St, Bath, ME'&&adds[5]=='9 Test Rd, Brunswick, ME');await snap();
ok('done marks come back from the backup',(await txt()).includes('2 of 7 stops done'));
await btn('Start',{exact:true}).click();ok('Start on the sign opens the running visit',await P.locator('#clock').isVisible()&&(await txt()).includes('Dental'));await btn('Back to route').click();
ok('sign shows the running visit',await btn('Open visit').isVisible()&&(await P.locator('#clock').innerText()).startsWith('0:0'));await btn('Open visit').click();await btn('Started by mistake').click();await btn('Throw it away').click();
await btn('Start a new round').click();await btn('Start over').click();ok('new round clears the done marks',(await txt()).includes('0 of 7 stops done')&&(await P.locator('.band .go strong').innerText())=='Maple Apts');
await btn('History').click();ok('new round keeps the history',await P.locator('.visit').count()==2);await btn('Route',{exact:true}).click();
await kept(P);await P.reload();await P.waitForSelector('.stop');ok('a log opened from a backup file is saved too',await P.locator('.stop').count()==7&&(await txt()).includes('0 of 7 stops done')&&await P.evaluate(()=>db.visits.length==2&&filesIn(db).length==2&&filesIn(db).every(x=>x.src.startsWith('data:'))));
await P.setViewportSize({width:1280,height:800});await btn('Route',{exact:true}).click();await over('desktop');await snap();
}catch(e){out.push('STOPPED '+e.message)}finally{await B.close()}
out.push('errors '+JSON.stringify(errs));return out.join('\n')}
