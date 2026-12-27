'use strict';
/* Keeps a copy of the app on the phone, so it opens with no signal.
   Online, each page load gets the newest files. With no signal, or after 3 seconds, it uses the copy.
   One page load never mixes the two. If you add or remove a file, update this list and the version. */
const CACHE='site-walk-v2',WAIT=3000;
const FILES=[
 'index.html',
 'Field_Console_Drive.html',
 'css/app.css',
 'manifest.webmanifest',
 'js/app.js',
 'js/drive.js',
 'js/report.js',
 'js/schema.js',
 'js/store.js',
 'icons/icon.svg',
 'icons/icon-180.png',
 'icons/icon-192.png',
 'icons/icon-512.png',
 'vendor/fonts/barlow-semi-condensed-latin-500-normal.woff2',
 'vendor/fonts/barlow-semi-condensed-latin-600-normal.woff2',
 'vendor/fonts/barlow-semi-condensed-latin-700-normal.woff2',
 'vendor/fonts/inter-latin-wght-normal.woff2',
 'vendor/fonts/roboto-mono-latin-wght-normal.woff2',
 'vendor/jspdf.plugin.autotable.min.js',
 'vendor/jspdf.umd.min.js',
 'vendor/pdfjs/pdf.min.mjs',
 'vendor/pdfjs/pdf.worker.min.mjs',
 'vendor/pdfjs/standard_fonts/FoxitDingbats.pfb',
 'vendor/pdfjs/standard_fonts/FoxitFixed.pfb',
 'vendor/pdfjs/standard_fonts/FoxitFixedBold.pfb',
 'vendor/pdfjs/standard_fonts/FoxitFixedBoldItalic.pfb',
 'vendor/pdfjs/standard_fonts/FoxitFixedItalic.pfb',
 'vendor/pdfjs/standard_fonts/FoxitSerif.pfb',
 'vendor/pdfjs/standard_fonts/FoxitSerifBold.pfb',
 'vendor/pdfjs/standard_fonts/FoxitSerifBoldItalic.pfb',
 'vendor/pdfjs/standard_fonts/FoxitSerifItalic.pfb',
 'vendor/pdfjs/standard_fonts/FoxitSymbol.pfb',
 'vendor/pdfjs/standard_fonts/LiberationSans-Bold.ttf',
 'vendor/pdfjs/standard_fonts/LiberationSans-BoldItalic.ttf',
 'vendor/pdfjs/standard_fonts/LiberationSans-Italic.ttf',
 'vendor/pdfjs/standard_fonts/LiberationSans-Regular.ttf',
 'vendor/pdfjs/wasm/jbig2.wasm',
 'vendor/pdfjs/wasm/openjpeg.wasm',
 'vendor/pdfjs/wasm/qcms_bg.wasm'
];
const offlineClients=new Set();
self.addEventListener('install',e=>{
 self.skipWaiting();
 e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))));
});
self.addEventListener('activate',e=>{
 e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('site-walk-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
async function network(req,ms){
 const ac=new AbortController(),t=ms&&setTimeout(()=>ac.abort(),ms);
 try{
  const r=await fetch(req,{signal:ac.signal});
  if(r.ok&&!r.redirected){const copy=r.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{});}
  return r;
 }finally{clearTimeout(t);}
}
const saved=req=>caches.match(req,{cacheName:CACHE,ignoreSearch:true});
async function page(e){
 try{const r=await network(e.request,WAIT);if(r.status<500)return r;}catch(x){}
 const r=await saved(e.request)||await saved('Field_Console_Drive.html');
 if(r){offlineClients.add(e.resultingClientId);return r;}
 return fetch(e.request);
}
async function asset(e){
 if(offlineClients.has(e.clientId)){const r=await saved(e.request);if(r)return r;}
 try{return await network(e.request);}
 catch(x){const r=await saved(e.request);if(r)return r;throw x;}
}
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(e.request.mode==='navigate'?page(e):asset(e));
});
