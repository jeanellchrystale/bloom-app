/* Bloom offline support: open instantly from the cache, check for a new version in the background */
const C='bloom-app';
const SHELL=['./','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
let check=Promise.resolve(false);
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data&&e.data.t=='bloom-check')e.waitUntil(check.then(n=>{if(n)e.source.postMessage({t:'bloom-update'})}))});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
 const nav=r.mode==='navigate',key=nav?'./':r;
 const job=caches.open(C).then(async c=>{const hit=await c.match(key),old=hit&&nav?hit.clone():null;
  const net=fetch(nav?'./':r,{cache:'no-cache'}).then(async res=>{let changed=false;if(res&&res.ok){if(old)changed=(await old.text())!==(await res.clone().text());await c.put(key,res.clone())}return{res,changed}}).catch(()=>({res:hit,changed:false}));
  return{hit,net}});
 if(nav)check=job.then(j=>j.hit?j.net.then(x=>x.changed):false);
 e.respondWith(job.then(j=>j.hit||j.net.then(x=>x.res)));
 e.waitUntil(job.then(j=>j.net));
});
/* reminders: tapping a notification opens Bloom on the right page */
self.addEventListener('notificationclick',e=>{e.notification.close();const u=(e.notification.data&&e.notification.data.url)||'';
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>{for(const c of L){if('focus' in c){c.postMessage({t:'bloom-go',u});return c.focus()}}return self.clients.openWindow('./'+u)}))});
/* reminders when Bloom is closed: a sealed message arrives from the reminder service, the browser unlocks it, we show it */
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={t:'Bloom',b:e.data?e.data.text():''}}
 const tag=d.tag||'bloom';
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(W=>{
  /* family news while Bloom is open on screen: Bloom shows it itself */
  if(d.fam&&W.some(c=>c.focused||c.visibilityState=='visible'))return;
  return Promise.all([
  self.registration.showNotification(d.t||'Bloom reminder',{body:d.b||'',tag,icon:'icon-192.png',badge:'icon-192.png',data:{url:d.u||''}}),
  caches.open('bloom-push').then(async c=>{const r=await c.match('./__pushseen');let L=[];try{L=r?await r.json():[]}catch(x){}L.push(tag);await c.put('./__pushseen',new Response(JSON.stringify(L.slice(-200)),{headers:{'content-type':'application/json'}}))}).catch(()=>{})])}))});
