'use strict';
/* =============== HELPERS =============== */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const clone=o=>JSON.parse(JSON.stringify(o));
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>(b%36).toString(36)).join('')+Date.now().toString(36).slice(-4);
const svg=(k,cls='')=>`<svg class="${cls}" aria-hidden="true"><use href="#ic-${k}"/></svg>`;
/* Dates are always the phone's local date. toISOString() would give tomorrow's date after 7 PM Eastern. */
const isoLocal=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function fmtDay(iso){
 const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(iso||'');if(!m)return iso||'';
 return new Date(+m[1],m[2]-1,+m[3]).toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric'});
}
const fmtTime=ts=>new Date(ts).toLocaleDateString('en-US',{month:'short',day:'numeric'});
function addBusinessDays(d,n){const x=new Date(d);while(n>0){x.setDate(x.getDate()+1);if(x.getDay()%6)n--;}return x;}
function toast(msg,ms){
 const t=$('#toast');
 /* Opened again each time, so the message also shows above an open dialog. */
 if(t.showPopover){if(t.matches(':popover-open'))t.hidePopover();t.showPopover();}
 $('#toastMsg').textContent=msg;t.classList.add('show');clearTimeout(t._t);
 t._t=setTimeout(()=>t.classList.remove('show'),ms||Math.max(2200,msg.length*65));
}

/* =============== PHOTOS (IndexedDB) =============== */
const PhotoStore=(()=>{
 const STORE='blobs',urls=new Map();let dbp=null;
 function open(){
  return dbp||(dbp=new Promise(res=>{
   try{
    const rq=indexedDB.open('encs_photos_v1',1);
    rq.onupgradeneeded=()=>rq.result.createObjectStore(STORE);
    rq.onsuccess=()=>{rq.result.onclose=()=>{dbp=null;};res(rq.result);};
    rq.onerror=()=>{dbp=null;res(null);};
   }catch(e){dbp=null;res(null);}
  }));
 }
 async function run(mode,fn){
  const db=await open();if(!db)throw new Error('Photo storage is not available');
  return new Promise((res,rej)=>{
   const tx=db.transaction(STORE,mode),rq=fn(tx.objectStore(STORE));
   tx.oncomplete=()=>res(rq&&rq.result);
   tx.onerror=tx.onabort=()=>rej(tx.error||new Error('Photo storage failed'));
  });
 }
 /* Rejects when the photo could not be written, so the caller never shows a photo that is not saved. */
 async function save(id,blob){await run('readwrite',s=>s.put(blob,id));drop(id);}
 async function getBlob(id){
  if(!id)return null;
  if(/^data:image\//.test(id))return dataURLToBlob(id);
  try{return (await run('readonly',s=>s.get(id)))||null;}catch(e){return null;}
 }
 async function getURL(id){
  if(!id)return '';
  if(/^data:image\//.test(id))return id;
  if(urls.has(id))return urls.get(id);
  const b=await getBlob(id);if(!b)return '';
  if(!urls.has(id))urls.set(id,URL.createObjectURL(b));
  return urls.get(id);
 }
 function drop(id){if(urls.has(id)){URL.revokeObjectURL(urls.get(id));urls.delete(id);}}
 async function remove(id){drop(id);try{await run('readwrite',s=>s.delete(id));}catch(e){}}
 return {save,getBlob,getURL,remove};
})();

async function downscale(blob,maxEdge=1280,q=0.72){
 const url=URL.createObjectURL(blob);
 try{
  const img=new Image();img.src=url;
  try{await img.decode();}catch(e){throw new Error('That file is not a photo this phone can read');}
  const sc=Math.min(1,maxEdge/Math.max(img.naturalWidth,img.naturalHeight));
  const cv=document.createElement('canvas');
  cv.width=Math.max(1,Math.round(img.naturalWidth*sc));cv.height=Math.max(1,Math.round(img.naturalHeight*sc));
  const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);cx.drawImage(img,0,0,cv.width,cv.height);
  const out=await new Promise(r=>cv.toBlob(r,'image/jpeg',q));
  if(!out)throw new Error('Could not process that photo');
  return out;
 }finally{URL.revokeObjectURL(url);}
}
const blobToDataURL=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b);});
function dataURLToBlob(u){
 const m=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(u||'');if(!m)return null;
 const s=atob(m[2]),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);
 return new Blob([a],{type:m[1]});
}

