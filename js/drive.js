'use strict';
/* =============== GOOGLE SIGN-IN + DRIVE ===============
   Every rep signs in with Google, and walks go to that rep's own Drive. Put the Google OAuth Client ID
   here so reps never have to type it. It is not a secret. While there is no ID, the app cannot ask for sign-in. */
const DEFAULT_CLIENT_ID='360107609427-ma4hc8pgorvs3k1d8h76ssdgktjc35sq.apps.googleusercontent.com';
const GSCOPE='openid email profile https://www.googleapis.com/auth/drive.file';
const GAPI='https://www.googleapis.com/',FOLDERMIME='application/vnd.google-apps.folder';
let gdToken=null,gdExp=0,syncBusy=false,syncAgain=false;
const tokenOK=()=>!!gdToken&&Date.now()<gdExp;
const getClientId=()=>(DEFAULT_CLIENT_ID||lsGet('encs_gclient')||'').trim();
function setClientId(v){lsSet('encs_gclient',(v||'').trim());gdToken=null;}
function gdLoadLib(){
 if(window.google&&google.accounts&&google.accounts.oauth2)return Promise.resolve();
 return loadScript('https://accounts.google.com/gsi/client').catch(()=>{throw new Error('Could not reach Google. Check your connection.');});
}
async function gdUser(t){
 const r=await fetch(GAPI+'oauth2/v3/userinfo',{headers:{Authorization:'Bearer '+t}});
 if(!r.ok)throw new Error('Could not read your Google account');return r.json();
}
async function gdAuth({force=false,anyone=false}={}){
 if(!force&&tokenOK())return gdToken;
 if(!getClientId())throw new Error('Google is not set up yet. Add the Client ID in Settings.');
 await gdLoadLib();
 const t=await new Promise((res,rej)=>{
  const cfg={client_id:getClientId(),scope:GSCOPE,callback:r=>r.error?rej(new Error(r.error_description||r.error)):res(r),
   error_callback:e=>rej(new Error(e&&e.type==='popup_failed_to_open'?'Google sign-in was blocked. Tap Sync.':'Google sign-in was cancelled'))};
  if(REP&&!anyone)cfg.login_hint=REP.email;
  google.accounts.oauth2.initTokenClient(cfg).requestAccessToken({prompt:REP&&!anyone?'':'select_account'});
 });
 if(!google.accounts.oauth2.hasGrantedAllScopes(t,'https://www.googleapis.com/auth/drive.file'))throw new Error('Tick the Google Drive box when you sign in, so walks can be saved.');
 if(REP&&!anyone){const u=await gdUser(t.access_token);if((u.email||'').toLowerCase()!==REP.email)throw new Error('Wrong Google account. Sign in as '+REP.email);}
 gdToken=t.access_token;gdExp=Date.now()+((+t.expires_in||3600)-60)*1000;return gdToken;
}
/* Sign-in moves walks made without it into the rep's own list. Older CRM records in the same place are kept. */
function adoptLocal(email){
 [['encs_field_console_v1','encs_fc_v2_'+email],['encs_walk_draft_v1','encs_walk_draft_v2_'+email]].forEach(([from,to])=>{
  const v=lsGet(from);if(v&&!lsGet(to)&&lsSet(to,v))lsDel(from);});
 /* The rep already has a list on this phone: add the walks, and an open walk, to it. */
 const read=k=>{try{const o=JSON.parse(lsGet(k)||'null');return isObj(o)?o:null;}catch(e){return null;}};
 const FROM='encs_field_console_v1',TO='encs_fc_v2_'+email,DR='encs_walk_draft_v1',a=read(FROM),b=read(TO),d=read(DR);if(!b)return;
 const mine=Array.isArray(b.walks)?b.walks:[],have=new Set(mine.map(w=>w&&w.id));
 const add=(a&&Array.isArray(a.walks)?a.walks:[]).filter(w=>w&&!have.has(w.id)).map(w=>({...w,dirty:true}));
 const open=d&&isObj(d.walk)&&!isEmptyWalk(cleanWalk(d.walk),d.sys);
 if(open)add.push({id:uid(),created:+d.ts||Date.now(),updated:+d.ts||Date.now(),company:G(cleanWalk(d.walk),'pv_company')||'Open walk',sys:d.sys,walk:d.walk,dirty:true});
 if(!add.length||!lsSet(TO,JSON.stringify({...b,walks:[...add,...mine]})))return;
 if(a)lsSet(FROM,JSON.stringify({...a,walks:[]}));
 if(open)lsDel(DR);
}
async function repSignIn(clientId){
 try{
  if(clientId)setClientId(clientId);
  const u=await gdUser(await gdAuth({force:true,anyone:true}));if(!u.email)throw new Error('Could not read your Google account');
  saveDraft();const email=u.email.toLowerCase();
  if(!REP)adoptLocal(email);
  if(!lsSet('encs_rep',JSON.stringify({email,name:u.name||u.email})))throw new Error('This browser does not allow saving. Turn off private browsing.');
  leaving=true;location.reload();
 }catch(e){toast(e.message||'Sign-in failed',5000);}
}
function repSignOut(){
 const n=DB.walks.filter(needsSync).length;
 if(!confirm((n?n+' walk(s) are not on Google Drive yet. ':'')+'Sign out? Your walks stay on this phone and come back when you sign in again.'))return;
 saveDraft();lsDel('encs_rep');lsDel('encs_skip');gdToken=null;leaving=true;location.reload();
}
async function gdFetch(url,opts={}){
 const t=await gdAuth();
 const r=await fetch(url,{...opts,headers:{Authorization:'Bearer '+t,...opts.headers}});
 if(!r.ok){
  if(r.status===401)gdToken=null;
  let why='';try{why=(await r.json()).error.errors[0].reason;}catch(e){}
  const er=new Error(r.status===401?'Google sign-in expired. Tap Sync.':why==='storageQuotaExceeded'?'Your Google Drive is full':'Google Drive error '+r.status);er.status=r.status;throw er;
 }
 return r;
}
const gdJSON=async(u,o)=>(await gdFetch(u,o)).json();
const gdQ=v=>String(v).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
const gdFind=async q=>{const l=await gdJSON(GAPI+'drive/v3/files?fields=files(id)&orderBy=createdTime&q='+encodeURIComponent(q+' and trashed=false'));return l.files&&l.files[0]&&l.files[0].id;};
const gdMkdir=async meta=>(await gdJSON(GAPI+'drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mimeType:FOLDERMIME,...meta})})).id;
const driveSafe=v=>String(v).replace(/[\\/:*?"<>|]/g,'-').slice(0,120);
async function gdRoot(){
 const g=DB.settings.gdrive,name=(g.folder||'').trim()||'Security Site Walks';
 if(g.folderId){
  try{const f=await gdJSON(GAPI+'drive/v3/files/'+g.folderId+'?fields=id,name,trashed');if(!f.trashed&&f.name===name)return g.folderId;}
  catch(e){if(e.status!==404)throw e;}
 }
 g.folderId=await gdFind(`name='${gdQ(name)}' and mimeType='${FOLDERMIME}'`)||await gdMkdir({name});
 saveDB();return g.folderId;
}
async function gdUpsert(parent,name,mime,blob){
 const id=await gdFind(`name='${gdQ(name)}' and '${parent}' in parents`),meta=id?{name}:{name,parents:[parent]};
 const url=GAPI+'upload/drive/v3/files'+(id?'/'+id:''),method=id?'PATCH':'POST';
 if(blob.size<4.5e6){
  const b='ssw'+uid(),body=new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`,blob,`\r\n--${b}--`]);
  await gdFetch(url+'?uploadType=multipart&fields=id',{method,headers:{'Content-Type':'multipart/related; boundary='+b},body});return;
 }
 /* Google limits the simple upload to 5 MB, so larger files use a resumable session. */
 const s=await gdFetch(url+'?uploadType=resumable&fields=id',{method,headers:{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':mime},body:JSON.stringify(meta)});
 const to=s.headers.get('Location');if(!to)throw new Error('Google Drive did not accept the upload');
 const r=await fetch(to,{method:'PUT',headers:{'Content-Type':mime},body:blob});if(!r.ok)throw new Error('Google Drive error '+r.status);
}
async function gdBackup(){
 const btn=$('#gdBackup');if(btn)btn.disabled=true;
 try{
  await gdAuth();toast('Saving backup to Google Drive…',60000);
  await gdUpsert(await gdRoot(),`SiteWalk_Backup_${isoLocal()}.json`,'application/json',await backupBlob());
  DB.settings.lastBackup=Date.now();saveDB();toast('Backup saved to Drive: '+DB.settings.gdrive.folder);
 }catch(e){toast(e.message||'Drive backup failed',5000);}
 finally{if(btn)btn.disabled=false;}
}

/* ---- each walk gets its own Drive folder ---- */
const needsSync=w=>!!w.dirty||!(w.drive&&w.drive.syncedAt);
async function syncOne(id){
 const live=()=>DB.walks.find(x=>x.id===id);
 const w=clone(live()),drive=w.drive||{};let up={...(drive.up||{})},folder=drive.folderId;
 /* Work on a copy: the rep can edit or start another walk while this uploads. */
 const note=(more={})=>{const l=live();if(l){l.drive={...(l.drive||{}),folderId:folder,up,...more};saveDB();}};
 const root=await gdRoot();
 if(folder){
  try{if((await gdJSON(GAPI+'drive/v3/files/'+folder+'?fields=trashed')).trashed)folder='';}
  catch(e){if(e.status!==404)throw e;folder='';}
 }
 if(!folder){
  up={};
  folder=await gdFind(`appProperties has { key='walkId' and value='${gdQ(id)}' }`)
   ||await gdMkdir({name:driveSafe((w.company||'Walk')+' — '+isoLocal(new Date(w.created))),parents:[root],appProperties:{walkId:id}});
  note();
 }
 const d=scoped(w.walk,w.sys);
 if(w.rep&&w.rep.name&&!d.fields.site_rep)d.fields.site_rep=w.rep.name;
 const meta={rep:w.rep||{name:REP.name,email:REP.email},saved:new Date(w.updated).toISOString(),company:w.company,systems:w.sys,walk:w.walk};
 await gdUpsert(folder,'walk.json','application/json',new Blob([JSON.stringify(meta,null,1)],{type:'application/json'}));
 await gdUpsert(folder,'Proposal.pdf','application/pdf',await buildPdf(d,w.sys,false));
 await gdUpsert(folder,'Internal copy.pdf','application/pdf',await buildPdf(d,w.sys,true));
 const jobs=[],taken=new Set();
 const add=(name,pid)=>{let n=name,i=2;while(taken.has(n))n=`${name} (${i++})`;taken.add(n);jobs.push([n+'.jpg',pid]);return n;};
 (d.photos.site_photos||[]).forEach((p,i)=>add('Site photo '+(i+1),p));
 w.sys.forEach(sys=>{const t=sysTable(sys);if(t)(d.tables[t.key]||[]).forEach((r,i)=>{rowPhotos(r).forEach(p=>add((t.opt?driveSafe(SCHEMA[sys].name)+' - ':'')+t.unit+' '+(i+1),p));});});
 for(const [sys,list] of Object.entries(d.plans||{}))for(const pl of list){
  const base=add(driveSafe('Plan - '+SCHEMA[sys].name+' - '+(pl.name||'plan')),pl.photo);
  if(pl.pins.length){const u=await planComposite(pl);if(u)await gdUpsert(folder,base+' (pins).jpg','image/jpeg',dataURLToBlob(u));}
 }
 for(const [name,pid] of jobs){
  if(up[name]===pid)continue;
  const b=await PhotoStore.getBlob(pid);if(!b)continue;
  await gdUpsert(folder,name,'image/jpeg',b);up[name]=pid;note();
 }
 const l=live();if(l){if(l.updated===w.updated)l.dirty=false;note({syncedAt:Date.now()});}
}
async function syncWalks(interactive){
 if(!REP||!getClientId())return;
 /* A walk saved while a sync runs goes out in a second pass. */
 if(syncBusy){syncAgain=true;return;}
 const todo=DB.walks.filter(needsSync).map(w=>w.id);
 if(!todo.length){if(interactive)toast('All walks are on Google Drive');return;}
 if(!navigator.onLine){if(interactive)toast('No signal. Tap Sync when you are back online.');return;}
 if(!interactive&&!tokenOK())return;
 syncBusy=true;syncAgain=false;let ok=0,fail=0,err='';
 try{
  await gdAuth();
  for(const [i,id] of todo.entries()){
   if(!DB.walks.some(w=>w.id===id))continue;
   toast(`Saving to Google Drive ${i+1} of ${todo.length}…`,60000);
   try{await syncOne(id);ok++;}catch(e){fail++;err=e.message||'error';if(!tokenOK())break;}
  }
 }catch(e){fail=todo.length;err=e.message||'error';}
 finally{syncBusy=false;}
 toast(fail?`${ok} saved to Drive, ${fail} not saved. ${err}`:`${ok} walk${ok===1?'':'s'} saved to Google Drive`,fail?6000:0);
 refreshLists();
 if(syncAgain&&!fail)syncWalks(false);
}
window.addEventListener('online',()=>syncWalks(false));
