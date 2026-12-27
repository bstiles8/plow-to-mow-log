// Stores the app's files on the phone so it opens with no signal. build.sh stamps a new name on every build, which is what makes a phone pick up a new version.
const CACHE='plow-__BUILD__',FILES=['./','./index.html','./style.css','./app.js','./jspdf.js','./pdf.js','./pdf.worker.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
// Each file is asked for under the new name so the host cannot hand back a copy from the build before.
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>Promise.all(FILES.map(f=>fetch(f+'?'+CACHE,{cache:'reload'}).then(r=>{if(!r.ok)throw Error(f);return c.put(f,r)})))).then(()=>self.skipWaiting())));
// Other apps on the same address keep their own stored files.
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('plow-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