/* =============== SAVED DATA (localStorage) ===============
   The key names are from the first version of the app. Do not change them: walks on phones are stored under them. */
const lsGet=k=>{try{return localStorage.getItem(k);}catch(e){return null;}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v);return true;}catch(e){return false;}};
const lsDel=k=>{try{localStorage.removeItem(k);}catch(e){}};
let REP=null;try{REP=JSON.parse(lsGet('encs_rep')||'null');}catch(e){}
if(!REP||!REP.email)REP=null;
const DBKEY=REP?'encs_fc_v2_'+REP.email:'encs_field_console_v1';
const DRAFTKEY=REP?'encs_walk_draft_v2_'+REP.email:'encs_walk_draft_v1';
const OUTKEY='encs_outdoor',REPNAMEKEY='encs_rep_name';
let DB={walks:[],settings:{}};

function loadDB(){
 const raw=lsGet(DBKEY);let d=null;
 if(raw){
  try{d=JSON.parse(raw);}
  catch(e){lsSet(DBKEY+'_unreadable_'+Date.now(),raw);toast('Saved walks could not be read. A copy was kept.',6000);}
 }
 DB={walks:[],settings:{},...(d&&typeof d==='object'?d:{})};
 if(!Array.isArray(DB.walks))DB.walks=[];
 DB.walks=DB.walks.map(cleanWalkRecord).filter(Boolean);
 if(!DB.settings||typeof DB.settings!=='object')DB.settings={};
 if(!DB.settings.gdrive||typeof DB.settings.gdrive!=='object')DB.settings.gdrive={folder:'Security Site Walks',folderId:''};
 if(typeof DB.settings.gdrive.folder!=='string')DB.settings.gdrive.folder='Security Site Walks';
 const icp=DB.settings.icpCat;
 LISTS.icpCat=Array.isArray(icp)&&icp.length?icp.map(String):DEFAULT_ICP.slice();
}
/* Returns false when the phone refused the write. Callers must not clear the walk in that case. */
function saveDB(){
 const ok=lsSet(DBKEY,JSON.stringify(DB));
 if(!ok)toast('NOT SAVED: phone storage is full. Download a backup, then delete old walks.',7000);
 return ok;
}

