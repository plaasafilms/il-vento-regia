// Decifra al volo i file sotto s/ con la chiave ricavata dalla password. Senza chiave rimanda alla pagina della password.
const RAD=new URL('./',self.location).pathname,SITO=RAD+'s/',enc=new TextEncoder();let mem=null;
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
const chiave=()=>new Promise((s,n)=>{const r=indexedDB.open('area',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onerror=()=>n(r.error);r.onsuccess=()=>{const d=r.result,q=d.transaction('k').objectStore('k').get('chiave');q.onsuccess=()=>{d.close();s(q.result)};q.onerror=()=>{d.close();n(q.error)}}});
const apri=async(b,k,aad)=>{b=new Uint8Array(b);return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12),additionalData:enc.encode(aad)},k,b.subarray(12)))};
async function stato(nuovo){
  if(mem&&!nuovo&&mem.fino>Date.now())return mem;
  const v=await chiave();if(!v||v.fino<Date.now()){mem=null;return null}
  const r=await fetch(RAD+'m.bin',{cache:'no-store'});if(!r.ok)throw Error('rete');
  try{mem={k:v.k,fino:v.fino,...JSON.parse(new TextDecoder().decode(await apri(await r.arrayBuffer(),v.k,'manifest')))}}catch(e){mem=null}
  return mem}
const fuori=()=>Response.redirect(RAD,302);
async function dai(req,url){
  const nav=req.mode==='navigate';let s;try{s=await stato(nav)}catch(e){return new Response('Connessione assente',{status:503})}
  if(!s)return nav?fuori():new Response('',{status:403});
  let p=decodeURIComponent(url.pathname.slice(SITO.length)).normalize('NFC');if(p===''||p.endsWith('/'))p+='index.html';
  const f=Object.hasOwn(s.file,p)?s.file[p]:null;if(!f)return new Response('File non trovato',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  const [id,len,tipo]=f,n=Math.ceil(len/s.pezzo);let a=0,z=len-1,st=200;
  const h={'Content-Type':tipo,'Accept-Ranges':'bytes','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
  const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range')||'');
  if(m&&(m[1]||m[2])){if(m[1]===''){a=Math.max(0,len-Number(m[2]))}else{a=Number(m[1]);if(m[2])z=Math.min(z,Number(m[2]))}
    if(a>z)return new Response('',{status:416,headers:{'Content-Range':`bytes */${len}`}});st=206;h['Content-Range']=`bytes ${a}-${z}/${len}`}
  h['Content-Length']=String(Math.max(0,z-a+1));if(req.method==='HEAD'||!len)return new Response(null,{status:st,headers:h});
  let i=Math.floor(a/s.pezzo);const ult=Math.floor(z/s.pezzo);
  const corpo=new ReadableStream({async pull(c){try{
    const r=await fetch(`${RAD}d/${id}.${i}`);if(!r.ok)throw Error('rete');
    const b=await apri(await r.arrayBuffer(),s.k,`${id}:${i}:${n}`),o=i*s.pezzo;c.enqueue(b.slice(Math.max(0,a-o),Math.min(b.length,z-o+1)));if(i++>=ult)c.close()}catch(e){c.error(e)}}},{highWaterMark:0});
  return new Response(corpo,{status:st,headers:h})}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin===location.origin&&u.pathname.startsWith(SITO)&&['GET','HEAD'].includes(e.request.method))e.respondWith(dai(e.request,u))});