/* Walks come from old app versions and from backup files, so force every part into a safe shape. */
const isObj=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const idOK=s=>typeof s==='string'&&/^[\w-]{1,64}$/.test(s);
const photoOK=s=>idOK(s)||(typeof s==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s));
function cleanWalk(w){
 w=isObj(w)?w:{};
 const o={v:2,fields:{},pd:{},tables:{},photos:{},plans:{},med:{}};
 for(const [k,v] of Object.entries(isObj(w.fields)?w.fields:{})){
  if(Array.isArray(v))o.fields[k]=v.map(String);
  else if(v===true||typeof v==='string'||typeof v==='number')o.fields[k]=v===true?true:String(v);
 }
 moveRetired(o.fields);if(w.v!==2)tickCurrent(o.fields);
 for(const [k,v] of Object.entries(isObj(w.pd)?w.pd:{}))if(Array.isArray(v))
  o.pd[k]=v.filter(isObj).map(x=>({plat:x.plat==='S2 (On-Prem)'?'LenelS2':String(x.plat),crit:String(x.crit)}));
 for(const [k,v] of Object.entries(isObj(w.tables)?w.tables:{}))if(Array.isArray(v))o.tables[k]=v.map(r=>{
  const c={};for(const [ck,cv] of Object.entries(isObj(r)?r:{})){if(ck==='_photo'){if(photoOK(cv))c._photo=cv;}
   else if(ck==='_more'){const l=(Array.isArray(cv)?cv:[]).filter(photoOK);if(l.length)c._more=l;}else if(cv!=null&&typeof cv!=='object')c[ck]=String(cv);}
  return c;});
 for(const [k,v] of Object.entries(isObj(w.photos)?w.photos:{}))if(Array.isArray(v))o.photos[k]=v.filter(photoOK);
 for(const [k,v] of Object.entries(isObj(w.plans)?w.plans:{}))if(SCHEMA[k]&&Array.isArray(v))
  o.plans[k]=v.filter(p=>isObj(p)&&photoOK(p.photo)).map(p=>({id:idOK(p.id)?p.id:uid(),name:String(p.name||''),photo:p.photo,
   zoom:Math.min(4,Math.max(1,+p.zoom||1)),
   pins:(Array.isArray(p.pins)?p.pins:[]).filter(isObj).map(q=>({n:Math.round(+q.n),x:+q.x,y:+q.y}))
    .filter(q=>q.n>=1&&q.n<=MAXPIN&&q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1)}));
 for(const [k,v] of Object.entries(isObj(w.med)?w.med:{}))if('cab'.includes(v)&&v)o.med[k]=v;
 return o;
}
const MAXPIN=500;
/* Walks from before the current system checkbox: tick it where the rep already answered its questions. */
function tickCurrent(F){
 CURRENT.concat(PFQ.filter(q=>q.showIf).map(q=>({k:'cctv_'+q.k,showIf:q.showIf}))).forEach(f=>{
  if(F[f.k]==null||F[f.k]===''||F[f.k]==='No')return;
  const x=f.showIf.split('=')[1],a=[].concat(F.pv_current||[]);if(!a.includes(x))F.pv_current=[...a,x];
 });
 if(F.pv_curbrand&&!F.pv_current)F.pv_current=['Unknown'];
}
/* Moves answers of removed questions to the question that replaced them. Nothing is dropped. */
function moveRetired(F){
 const low=x=>String(x).trim().toLowerCase();
 for(const [k,m] of Object.entries(RETIRED)){
  const v=F[k];if(v==null||v===''||(!m.to&&!m.add))continue;
  if(m.add){const [t,x]=m.add,a=[].concat(F[t]||[]);if(!a.includes(x))a.push(x);F[t]=a;}
  else if(F[m.to]==null||F[m.to]==='')F[m.to]=v;
  else if(v!==true&&!low(F[m.to]).includes(low(v)))F[m.to]+=`; ${m.from?m.from+': ':''}${v}`;
  delete F[k];
 }
 if(F.burg_chekt&&!F.burg_monplan){F.burg_monplan='Chekt video verification';delete F.burg_chekt;}
 if(typeof F.cctv_q_view==='string')F.cctv_q_view=[F.cctv_q_view];
}
function cleanWalkRecord(w){
 if(!isObj(w)||!idOK(w.id))return null;
 const o={id:w.id,created:+w.created||Date.now(),updated:+w.updated||+w.created||Date.now(),company:String(w.company||''),
  sys:Object.keys(SCHEMA).filter(k=>(Array.isArray(w.sys)?w.sys:[]).includes(k)),walk:cleanWalk(w.walk),dirty:!!w.dirty};
 if(Number.isFinite(w.gaps))o.gaps=w.gaps;
 if(Number.isFinite(w.score))o.score=w.score;
 if(Number.isFinite(w.missing))o.missing=w.missing;
 if(isObj(w.rep))o.rep={name:String(w.rep.name||''),email:String(w.rep.email||'')};
 if(isObj(w.drive)){o.drive={up:isObj(w.drive.up)?w.drive.up:{}};if(idOK(w.drive.folderId))o.drive.folderId=w.drive.folderId;if(+w.drive.syncedAt)o.drive.syncedAt=+w.drive.syncedAt;}
 return o;
}
/* Photos of one camera, door or device. _photo holds the first and _more the others, so older walks still open. */
const rowPhotos=r=>r?[r._photo,...(r._more||[])].filter(Boolean):[];
function setRowPhotos(r,ids){
 if(ids[0])r._photo=ids[0];else delete r._photo;
 if(ids.length>1)r._more=ids.slice(1);else delete r._more;
}
function walkPhotoIds(k){
 const ids=[];k=k||{};
 Object.values(k.photos||{}).forEach(a=>(a||[]).forEach(x=>ids.push(x)));
 Object.values(k.tables||{}).forEach(rows=>(rows||[]).forEach(r=>ids.push(...rowPhotos(r))));
 Object.values(k.plans||{}).forEach(a=>(a||[]).forEach(p=>{if(p&&p.photo)ids.push(p.photo);}));
 return ids;
}
/* Deletes photos only when no saved walk, draft or open walk on this phone still uses them. */
async function releasePhotos(ids,open){
 let held=JSON.stringify(open||{});
 try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^encs_(fc|field|walk)/.test(k))held+=localStorage.getItem(k);}}catch(e){return;}
 for(const id of new Set(ids))if(idOK(id)&&!held.includes('"'+id+'"'))await PhotoStore.remove(id);
}
