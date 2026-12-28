'use strict';
/* =============== THE OPEN WALK =============== */
const freshWalk=()=>({fields:{},pd:{},tables:{},photos:{},plans:{},med:{}});
let walkState=freshWalk(),selectedSystems=[],editingWalkId=null,touched=false,restoredAt=0,leaving=false;
let route={page:'home'};

/* Numbers are typed. "1,200 sq ft" becomes 1200. */
const num=t=>(/\d+(\.\d+)?|\.\d+/.exec(t.replace(/,/g,''))||[''])[0];
function readInput(inp){
 const v=()=>inp.dataset.one!=null?(inp.checked?inp.dataset.opt:''):inp.dataset.num!=null?num(inp.value):inp.value.trim();
 if(inp.dataset.one!=null&&inp.checked)$$('input',inp.closest('.chips')).forEach(x=>{if(x!==inp)x.checked=false;});
 if(inp.dataset.col){const r=curRow(),x=v();if(x)r[inp.dataset.col]=x;else delete r[inp.dataset.col];return;}
 if(inp.dataset.pd){
  const a=walkState.pd[inp.dataset.pd]=walkState.pd[inp.dataset.pd]||[];
  const i=a.findIndex(x=>x.plat===inp.dataset.plat&&x.crit===inp.dataset.crit);
  if(inp.checked&&i<0)a.push({plat:inp.dataset.plat,crit:inp.dataset.crit});else if(!inp.checked&&i>=0)a.splice(i,1);
  return;
 }
 const k=inp.dataset.fk,F=walkState.fields;if(!k)return;
 if(inp.type==='checkbox'&&inp.dataset.one==null){
  if(inp.dataset.opt==null){if(inp.checked)F[k]=true;else delete F[k];return;}
  const a=(Array.isArray(F[k])?F[k]:[]).filter(x=>x!==inp.dataset.opt);if(inp.checked)a.push(inp.dataset.opt);
  if(a.length)F[k]=a;else delete F[k];
 }else{const x=v();if(x)F[k]=x;else delete F[k];}
}
const rowsOf=key=>walkState.tables[key]=walkState.tables[key]||[];
/* The camera or door on the screen now. */
function curRow(){const l=rowsOf(sysTable(route.id).key);while(l.length<route.n)l.push({});return l[route.n-1];}
/* Keep blank rows in the middle: pin 3 must stay camera 3. Only blank rows at the end are dropped. */
function snapshot(){
 const s=clone(walkState);
 Object.values(s.tables).forEach(rows=>{while(rows.length&&!rowUsed(rows[rows.length-1]))rows.pop();});
 return s;
}
const PREFILLED=['site_date','site_rep'];
const isEmptyWalk=(w,sys)=>!w||(!(sys||[]).length&&!Object.keys(w.fields||{}).some(k=>!PREFILLED.includes(k))&&!Object.values(w.pd||{}).some(a=>a.length)
 &&!walkPhotoIds(w).length&&!Object.values(w.tables||{}).some(r=>r.some(rowUsed)));

/* =============== FIELDS =============== */
const chip=(attrs,label,one)=>`<label class="chip${one?' radiochip':''}"><input type="checkbox" ${attrs}><span class="bx">${svg('check')}</span><span>${label}</span><span class="chip-bg"></span></label>`;
const options=(o,blank)=>[...new Set(['',...o])].map(x=>`<option value="${esc(x)}">${esc(x||blank)}</option>`).join('');
/* attr is data-fk for walk answers and data-col for camera or door answers. */
function fieldHTML(f,attr='data-fk'){
 const id='f_'+f.k,hint=f.hint?` <span class="hint">(${esc(f.hint)})</span>`:'',text=`${esc(f.l)}${f.req?'<span class="req" aria-label="needed">*</span>':''}${hint}`;
 const lab=`<label for="${id}">${text}</label>`,at=`id="${id}" ${attr}="${f.k}"`;
 const group=body=>`<div class="field" role="group" aria-labelledby="${id}_l"><div class="flabel" id="${id}_l">${text}</div>${body}</div>`;
 const chips=one=>group(`<div class="chips">${f.o.filter(Boolean).map(x=>chip(`${attr}="${f.k}" data-opt="${esc(x)}"${one?' data-one':''}`,esc(x),one)).join('')}</div>`);
 let h;
 if(f.t==='area')h=`<div class="field">${lab}<div class="ta-wrap"><textarea ${at}></textarea><button type="button" class="mic" data-mic aria-label="Dictate: ${esc(f.l)}">${svg('mic')}</button></div></div>`;
 else if(f.t==='cur')h=`<div class="field toggle">${chip(`${attr}="${f.k}" data-opt="${esc(f.x)}"`,text)}</div>`;
 else if(f.t==='multi')h=chips(false);
 else if(f.t==='radio'||(attr==='data-col'&&f.t==='sel'&&!f.drop&&(f.chips||f.o.length<5)))h=chips(true);
 else if(f.t==='sel')h=`<div class="field">${lab}<select ${at}>${options(f.list?LISTS[f.list]:f.o,'Select')}</select></div>`;
 else if(f.t==='toggle')h=`<div class="field toggle">${chip(at,text)}</div>`;
 else if(f.t==='photos')h=group(`<div class="photostrip" data-photofield="${f.k}"></div><div class="plan-add">${fileBtn('camera','Take photo',`data-photo="${f.k}" capture="environment"`)}${fileBtn('image','From library',`data-photo="${f.k}" multiple`)}</div>`);
 else{
  const type={date:'date',email:'email',tel:'tel'}[f.t]||'text';
  h=`<div class="field">${lab}<input type="${type}" ${at}${f.t==='num'?' inputmode="decimal" data-num autocomplete="off"':''}${f.t==='email'?' autocapitalize="off"':''}></div>`;
 }
 return f.showIf?`<div data-showif="${esc(f.showIf)}" hidden>${h}</div>`:h;
}
const fileBtn=(ic,label,attrs,accept='image/*',cls='btn-addphoto')=>`<label class="${cls}"><input type="file" class="vh" accept="${accept}" ${attrs}>${svg(ic)}${label}</label>`;
const renderFields=fs=>fs.map(f=>fieldHTML(f)).join('');
const renderPD=(sys,plats)=>`<p class="note">Tick what is true for this customer.</p>`+plats.map(p=>`<div class="field" role="group" aria-label="${esc(p.name)}"><div class="flabel pdl">${esc(p.name)} <span class="pd-n" data-pdn="${sys}" data-pdplat="${esc(p.name)}" data-pdtot="${p.crit.length}">0/${p.crit.length}</span></div><div class="chips">${
 p.crit.map(c=>chip(`data-pd="${sys}" data-plat="${esc(p.name)}" data-crit="${esc(c)}"`,esc(c))).join('')}</div></div>`).join('');
/* Puts saved answers into freshly drawn inputs. */
function fill(root){
 const put=(i,v)=>{
  if(i.dataset.one!=null)i.checked=v===i.dataset.opt;
  else if(i.type==='checkbox')i.checked=i.dataset.opt!=null?Array.isArray(v)&&v.includes(i.dataset.opt):!!v;
  else setVal(i,v);
 };
 /* The same for a choice shown as buttons: an old answer gets its own button. */
 $$('.chips',root).forEach(b=>{
  const i=$('[data-one]',b);if(!i)return;const col=i.dataset.col,v=col?curRow()[col]:walkState.fields[i.dataset.fk];
  if(v&&!$$('input',b).some(y=>y.dataset.opt===v))b.insertAdjacentHTML('beforeend',chip(`${col?'data-col':'data-fk'}="${esc(col||i.dataset.fk)}" data-opt="${esc(v)}" data-one`,esc(v),true));
 });
 $$('[data-fk]',root).forEach(i=>put(i,walkState.fields[i.dataset.fk]));
 $$('[data-col]',root).forEach(i=>put(i,curRow()[i.dataset.col]));
 $$('[data-pd]',root).forEach(i=>{i.checked=(walkState.pd[i.dataset.pd]||[]).some(x=>x.plat===i.dataset.plat&&x.crit===i.dataset.crit);});
 $$('[data-photofield]',root).forEach(drawStrip);
}
function setVal(i,v){
 v=v==null?'':String(v);
 /* An answer from an older list stays visible instead of turning blank. */
 if(i.tagName==='SELECT'&&v&&![...i.options].some(o=>o.value===v))i.add(new Option(v,v));
 i.value=v;
}
async function setImg(img,id){const u=await PhotoStore.getURL(id);if(u)img.src=u;else img.parentElement.classList.add('gone');}
function drawStrip(strip){
 const ids=walkState.photos[strip.dataset.photofield]||[];
 strip.innerHTML=ids.map((id,i)=>`<button type="button" class="thumb" data-viewphoto="${esc(id)}" aria-label="Open photo ${i+1}"><img alt=""></button>`).join('');
 $$('.thumb',strip).forEach(b=>setImg($('img',b),b.dataset.viewphoto));
}

/* =============== PAGES ===============
   The address after # names the page, so the phone's back button moves inside the app:
   #home, #s/<section>, #i/<system>/<number>, #finish, #preview, #walks, #settings */
const go=(h,replace)=>{if(location.hash!=='#'+h){if(replace)location.replace('#'+h);else location.hash=h;}render();};
function readRoute(){
 const [p,id,n]=location.hash.slice(1).split('/');
 if(p==='s'&&(id==='previsit'||id==='site'||selectedSystems.includes(id)))return {page:'section',id};
 if(p==='i'&&selectedSystems.includes(id)&&sysTable(id)&&+n>=1&&+n<=MAXPIN)return {page:'item',id,n:Math.floor(+n)};
 return {page:['finish','preview','walks','settings'].includes(p)?p:'home'};
}
const PAGES={home:homePage,section:sectionPage,item:itemPage,finish:finishPage,preview:previewPage,walks:walksPage,settings:settingsPage};
let shownHash='';
function render(keepScroll){
 shownHash=location.hash; stopDictation();route=readRoute();const y=scrollY,p=PAGES[route.page](),h=$('#screen');
 h.innerHTML=`<div class="wrap">${p.body}</div>`;
 $('#hd').innerHTML=(p.back!=null?`<button type="button" class="topbtn plain" data-goto="${p.back}" aria-label="Back">${svg('chev','left')}</button>`:'')
  +`<h1 class="hd-t" id="hdTitle" tabindex="-1"><span>${esc(p.title)}</span>${p.sub?`<small>${esc(p.sub)}</small>`:''}</h1>${p.head||''}`;
 $('#foot').innerHTML=p.foot||'';$('#foot').hidden=!p.foot;document.title=(route.page==='home'?'':p.title+' | ')+'Security Site Walk';
 fill(h);applyOutdoor(document.body.classList.contains('outdoor'));refreshLive();if(p.after)p.after();
 if(keepScroll===true)scrollTo(0,y);else{scrollTo(0,0);if(render.done)$('#hdTitle').focus({preventScroll:true});}
 render.done=true;
}
const refreshLists=()=>{if(['walks','settings'].includes(route.page))render(true);};
const headBtn=(attrs,ic,label)=>`<button type="button" class="topbtn" ${attrs} aria-label="${label}">${svg(ic)}</button>`;
const outBtn=()=>headBtn('id="outdoorBtn"','sun','Outdoor mode (high contrast)');
const companyName=()=>walkState.fields.pv_company||'New walk';

/* ---- first screen ---- */
let addOpen=false;
function homePage(){
 const F=walkState.fields,d=snapshot(),gaps=walkGaps(d,selectedSystems),off=Object.keys(SCHEMA).filter(k=>!selectedSystems.includes(k));
 const row=(id,ic,name,s)=>`<button type="button" class="hrow" data-goto="s/${id}"><span class="i sys-${id}"><span class="st-ic">${svg(ic)}</span></span><span class="n">${esc(name)}<small${s.bad?' class="bad"':''}>${esc(s.t)}</small></span>${s.ok?svg('check','okc'):svg('chev','right')}</button>`;
 const cnt=secs=>{const fs=secs.flatMap(x=>x.f||[]).filter(f=>showIfOK(f,d)&&f.t!=='photos');return {a:fs.filter(f=>has(d,f.k)).length,n:fs.length};};
 const c=cnt(PREVISIT),s=cnt(SITE),np=(d.photos.site_photos||[]).length;
 const tiles=`<h2 class="sub-h">${selectedSystems.length?'Add a system':'What are you looking at today?'}</h2><div class="sys-pick">${off.map(id=>`<button type="button" class="sys-tile sys-${id}" data-addsys="${id}"><span class="st-ic">${svg(SCHEMA[id].icon)}</span><span class="st-name">${esc(SCHEMA[id].name)}</span></button>`).join('')}</div>`;
 const R=evalMeddpicc(d,selectedSystems),n=medScore(R),ok=n>=QUOTE_MIN&&!gaps.length,nx=R.find(r=>!r.ok);
 return {title:companyName(),sub:`Site walk${F.site_date?', '+fmtDay(F.site_date):''}`,head:outBtn()+headBtn('data-goto="walks"','list','Saved walks'),
  body:`${bannerHTML()}${F.pv_company?'':fieldHTML(PREVISIT[0].f.find(f=>f.k==='pv_company'))}
  ${selectedSystems.length?`<button type="button" class="rq" data-goto="finish"><b>Ready to quote? ${ok?'Yes':'Not yet'}</b><span class="mt">${R.map((_,i)=>`<i${i<n?' class="c"':''}></i>`).join('')}</span><span class="rq-s">${n} of 8 deal questions confirmed. ${gaps.length?`${gaps.length} item${gaps.length===1?'':'s'} missing from the walk.`:nx&&!ok?'Next: '+esc(MEDTASK[nx.k].replace(/^./,x=>x.toLowerCase()))+'.':'Nothing is missing from the walk.'}</span></button>`:''}
  <div class="list">${row('previsit','file','Customer',F.pv_company&&F.pv_address?{t:`${c.a} of ${c.n} answered`,ok:c.a===c.n}:{t:F.pv_company?'No address yet':'No company name yet',bad:1})}
  ${row('site','pin','Site and photos',np?{t:`${s.a} of ${s.n} answered, ${np} photo${np===1?'':'s'}`,ok:s.a===s.n}:{t:'No site photos yet',bad:1})}</div>
  ${selectedSystems.length?`<div class="list">${selectedSystems.map(id=>row(id,SCHEMA[id].icon,SCHEMA[id].name,sysStatus(d,id))).join('')}</div>`:''}
  ${!selectedSystems.length||addOpen&&off.length?tiles:off.length?`<button type="button" class="btn btn-ghost btn-block" data-addopen>${svg('plus')}Add another system</button>`:''}`,
  foot:`<button type="button" class="btn btn-ghost" data-goto="preview">Preview PDF</button><button type="button" class="btn btn-primary" data-goto="finish">Finish walk</button>`};
}
function bannerHTML(){
 return editingWalkId?`<div class="resume-banner"><div class="rb-txt"><b>You are editing a saved walk</b><span>Tap Finish walk, then Save walk, to keep changes.</span></div><button type="button" class="btn btn-ghost btn-sm" data-cancel-edit>Stop editing</button></div>`
  :restoredAt?`<div class="resume-banner"><div class="rb-txt"><b>Your open walk is back</b></div><button type="button" class="btn btn-ghost btn-sm" data-newwalk>Start new</button></div>`:'';
}

/* ---- one section: customer, site or a system ---- */
const openAccs=new Set(['previsit0','site0','site2']);
const cleanTitle=t=>t.replace(/^[A-Z]\d? · /,'').replace(/^Proposal Notes & Next Steps$/,'Platform and notes');
function sectionPage(){
 const id=route.id,sy=SCHEMA[id],secs=id==='previsit'?PREVISIT:id==='site'?SITE:sy.sections,t=sy&&sysTable(id);
 const acc=secs.map((s,i)=>{
  if(s.table)return '';
  if(s.cur)return `<div class="curbox">${renderFields(s.f)}</div>`;
  const k=id+i,on=openAccs.has(k),body=(s.pd?renderPD(id,s.pd):'')+(s.f?renderFields(s.f.filter(f=>!selectedSystems.includes(f.notWith))):'')+(s.pfq?renderFields(pfqFields())+'<div class="note" id="pfqResult"></div>':'')+(s.plan?planSectionHTML(id):'');
  return `<div class="acc${on?' open':''}" data-acc="${k}"><h2 class="acc-h"><button type="button" class="acc-head" data-acctoggle aria-expanded="${on}"><span class="ttl">${esc(cleanTitle(s.t))}</span><span class="cnt"></span>${svg('chev','chev')}</button></h2><div class="acc-body">${body}</div></div>`;
 }).join('');
 return {title:sy?sy.name:id==='site'?'Site and photos':'Customer',sub:companyName(),back:'home',head:outBtn(),
  body:`${t?`<h2 class="sub-h">${t.unit}s</h2>${t.opt?'<p class="note">Save where a device is, with its photos. One entry can cover an area, such as "Hallway smokes".</p>':''}<div id="itemList"></div>${id==='cctv'?'<div class="note" id="storageEst" hidden></div>':''}<h2 class="sub-h">Whole system</h2>`:''}${acc}
   ${sy?`<button type="button" class="linkbtn" data-dropsys="${id}">Remove ${esc(sy.name)} from this walk</button>`:''}`,
  foot:`<button type="button" class="btn btn-primary" data-goto="home">Done</button>`,after(){if(sy){drawItems();refreshPlans(id);}}};
}
const photoCount=r=>{const n=rowPhotos(r).length;return n>1?n+' photos':n?'1 photo':'';};
function drawItems(){
 const box=$('#itemList');if(!box)return;const id=route.id,t=sysTable(id),d=walkState,list=itemList(d,id);
 box.innerHTML=(list.length?`<div class="list">${list.map(x=>{const m=itemMissing(x.r,id);return `<button type="button" class="hrow" data-goto="i/${id}/${x.n}"><span class="i pic">${x.r._photo?'<img alt="">':svg('camera')}</span><span class="n">${t.unit} ${x.n}${itemName(x.r)?': '+esc(itemName(x.r)):''}<small${m.length?' class="bad"':''}>${esc([m.length?cap(m.join(', ')):t.opt?'':'Complete',photoCount(x.r)].filter(Boolean).join('. ')||'No photo')}</small></span>${m.length?svg('chev','right'):svg('check','okc')}</button>`;}).join('')}</div>`:'')
  +`<button type="button" class="btn ${list.length?'btn-ghost':'btn-primary'} btn-block" data-goto="i/${id}/${nextItem(id)}">${svg('plus')}${list.length?`Add ${t.unit.toLowerCase()} ${nextItem(id)}`:`Add the first ${t.unit.toLowerCase()}`}</button>`;
 $$('.pic img',box).forEach((im,i)=>setImg(im,list.filter(x=>x.r._photo)[i].r._photo));
}
/* The next free number is after the last camera or door that has an answer or a pin. */
const nextItem=id=>Math.min(MAXPIN,Math.max(0,...itemList(walkState,id).map(x=>x.n))+1);

/* ---- one camera or door ---- */
const MAINCOLS={cctv_cameras:['loc','type','purpose','dri'],access_doors:['loc','dtype','hw','egress'],fire_devices:['loc','type','note'],burg_devices:['loc','type','note']};
let moreOpen=false;
function itemPage(){
 const {id,n}=route,t=sysTable(id),r=curRow(),main=MAINCOLS[t.key],more=t.cols.filter(c=>!main.includes(c.k)),last=Math.max(n,nextItem(id)-1),u=t.unit;
 const nums=Array.from({length:last},(_,i)=>i+1),rows=rowsOf(t.key),used=itemList(walkState,id);
 const f=c=>fieldHTML({...c,hint:''},'data-col');
 return {title:`${u} ${n} of ${last}`,sub:companyName(),back:'s/'+id,head:outBtn(),
  body:`<div class="nums" role="group" aria-label="${u}s">${nums.map(i=>`<button type="button" data-goitem="${i}"${i===n?' aria-current="true"':''} class="${rows[i-1]&&used.some(x=>x.n===i)&&!itemMissing(rows[i-1],id).length?'d':''}" aria-label="${u} ${i}">${i}</button>`).join('')}<button type="button" data-goitem="${nextItem(id)}" aria-label="Add ${u.toLowerCase()}">+</button></div>
   <div id="itemPhoto"></div>${main.map(k=>f(t.cols.find(c=>c.k===k))).join('')}<div id="itemNotes"></div>
   ${more.length?`<div class="acc${moreOpen?' open':''}" data-acc="more"><h2 class="acc-h"><button type="button" class="acc-head" data-acctoggle aria-expanded="${moreOpen}"><span class="ttl">More questions</span><span class="cnt"></span>${svg('chev','chev')}</button></h2><div class="acc-body">${more.map(f).join('')}</div></div>`:''}
   <button type="button" class="linkbtn" data-delitem>Delete ${u.toLowerCase()} ${n}</button>`,
  foot:`<button type="button" class="btn btn-ghost narrow" data-prev>Back</button><button type="button" class="btn btn-primary" data-next></button>`,
  after(){drawItemPhoto();drawItemLive();$('.nums [aria-current]').scrollIntoView({block:'nearest',inline:'center'});}};
}
const MAXPHOTOS=20;
function drawItemPhoto(){
 const box=$('#itemPhoto'),ids=rowPhotos(curRow()),u=sysTable(route.id).unit.toLowerCase();if(!box)return;
 const add=`<div class="plan-add">${fileBtn('camera',ids.length?'Add photo':'Take photo','data-photo="row" capture="environment"')}${fileBtn('image','From library','data-photo="row" multiple')}</div>`;
 box.innerHTML=ids.length?`<div class="ph"><button type="button" data-viewrow="${esc(ids[0])}" aria-label="Open photo 1 of this ${u}"><img alt=""></button></div>
  <div class="photostrip">${ids.slice(1).map((id,i)=>`<button type="button" class="thumb" data-viewrow="${esc(id)}" aria-label="Open photo ${i+2} of this ${u}"><img alt=""></button>`).join('')}</div>${add}`
  :`<div class="ph none"><p>No photo of this ${u} yet</p>${add}</div>`;
 $$('[data-viewrow]',box).forEach(b=>setImg($('img',b),b.dataset.viewrow));
}
/* Things on the camera or door screen that change while the rep types. */
function drawItemLive(){
 const {id,n}=route,key=sysTable(id).key,r=curRow(),u=sysTable(id).unit,b=$('[data-next]'),last=nextItem(id)-1;
 $('#itemNotes').innerHTML=rowNotes(key,r).map(x=>`<div class="rn${x.warn?' warn':''}">${esc(x.t)}</div>`).join('');
 b.textContent=n<last?`Next: ${u} ${n+1}`:n===last?`Add ${u.toLowerCase()} ${n+1}`:'Done';
 $('.nums [aria-current]').classList.toggle('d',rowUsed(r)&&!itemMissing(r,id).length);
}

/* ---- finish: what is missing, and the deal check ---- */
function finishPage(){
 const d=snapshot(),R=evalMeddpicc(d,selectedSystems),n=medScore(R),gaps=walkGaps(d,selectedSystems),go=n>=QUOTE_MIN&&!gaps.length;
 const why=[gaps.length?`${gaps.length} item${gaps.length===1?' is':'s are'} missing from the walk.`:'',n<QUOTE_MIN?`Confirm ${QUOTE_MIN-n} more deal question${QUOTE_MIN-n===1?'':'s'}.`:''].filter(Boolean).join(' ');
 return {title:'Finish walk',sub:companyName(),back:'home',head:outBtn(),
  body:`<div class="gap-summary ${go?'go':''}" role="status"><div class="big">${n}/8</div><div><div class="gs-t">${go?'Ready to quote':'Not ready to quote'}</div><div class="lbl">${go?'Nothing is missing from the walk.':why}</div></div></div>
  ${gaps.length?`<h2 class="sub-h">Missing from the walk</h2><div class="list">${gaps.map(g=>`<button type="button" class="hrow slim" data-goto="${g.to}"><span class="n bad">${esc(g.t)}</span>${svg('chev','right')}</button>`).join('')}</div>`:''}
  <h2 class="sub-h">Deal check</h2><p class="note">Mark an item Confirmed only if the customer told you. An assumption counts as zero. You need ${QUOTE_MIN} of 8.</p>
  ${R.map(r=>`<div class="med-row"><span class="med-led ${r.ok?'ok':r.st==='a'?'mid':'no'}"></span><div class="med-main"><h3 class="med-el">${esc(r.el)}</h3>
   <div class="med-msg">${esc(r.ev||MEDTASK[r.k]+'.')}</div>
   <div class="seg" role="group" aria-label="${esc(r.el)}">${[['c','Confirmed'],['a','Assumed'],['b','Blank']].map(([v,l])=>`<button type="button" class="s-${v}" data-med="${r.k}" data-v="${v}" aria-pressed="${r.st===v}">${l}</button>`).join('')}</div></div></div>`).join('')}`,
  foot:`<button type="button" class="btn btn-ghost" data-goto="preview">Preview PDF</button><button type="button" class="btn btn-primary" data-savewalk>Save walk</button>`};
}

/* ---- PDF preview ---- */
let pdfFull=false;
function previewPage(){
 return {title:'PDF preview',sub:companyName(),back:'home',
  body:`<div class="seg" role="group" aria-label="Which copy">${[[0,'Customer copy'],[1,'Internal copy']].map(([v,l])=>`<button type="button" class="s-b" data-pdffull="${v}" aria-pressed="${pdfFull===!!v}">${l}</button>`).join('')}</div>
   <p class="note" style="margin-top:8px">${pdfFull?'This copy has every answer, also budget, competitors and deal notes. Do not send it to the customer.':'This copy leaves out budget, competitors, camera notes, deal notes and the deal check. Read it before you send it.'}</p>
   <div class="sheet" id="sheet" aria-busy="true"><p class="note">Loading…</p></div>
   <div class="grid2"><button type="button" class="btn btn-ghost btn-sm" data-print>Print</button><button type="button" class="btn btn-ghost btn-sm" data-copysum>Copy as text</button></div>`,
  foot:`<button type="button" class="btn btn-ghost" data-pdf="save">Download</button><button type="button" class="btn btn-primary" data-pdf="share">Share or email</button>`,
  async after(){const box=$('#sheet'),h=await reportHTML(snapshot(),selectedSystems,pdfFull);if(box.isConnected){box.innerHTML=h;box.removeAttribute('aria-busy');}}};
}
function reportText(m){
 const L=[m.company,...m.head.filter(r=>r[1]!=='—').map(r=>r.join(': '))];
 m.intel.forEach(x=>L.push('',x.t,...x.rows.map(r=>r.join(': '))));
 m.systems.forEach(s=>{
  L.push('',s.name.toUpperCase(),...(s.plat?[`Platform: ${s.plat}`]:[]));if(s.reason)L.push('Why: '+s.reason);s.kv.forEach(r=>L.push(r.join(': ')));
  s.details.forEach(x=>L.push('',x.t,...x.rows.map(r=>r.join(': '))));
  if(s.rows.length)L.push('',...s.rows.map(r=>`${s.unit} ${r.n}. ${r.loc}${r.spec.length?' ('+r.spec.join('; ')+')':''}`));
 });
 return L.join('\n');
}

/* =============== LIVE STATUS =============== */
let liveTimer=null;
const scheduleLive=()=>{clearTimeout(liveTimer);liveTimer=setTimeout(refreshLive,200);};
function refreshLive(){
 $$('#screen [data-showif]').forEach(w=>{w.hidden=!showIfOK({showIf:w.dataset.showif},walkState);});
 $$('#screen .acc').forEach(acc=>{
  const c=$('.cnt',acc),item=acc.dataset.acc==='more',at=item?'col':'fk';
  const keys=new Set($$(item?'[data-col]':'[data-fk]',acc).filter(i=>!i.closest('[data-showif][hidden]')).map(i=>i.dataset[at]));
  const done=[...keys].filter(k=>item?curRow()[k]:has(walkState,k)).length;
  c.hidden=!keys.size;c.textContent=`${done}/${keys.size}`;c.classList.toggle('done',done===keys.size);
 });
 $$('.pd-n').forEach(b=>{
  const all=walkState.pd[b.dataset.pdn]||[],n=p=>all.filter(x=>x.plat===p).length,mine=n(b.dataset.pdplat);
  b.textContent=`${mine}/${b.dataset.pdtot}`;b.classList.toggle('lead',mine>0&&all.every(x=>n(x.plat)<=mine));
 });
 const box=$('#pfqResult');if(box)box.innerHTML=pfqHTML();
 const st=$('#storageEst');if(st){const s=storageEstimate(walkState);st.hidden=!s;st.textContent=s;}
}
function pfqRank(){
 const sc={ee:0,ac:0,hw:0,hy:0};let n=0;
 /* With more than one answer to a question, each platform gets its best score, so ticks do not add up. */
 PFQ.forEach(q=>{const a=pfqAnswers(walkState,q);if(!a.length)return;n++;for(const p in sc)sc[p]+=Math.max(...a.map(x=>x[1][p]||0));});
 const rank=PFQ_PLATS.map(([k,l])=>({l,v:sc[k]})).sort((a,b)=>b.v-a.v);return {n,rank,tie:rank[0].v===rank[1].v};
}
function pfqHTML(){
 const {n,rank,tie}=pfqRank();if(!n)return 'Answer the questions to see which platform fits best.';
 return `<b>${tie?`Close call: ${esc(rank[0].l)} or ${esc(rank[1].l)}`:`Best fit: ${esc(rank[0].l)}`}</b> (${n} of ${PFQ.filter(q=>showIfOK(q,walkState)).length} answered)<br>${rank.map(r=>`${esc(r.l)}: <b>${r.v}</b>`).join(' · ')}`;
}
/* Suggests a platform only while the rep has not picked one. */
function suggest(sys,name){
 const sel=$(`[data-fk="${sys}_platform"]`);if(!sel||sel.value||!name)return;
 const o=[...sel.options].find(x=>x.value&&(x.value===name||firstWord(x.value)===firstWord(name)));if(!o)return;
 sel.value=o.value;readInput(sel);toast('Platform suggested: '+o.value+'. You can change it.');
}
function suggestFrom(inp){
 if(inp.dataset.pd){
  const all=walkState.pd[inp.dataset.pd]||[],c={};all.forEach(x=>c[x.plat]=(c[x.plat]||0)+1);
  const r=Object.entries(c).sort((a,b)=>b[1]-a[1]);
  if(r[0]&&r[0][1]>=3&&(!r[1]||r[1][1]<r[0][1]))suggest(inp.dataset.pd,r[0][0]);
 }else if(PFQ.some(q=>'cctv_'+q.k===inp.dataset.fk)){const {n,rank,tie}=pfqRank();if(n>=5&&!tie)suggest('cctv',rank[0].l);}
}

/* =============== DRAFT: SAVED ON EVERY CHANGE =============== */
let draftTimer=null,draftWarned=false;
function changed(){touched=true;clearTimeout(draftTimer);draftTimer=setTimeout(saveDraft,400);scheduleLive();}
function saveDraft(){
 clearTimeout(draftTimer);if(leaving)return true;
 const w=snapshot();
 if(isEmptyWalk(w,selectedSystems)){lsDel(DRAFTKEY);return true;}
 const ok=lsSet(DRAFTKEY,JSON.stringify({ts:Date.now(),sys:selectedSystems,walk:w,editId:editingWalkId,touched}));
 if(!ok&&!draftWarned){draftWarned=true;toast('This phone cannot save your walk. Share the PDF before you close the app.',8000);}
 return ok;
}
function loadDraft(){try{return JSON.parse(lsGet(DRAFTKEY)||'null');}catch(e){return null;}}
function setWalk(w,sys,editId){
 walkState=cleanWalk(w);selectedSystems=Object.keys(SCHEMA).filter(k=>(sys||[]).includes(k));
 editingWalkId=editId||null;addOpen=moreOpen=false;pinFrom={};pinType={};prefill();
}
function prefill(){
 if(editingWalkId)return;const F=walkState.fields;
 if(!F.site_date||(!touched&&!restoredAt))F.site_date=isoLocal();
 const n=REP?REP.name:lsGet(REPNAMEKEY);if(!F.site_rep&&n)F.site_rep=n;
}
/* Starts over. Photos that only the old draft used are removed. */
async function newWalk(){
 const old=walkPhotoIds(walkState);touched=false;restoredAt=0;lsDel(DRAFTKEY);clearTimeout(draftTimer);
 setWalk(freshWalk(),[],null);await releasePhotos(old,walkState);
}
const okToReplace=msg=>!touched||isEmptyWalk(walkState,selectedSystems)||confirm(msg);

function saveWalk(){
 const d=snapshot();
 if(!G(d,'pv_company')){toast('Enter the company name');go('home');return;}
 if(!selectedSystems.length){toast('Pick at least one system');go('home');return;}
 const score=medScore(evalMeddpicc(d,selectedSystems)),missing=walkGaps(d,selectedSystems).length,now=Date.now();
 const rec={company:G(d,'pv_company'),sys:selectedSystems.slice(),walk:d,updated:now,score,missing,dirty:true};
 if(REP)rec.rep={name:REP.name,email:REP.email};
 const before=DB.walks.slice(),i=DB.walks.findIndex(w=>w.id===editingWalkId);
 const old=i>=0?walkPhotoIds(DB.walks[i].walk):[];
 if(i>=0)DB.walks[i]={...DB.walks[i],...rec};else DB.walks.push({id:uid(),created:now,...rec});
 if(!saveDB()){DB.walks=before;return;}
 if(!REP&&G(d,'site_rep'))lsSet(REPNAMEKEY,G(d,'site_rep'));
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
 newWalk().then(()=>releasePhotos(old));
 go('walks');toast('Walk saved');
 if(REP&&getClientId()&&navigator.onLine)syncWalks(true);
}

/* =============== SAVED WALKS =============== */
let walkQ='';
function statusHTML(){
 const n=DB.walks.filter(needsSync).length,last=DB.settings.lastBackup||Math.min(...DB.walks.map(w=>w.created));
 const old=DB.walks.length&&(!REP||n)&&Date.now()-last>7*864e5;
 const warn=old?`<div class="callout warn">${svg('bell')}<div class="grow"><b>Back up your walks.</b> ${REP?n+' not on Google Drive yet.':'They are only on this phone.'}</div><button type="button" class="btn btn-ghost btn-sm" data-expbackup>Back up</button></div>`:'';
 if(!REP)return warn||(DB.walks.length?`<div class="callout">${svg('file')}<div>Walks are saved on this phone only. Tap the gear to back up or sign in.</div></div>`:'');
 return warn+`<div class="callout">${svg(n?'clock':'check')}<div class="grow">${n?`${n} walk${n===1?'':'s'} not on Google Drive yet.`:'All walks are on Google Drive.'}</div>${n?'<button type="button" class="btn btn-ghost btn-sm" data-sync>Sync</button>':''}</div>`;
}
function walksPage(){
 return {title:'Saved walks',sub:REP?REP.name:'On this phone',back:'home',head:outBtn()+headBtn('data-goto="settings" id="adminBtn"','gear','Settings and backup'),
  body:`<input type="search" id="walkSearch" aria-label="Search saved walks" placeholder="Search company, city or address" value="${esc(walkQ)}" style="margin-bottom:13px">${statusHTML()}<div id="walkList"></div>`,
  foot:`<button type="button" class="btn btn-primary" data-newwalk>${svg('plus')}New walk</button>`,after:renderWalkList};
}
/* Walks from the first version of the app have no score, so they show their old gap count. */
function pillHTML(w){
 if(w.score==null)return w.gaps!=null?`<span class="pill bad">${w.gaps} gap${w.gaps===1?'':'s'}</span>`:'';
 return w.score>=QUOTE_MIN&&!w.missing?'<span class="pill good">Ready to quote</span>':`<span class="pill bad">${w.missing?w.missing+' missing':w.score+'/8 confirmed'}</span>`;
}
function renderWalkList(){
 const box=$('#walkList');if(!box)return;const q=walkQ.trim().toLowerCase();
 const list=DB.walks.filter(w=>!q||[w.company,cityOf(w.walk),G(w.walk,'pv_address'),G(w.walk,'pv_parent')].join(' ').toLowerCase().includes(q)).sort((a,b)=>b.updated-a.updated);
 if(!list.length){box.innerHTML=`<div class="empty">${svg('file')}<div class="et">${DB.walks.length?'No match':'No saved walks yet'}</div><div>${DB.walks.length?'Try another name.':'Finish a walk and tap Save walk.'}</div></div>`;return;}
 box.innerHTML=list.map(w=>`<div class="rec"><div class="rec-head"><h2 class="rc-t">${esc(w.company||'Unnamed account')}</h2>${pillHTML(w)}</div>
  <div class="rec-meta"><span class="m">${svg('clock')}${esc(G(w.walk,'site_date')?fmtDay(G(w.walk,'site_date')):fmtTime(w.updated))}</span>${cityOf(w.walk)?`<span class="m">${svg('pin')}${esc(cityOf(w.walk))}</span>`:''}<span class="m">${esc(w.sys.map(id=>SCHEMA[id].name).join(' · '))}</span><span class="m">${svg('camera')}${walkPhotoIds(w.walk).length}</span>${REP?`<span class="m">${needsSync(w)?'Not on Drive':'On Drive'}</span>`:''}</div>
  <div class="rec-actions"><button type="button" data-walkopen="${w.id}">${svg('edit')}Open</button><button type="button" data-walkpdf="${w.id}">${svg('file')}PDF</button><button type="button" class="del" data-walkdel="${w.id}">${svg('trash')}Delete</button></div></div>`).join('');
}
const walkById=id=>DB.walks.find(w=>w.id===id);
async function openWalk(id){
 const w=walkById(id);if(!w||!okToReplace('You have an open walk that is not saved. Replace it?'))return;
 const old=walkPhotoIds(walkState);touched=false;restoredAt=0;setWalk(clone(w.walk),w.sys,id);saveDraft();go('home');await releasePhotos(old,walkState);
}
async function deleteWalk(id){
 const w=walkById(id);if(!w||!confirm(`Delete the walk for ${w.company||'this account'} and its photos from this phone? You cannot undo this.`+(w.drive&&w.drive.folderId?' The copy on Google Drive stays.':'')))return;
 const before=DB.walks;DB.walks=DB.walks.filter(x=>x!==w);if(!saveDB()){DB.walks=before;return;}
 if(editingWalkId===id){editingWalkId=null;touched=true;saveDraft();}
 render(true);toast('Walk deleted');await releasePhotos(walkPhotoIds(w.walk),walkState);
}

/* =============== PDF: SHARE OR DOWNLOAD =============== */
function downloadBlob(blob,name){
 const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);
}
async function pdfAction(d,sys,share,full,btn){
 if(btn)btn.disabled=true;
 try{
  toast('Making the PDF…',60000);
  const blob=await buildPdf(d,sys,full),name=pdfName(d,full),file=new File([blob],name,{type:'application/pdf'});
  if(!share||!navigator.canShare||!navigator.canShare({files:[file]})){downloadBlob(blob,name);toast('PDF downloaded');return;}
  $('#toast').classList.remove('show');
  try{await navigator.share({files:[file],title:name});}
  catch(e){
   if(e.name==='AbortError')return;
   /* Phones allow sharing only right after a tap. A long PDF outlives the first tap, so ask for one more. */
   openDialog('Your PDF is ready',`<p class="page-sub">${esc(name)}</p>`,[['Share',()=>navigator.share({files:[file],title:name}).catch(x=>{if(x.name!=='AbortError')downloadBlob(blob,name);})],['Download',()=>downloadBlob(blob,name)]]);
  }
 }catch(e){toast(e.message||'The PDF failed',5000);}
 finally{if(btn)btn.disabled=false;}
}
function openDialog(title,body,acts){
 const d=$('#dlg');$('#dlgTitle').textContent=title;$('#dlgBody').innerHTML=body;
 const f=$('#dlgFoot');f.innerHTML='';
 acts.forEach(([l,fn,cls])=>{const b=document.createElement('button');b.type='button';b.className='btn btn-block '+(cls||'btn-primary');b.textContent=l;b.onclick=()=>{d.close();fn&&fn();};f.appendChild(b);});
 if(!d.open)d.showModal();
}
async function viewPhoto(id,onRemove){
 const u=await PhotoStore.getURL(id);
 openDialog('Photo',u?`<img class="bigphoto" src="${esc(u)}" alt="Site walk photo">`:'<p class="page-sub">This photo is not on this phone. It was taken on another phone, or it came from a backup without photos.</p>',[['Remove photo',onRemove,'btn-danger'],['Close',null,'btn-ghost']]);
}

/* =============== SETTINGS + BACKUP =============== */
async function backupBlob(){
 const ids=[...new Set(DB.walks.flatMap(w=>walkPhotoIds(w.walk)))].filter(idOK),parts=[JSON.stringify({app:'security-site-walk',version:2,saved:new Date().toISOString(),walks:DB.walks,settings:{icpCat:LISTS.icpCat}}).slice(0,-1),',"photos":{'];
 let first=true;
 for(const id of ids){const b=await PhotoStore.getBlob(id);if(!b)continue;parts.push((first?'':',')+JSON.stringify(id)+':'+JSON.stringify(await blobToDataURL(b)));first=false;}
 parts.push('}}');return new Blob(parts,{type:'application/json'});
}
async function exportBackup(){
 try{toast('Making the backup…',60000);downloadBlob(await backupBlob(),`SiteWalk_Backup_${isoLocal()}.json`);DB.settings.lastBackup=Date.now();saveDB();toast('Backup downloaded, photos included');refreshLists();}
 catch(e){toast('The backup failed',5000);}
}
/* Restoring adds to what is here. It never removes a walk, and the newer copy wins. */
async function restoreBackup(file){
 let d;try{d=JSON.parse(await file.text());}catch(e){toast('That is not a backup file',4000);return;}
 if(!isObj(d)||!Array.isArray(d.walks)){toast('That is not a Security Site Walk backup',4000);return;}
 const inc=d.walks.map(cleanWalkRecord).filter(Boolean);
 if(!confirm(`Add ${inc.length} walk(s) from this backup? Walks already on this phone stay. If a walk is in both, the newer one is kept.`))return;
 const take=inc.filter(w=>{const m=walkById(w.id);return !m||w.updated>m.updated;}),photos=isObj(d.photos)?d.photos:{};let bad=0;
 toast('Restoring…',60000);
 for(const id of new Set(take.flatMap(w=>walkPhotoIds(w.walk)))){
  if(!idOK(id)||await PhotoStore.getBlob(id))continue;
  const b=dataURLToBlob(photos[id]);if(!b){bad++;continue;}
  try{await PhotoStore.save(id,b);}catch(e){bad++;}
 }
 const before=DB.walks,ids=new Set(take.map(w=>w.id));DB.walks=[...DB.walks.filter(w=>!ids.has(w.id)),...take];
 if(!saveDB()){DB.walks=before;return;}
 refreshLists();
 toast(`${take.length} walk(s) restored`+(bad?`. ${bad} photo(s) were not in the backup.`:''),5000);
}
function settingsPage(){
 const n=DB.walks.filter(needsSync).length;
 return {title:'Settings',back:'walks',head:outBtn(),body:`  <h2 class="sub-h">Backup</h2><p class="note">${DB.walks.length} saved walk${DB.walks.length===1?'':'s'}. Clearing the browser's data deletes walks from this phone, so keep a backup. The backup file holds walks and photos.</p>
  <button type="button" class="btn btn-primary btn-block gap" data-expbackup>${svg('file')}Download backup</button>
  <label class="btn btn-ghost btn-block gap"><input type="file" class="vh" id="impBackup" accept=".json,application/json">Restore a backup</label>
  <h2 class="sub-h">Google account</h2>
  ${REP?`<p class="note">Signed in as <b>${esc(REP.name)}</b> (${esc(REP.email)}). Each saved walk goes to a folder in your Google Drive.</p>
   <button type="button" class="btn btn-steel btn-block gap" data-sync>Sync walks${n?` (${n} waiting)`:''}</button><button type="button" class="btn btn-ghost btn-block gap" id="gdBackup">Save backup to Drive</button><button type="button" class="btn btn-ghost btn-block gap" data-signout>Sign out or switch rep</button>`
   :`<p class="note">Not signed in. Walks stay on this phone only.</p><button type="button" class="btn btn-steel btn-block gap" data-signin>Sign in with Google</button>`}
  <div class="field"><label for="gdFolder">Drive folder name</label><input type="text" id="gdFolder" value="${esc(DB.settings.gdrive.folder)}"></div>
  ${DEFAULT_CLIENT_ID?'':`<div class="field"><label for="gdClient">Google OAuth Client ID <span class="hint">(set once per phone)</span></label><input type="text" id="gdClient" value="${esc(getClientId())}" placeholder="xxxx.apps.googleusercontent.com" autocapitalize="off" autocorrect="off" spellcheck="false"></div>`}
  <h2 class="sub-h">ICP categories</h2><p class="note">Renaming a category also updates saved walks.</p>
  ${LISTS.icpCat.map((c,i)=>`<div class="icprow"><input type="text" data-icp="${i}" aria-label="Category ${i+1}" value="${esc(c)}"><button type="button" class="del-row" data-icpdel="${i}" aria-label="Delete ${esc(c)}">${svg('trash')}</button></div>`).join('')}
  <div class="icprow"><input type="text" id="icpNew" aria-label="New category" placeholder="New category"><button type="button" class="btn btn-ghost btn-sm" data-icpadd>Add</button></div>
  <button type="button" class="btn btn-ghost btn-sm" data-icpreset>Reset to the first list</button>`};
}
function saveIcp(){
 DB.settings.icpCat=LISTS.icpCat.slice();saveDB();
 render(true);
}
function renameIcp(i,v){
 v=v.trim();const old=LISTS.icpCat[i];if(v===old)return;
 if(!v||LISTS.icpCat.includes(v)){toast(v?'That category is already in the list':'A category needs a name');render(true);return;}
 LISTS.icpCat[i]=v;DB.walks.forEach(w=>{if(w.walk.fields.pv_icp===old){w.walk.fields.pv_icp=v;w.dirty=true;}});
 if(walkState.fields.pv_icp===old)walkState.fields.pv_icp=v;
 saveDraft();saveIcp();
}

/* =============== DICTATION =============== */
let recog=null;
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function stopDictation(){const was=recog;recog=null;if(was){was.btn.classList.remove('rec');try{was.r.stop();}catch(e){}}return was;}
function dictate(btn){
 const was=stopDictation();if(was&&was.btn===btn)return;
 const ta=$('textarea',btn.parentElement),r=new SR(),me={r,btn};r.lang='en-US';r.continuous=true;
 const end=()=>{btn.classList.remove('rec');if(recog===me)recog=null;};
 r.onresult=e=>{if(!ta.isConnected)return;for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal){const t=e.results[i][0].transcript.trim();if(t)ta.value=(ta.value.trimEnd()+' '+t).trim();}ta.dispatchEvent(new Event('input',{bubbles:true}));};
 r.onerror=e=>{end();if(e.error==='not-allowed')toast('Allow the microphone to dictate');};r.onend=end;
 try{r.start();recog=me;btn.classList.add('rec');}catch(e){end();}
}

/* =============== FLOOR PLANS =============== */
const plansOf=sys=>walkState.plans[sys]=walkState.plans[sys]||[];
const planUnit=sys=>sysTable(sys).unit;
const pinLabel=(sys,n)=>{const t=sysTable(sys),r=t&&(walkState.tables[t.key]||[])[n-1];return r&&itemName(r)||'';};
/* After a pin with a typed number, count on from that number. */
let pinFrom={},pinType={};
function nextPin(sys){const u=new Set(plansOf(sys).flatMap(p=>p.pins.map(q=>q.n)));for(let n=pinFrom[sys]||1;n<=MAXPIN;n++)if(!u.has(n))return n;let n=1;while(u.has(n))n++;return n;}
/* The types a pin can have: cameras, and fire or intrusion devices. */
const typesOf=sys=>{const c=sysTable(sys).cols.find(c=>c.k==='type');return c?c.o:null;};
const typeOf=(sys,n)=>typesOf(sys)&&(rowsOf(sysTable(sys).key)[n-1]||{}).type||'';
const pinText=(sys,n)=>`${planUnit(sys)} ${n}${pinLabel(sys,n)?': '+pinLabel(sys,n):''}`;
const planSectionHTML=id=>`<div data-planlist="${id}"></div><div class="plan-add">${fileBtn('file','Add image or PDF',`data-planfile="${id}"`,'image/*,application/pdf')}${fileBtn('camera','Take photo',`data-planfile="${id}" capture="environment"`)}</div>
 <p class="hint">Tap the plan to drop a pin. Drag a pin to move it. Tap a pin to change it. Pin numbers match your ${planUnit(id).toLowerCase()} numbers.</p>`;
async function refreshPlans(sys){
 const box=$(`[data-planlist="${sys}"]`);if(!box)return;
 const plans=plansOf(sys),urls=await Promise.all(plans.map(p=>PhotoStore.getURL(p.photo))),next=nextPin(sys);
 const keep={};$$('.plan-card',box).forEach(c=>{const s=$('.plan-scroll',c);keep[c.dataset.planid]=[s.scrollLeft,s.scrollTop];});
 box.innerHTML=plans.map((p,i)=>{
  const pins=p.pins.slice().sort((a,b)=>a.n-b.n);
  return `<div class="plan-card" data-psys="${sys}" data-planid="${esc(p.id)}"><div class="plan-head"><input type="text" data-planname aria-label="Plan name" value="${esc(p.name)}" placeholder="Plan name, such as Floor 1"><button type="button" class="plan-x" data-plandel aria-label="Remove plan">${svg('trash')}</button></div>
   <div class="plan-tools"><label class="pt-l">Next pin <input type="text" class="plan-next" data-plannext inputmode="numeric" autocomplete="off" value="${next}"></label>${typesOf(sys)?`<select class="plan-type" data-plantype aria-label="${planUnit(sys)} type of the next pin">${options(typesOf(sys),planUnit(sys)+' type')}</select>`:`<span class="pt-lab" data-ptlab>${esc(pinText(sys,next))}</span>`}</div>
   ${urls[i]?`<div class="plan-scroll"><div class="plan-stage" style="width:${p.zoom*100}%"><img src="${esc(urls[i])}" alt="Floor plan ${esc(p.name)}" draggable="false">${pins.map(q=>`<div class="pin" data-pin="${q.n}" style="left:${q.x*100}%;top:${q.y*100}%">${q.n}${typeOf(sys,q.n)?`<i>${esc(typeOf(sys,q.n))}</i>`:''}</div>`).join('')}</div></div>`:'<div class="plan-scroll"><p class="note">This plan image is not on this phone.</p></div>'}
   <div class="plan-tools plan-zoom"><span>Zoom the plan</span><button type="button" data-planzoom="-1" aria-label="Zoom out">−</button><button type="button" data-planzoom="1" aria-label="Zoom in">+</button></div>
   <div class="plan-pins">${pins.map(q=>`<span class="pinchip"><button type="button" class="pc" data-pinopen="${q.n}"><b>${q.n}</b> ${esc(pinLabel(sys,q.n))}</button><button type="button" data-pindel="${q.n}" aria-label="Remove pin ${q.n}">×</button></span>`).join('')||'<span class="hint">No pins yet.</span>'}</div></div>`;}).join('');
 $$('[data-plantype]',box).forEach(s=>setVal(s,typeOf(sys,next)||pinType[sys]||''));
 $$('.plan-card',box).forEach(c=>{const k=keep[c.dataset.planid],s=$('.plan-scroll',c);if(k){s.scrollLeft=k[0];s.scrollTop=k[1];}});
}
async function pdfPage(file){
 let lib;try{lib=await import('../vendor/pdfjs/pdf.min.mjs');}catch(e){throw new Error('Could not open the PDF reader. Take a photo of the plan instead.');}
 const at=p=>new URL('vendor/pdfjs/'+p,document.baseURI).href;lib.GlobalWorkerOptions.workerSrc=at('pdf.worker.min.mjs');
 const task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),wasmUrl:at('wasm/'),standardFontDataUrl:at('standard_fonts/'),enableScripting:false});
 let doc;try{doc=await task.promise;}catch(e){throw new Error(e.name==='PasswordException'?'That PDF has a password':'That PDF could not be read');}
 try{
  let n=1;if(doc.numPages>1)n=Math.min(doc.numPages,Math.max(1,parseInt(prompt(`This PDF has ${doc.numPages} pages. Which page is the floor plan?`,'1'))||0));
  if(!n)return null;
  const pg=await doc.getPage(n),v=pg.getViewport({scale:1}),vp=pg.getViewport({scale:Math.min(4,2400/Math.max(v.width,v.height))});
  const cv=document.createElement('canvas');cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);
  await pg.render({canvas:cv,canvasContext:cv.getContext('2d'),viewport:vp,background:'#fff'}).promise;
  return await new Promise(r=>cv.toBlob(r,'image/jpeg',0.85));
 }finally{task.destroy();}
}
async function addPlan(sys,f){
 try{
  toast('Adding the plan…',60000);const st=walkState;
  const blob=f.type==='application/pdf'||/\.pdf$/i.test(f.name)?await pdfPage(f):await downscale(f,2400,0.82);
  if(!blob){toast('No page picked');return;}
  const id='plan_'+uid();await PhotoStore.save(id,blob);
  if(st!==walkState){PhotoStore.remove(id);return;}
  const l=plansOf(sys);l.push({id:uid(),name:'Floor '+(l.length+1),photo:id,pins:[],zoom:1});changed();saveDraft();await refreshPlans(sys);toast('Plan added. Tap it to drop pins.');
 }catch(e){toast(e.message||'Could not add the plan',5000);}
}
function planOf(el){const c=el.closest('.plan-card');if(!c)return null;const sys=c.dataset.psys,pl=plansOf(sys).find(p=>p.id===c.dataset.planid);return pl?{c,sys,pl}:null;}
const pinPos=(e,img)=>{const r=img.getBoundingClientRect(),f=v=>+Math.min(1,Math.max(0,v)).toFixed(4);return [f((e.clientX-r.left)/r.width),f((e.clientY-r.top)/r.height)];};
function placePin(e,stage){
 const x=planOf(stage);if(!x)return;const [px,py]=pinPos(e,$('img',stage)),raw=parseInt($('[data-plannext]',x.c).value);
 const n=raw>=1&&raw<=MAXPIN?raw:nextPin(x.sys),sel=$('[data-plantype]',x.c);
 plansOf(x.sys).forEach(p=>{p.pins=p.pins.filter(q=>q.n!==n);});x.pl.pins.push({n,x:px,y:py});pinFrom[x.sys]=n;
 if(sel){pinType[x.sys]=sel.value;if(sel.value)rowAt(x.sys,n).type=sel.value;}
 redrawPins(x.sys);
}
function rowAt(sys,n){const l=rowsOf(sysTable(sys).key);while(l.length<n)l.push({});return l[n-1];}
function redrawPins(sys){refreshPlans(sys);drawItems();changed();}
/* A camera or device that holds nothing but the type from its pin goes away with the pin. */
function removePin(x,n){
 x.pl.pins=x.pl.pins.filter(q=>q.n!==n);const r=sysTable(x.sys)&&rowsOf(sysTable(x.sys).key)[n-1];
 if(r&&Object.keys(r).every(k=>k==='type'||!r[k]))delete r.type;
 redrawPins(x.sys);
}
/* A tap on a pin: change its camera type, open the camera, or remove the pin. */
function pinDialog(x,n){
 const u=planUnit(x.sys),t=sysTable(x.sys),now=typeOf(x.sys,n);
 openDialog(pinText(x.sys,n),typesOf(x.sys)?`<div class="field"><label for="pinType">${u} type</label><select id="pinType">${options(typesOf(x.sys),'Select')}</select></div>`:'',
  [...(t?[[`Open ${u.toLowerCase()} ${n}`,()=>go(`i/${x.sys}/${n}`)]]:[]),['Remove pin',()=>removePin(x,n),'btn-danger'],['Close',null,'btn-ghost']]);
 const s=$('#pinType');if(s){setVal(s,now);s.onchange=()=>{const r=rowAt(x.sys,n);if(s.value)r.type=s.value;else delete r.type;redrawPins(x.sys);};}
}
let pinMoved=false;
document.addEventListener('pointerdown',e=>{
 const pin=e.target.closest('.pin');if(!pin)return;const x=planOf(pin),img=$('img',pin.parentElement);if(!x)return;
 e.preventDefault();pin.setPointerCapture(e.pointerId);let xy=null;const ac=new AbortController(),o={signal:ac.signal};pinMoved=false;
 pin.addEventListener('pointermove',ev=>{
  if(!xy&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<6)return;
  pinMoved=true;xy=pinPos(ev,img);pin.style.left=xy[0]*100+'%';pin.style.top=xy[1]*100+'%';},o);
 const up=()=>{ac.abort();const q=xy&&x.pl.pins.find(p=>p.n===+pin.dataset.pin);if(q){[q.x,q.y]=xy;changed();}};
 pin.addEventListener('pointerup',up,o);pin.addEventListener('pointercancel',up,o);
});
/* =============== EVENTS =============== */
const applyOutdoor=on=>{document.body.classList.toggle('outdoor',on);const b=$('#outdoorBtn');if(b){b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);}};
async function copyText(t){try{await navigator.clipboard.writeText(t);toast('Copied');}catch(e){openDialog('Copy this text',`<textarea class="copybox" readonly aria-label="Text to copy">${esc(t)}</textarea>`,[['Close',null,'btn-ghost']]);$('.copybox').select();}}
const goItem=n=>go(`i/${route.id}/${n}`,true);
async function deleteItem(){
 const {id,n}=route,t=sysTable(id),r=curRow(),plans=plansOf(id),pinned=plans.some(p=>p.pins.some(q=>q.n===n));
 if((rowUsed(r)||pinned)&&!confirm(`Delete ${t.unit} ${n}${pinned?' and its pin':''}?`))return;
 rowsOf(t.key).splice(n-1,1);
 plans.forEach(p=>{p.pins=p.pins.filter(q=>q.n!==n).map(q=>q.n>n?{...q,n:q.n-1}:q);});
 changed();saveDraft();go('s/'+id);await releasePhotos(rowPhotos(r),walkState);
}
const CLICKS={
 '[data-goto]':b=>go(b.dataset.goto),
 '[data-acctoggle]':b=>{const a=b.closest('.acc'),k=a.dataset.acc,on=a.classList.toggle('open');b.setAttribute('aria-expanded',on);if(k==='more')moreOpen=on;else if(on)openAccs.add(k);else openAccs.delete(k);},
 '[data-addopen]':()=>{addOpen=true;render(true);},
 '[data-addsys]':b=>{selectedSystems=Object.keys(SCHEMA).filter(k=>k===b.dataset.addsys||selectedSystems.includes(k));addOpen=false;changed();render(true);},
 '[data-dropsys]':b=>{const id=b.dataset.dropsys;if(!confirm(`Remove ${SCHEMA[id].name} from this walk? If you add it again before you save, its answers come back.`))return;selectedSystems=selectedSystems.filter(k=>k!==id);changed();go('home');},
 '[data-goitem]':b=>goItem(+b.dataset.goitem),
 '[data-prev]':()=>{if(route.n>1)goItem(route.n-1);else go('s/'+route.id);},
 '[data-next]':()=>{if(route.n<nextItem(route.id))goItem(route.n+1);else go('s/'+route.id);},
 '[data-delitem]':deleteItem,
 '[data-viewphoto]':b=>{const id=b.dataset.viewphoto,strip=b.closest('[data-photofield]'),k=strip.dataset.photofield;
  viewPhoto(id,async()=>{walkState.photos[k]=walkState.photos[k].filter(x=>x!==id);drawStrip(strip);changed();saveDraft();await releasePhotos([id],walkState);});},
 '[data-viewrow]':b=>{const r=curRow(),id=b.dataset.viewrow;
  viewPhoto(id,async()=>{setRowPhotos(r,rowPhotos(r).filter(x=>x!==id));drawItemPhoto();drawItemLive();changed();saveDraft();await releasePhotos([id],walkState);});},
 '[data-plandel]':async b=>{const x=planOf(b);if(!x||!confirm('Remove this floor plan and its pins?'))return;walkState.plans[x.sys]=plansOf(x.sys).filter(p=>p!==x.pl);refreshPlans(x.sys);drawItems();changed();saveDraft();await releasePhotos([x.pl.photo],walkState);},
 '[data-pindel]':b=>{const x=planOf(b);if(x)removePin(x,+b.dataset.pindel);},
 '[data-planzoom]':b=>{const x=planOf(b);if(!x)return;x.pl.zoom=Math.min(4,Math.max(1,x.pl.zoom+b.dataset.planzoom*0.5));refreshPlans(x.sys);changed();},
 '[data-pinopen]':b=>{const x=planOf(b);if(x)pinDialog(x,+b.dataset.pinopen);},
 '.pin':b=>{const x=planOf(b);if(x&&!pinMoved)pinDialog(x,+b.dataset.pin);},
 '.plan-stage':(b,e)=>placePin(e,b),
 '[data-mic]':dictate,
 '#outdoorBtn':()=>{const on=!document.body.classList.contains('outdoor');applyOutdoor(on);lsSet(OUTKEY,on?'1':'0');},
 '[data-pdffull]':b=>{pdfFull=b.dataset.pdffull==='1';render();},
 '[data-copysum]':()=>copyText(reportText(reportModel(snapshot(),selectedSystems,pdfFull))),
 '[data-pdf]':b=>pdfAction(snapshot(),selectedSystems.slice(),b.dataset.pdf==='share',pdfFull,b),
 '[data-print]':()=>printReport(snapshot(),selectedSystems,pdfFull),
 '[data-med]':b=>{const {med,v}=b.dataset;walkState.med[med]=v;render(true);$(`[data-med="${med}"][data-v="${v}"]`).focus({preventScroll:true});changed();},
 '[data-savewalk]':saveWalk,
 '[data-cancel-edit]':async()=>{if(okToReplace('Stop editing? Your changes to this walk will be lost.')){const p=newWalk();render();await p;}},
 '[data-newwalk]':async()=>{if(!okToReplace('You have an open walk that is not saved. Delete it and start a new one?'))return;const p=newWalk();go('home');await p;},
 '[data-walkopen]':b=>openWalk(b.dataset.walkopen),
 '[data-walkpdf]':b=>{const w=walkById(b.dataset.walkpdf);if(w)pdfAction(clone(w.walk),w.sys,true,false,b);},
 '[data-walkdel]':b=>deleteWalk(b.dataset.walkdel),
 '[data-sync]':()=>syncWalks(true),
 '#gdBackup':gdBackup,
 '[data-expbackup]':exportBackup,
 '[data-signin]':()=>getClientId()?repSignIn():toast('Add the Google Client ID below first'),
 '[data-signout]':repSignOut,
 '#gateSignin':()=>repSignIn($('#gateClientId').value.trim()),
 '#gateSkip':()=>{lsSet('encs_skip','1');$('#gate').close();},
 '[data-icpdel]':b=>{const i=+b.dataset.icpdel,c=LISTS.icpCat[i],n=DB.walks.filter(w=>w.walk.fields.pv_icp===c).length;if(LISTS.icpCat.length<2){toast('Keep at least one category');return;}if(confirm(`Delete "${c}"?${n?` ${n} saved walk(s) keep this name.`:''}`)){LISTS.icpCat.splice(i,1);saveIcp();}},
 '[data-icpadd]':()=>{const v=$('#icpNew').value.trim();if(!v||LISTS.icpCat.includes(v)){toast(v?'That category is already in the list':'Type a category name');return;}LISTS.icpCat.push(v);saveIcp();},
 '[data-icpreset]':()=>{if(confirm('Reset the ICP categories to the first list?')){LISTS.icpCat=DEFAULT_ICP.slice();saveIcp();}}
};
document.addEventListener('click',e=>{for(const [sel,fn] of Object.entries(CLICKS)){const el=e.target.closest(sel);if(el){fn(el,e);return;}}});
function onEdit(e){
 const t=e.target,ds=t.dataset;
 if(ds.planname!=null){const x=planOf(t);if(x){x.pl.name=t.value;changed();}return;}
 if(ds.plannext!=null){
  const x=planOf(t),n=Math.max(1,parseInt(t.value)||1);if(!x)return;
  const lab=$('[data-ptlab]',x.c),sel=$('[data-plantype]',x.c);if(lab)lab.textContent=pinText(x.sys,n);if(sel)setVal(sel,typeOf(x.sys,n)||pinType[x.sys]||'');return;
 }
 if(ds.plantype!=null){const x=planOf(t);if(x)pinType[x.sys]=t.value;return;}
 if(t.id==='walkSearch'){walkQ=t.value;renderWalkList();return;}
 if(!(ds.fk||ds.pd||ds.col)||!t.closest('#screen'))return;
 readInput(t);if(ds.num!=null&&e.type==='change')t.value=num(t.value);changed();
 if(ds.col)drawItemLive();
 if(ds.fk==='pv_company'&&route.page==='home')$('#hdTitle span').textContent=companyName();
 if(e.type==='change')suggestFrom(t);
}
document.addEventListener('input',onEdit);
document.addEventListener('change',async e=>{
 const t=e.target;
 if(t.type!=='file'){
  if(t.id==='gdClient')setClientId(t.value);
  else if(t.id==='gdFolder'){DB.settings.gdrive.folder=t.value.trim()||'Security Site Walks';DB.settings.gdrive.folderId='';saveDB();}
  else if(t.dataset.icp!=null)renameIcp(+t.dataset.icp,t.value);
  else onEdit(e);
  return;
 }
 const files=[...t.files];t.value='';if(!files.length)return;
 if(t.id==='impBackup'){restoreBackup(files[0]);return;}
 if(t.dataset.planfile){addPlan(t.dataset.planfile,files[0]);return;}
 const st=walkState,k=t.dataset.photo,row=k==='row'?curRow():null;
 try{
  for(const f of files){
   if(row&&rowPhotos(row).length>=MAXPHOTOS){toast(`${MAXPHOTOS} photos is the most for one item`);return;}
   const id='ph_'+uid();await PhotoStore.save(id,await downscale(f));
   /* The rep may have started another walk while the photo was processed. */
   if(st!==walkState){PhotoStore.remove(id);return;}
   if(row)setRowPhotos(row,[...rowPhotos(row),id]);else (walkState.photos[k]=walkState.photos[k]||[]).push(id);
   changed();saveDraft();
   if(row&&route.page==='item'&&curRow()===row){drawItemPhoto();drawItemLive();}
   const s=!row&&$(`[data-photofield="${k}"]`);if(s)drawStrip(s);
  }
 }catch(err){toast('PHOTO NOT SAVED: '+(err.name==='QuotaExceededError'?'phone storage is full':err.message),6000);}
});
window.addEventListener('hashchange',()=>{if(location.hash===shownHash)return;if($('#dlg').open)$('#dlg').close();render();});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)saveDraft();
 else if(isEmptyWalk(walkState,selectedSystems)&&!touched&&walkState.fields.site_date!==isoLocal()){prefill();render(true);}
});
window.addEventListener('pagehide',saveDraft);
/* Another tab saved a walk: load it, so this tab does not overwrite it. */
window.addEventListener('storage',e=>{if(e.key===DBKEY&&!syncBusy){loadDB();refreshLists();}});

/* =============== SIGN-IN SCREEN ===============
   A rep must sign in with Google one time on each phone. After that the app also opens with no signal.
   Until the Google Client ID is set, sign-in cannot work, so the rep can go on without it. */
const mustSignIn=()=>!REP&&!!getClientId();
function showGate(){
 const g=$('#gate');if(g.open||REP||(!getClientId()&&lsGet('encs_skip')))return;
 $('#gateClientBox').hidden=$('#gateSkip').hidden=!!getClientId();g.showModal();
}
/* The Escape key and the phone's back button must not close the sign-in screen. */
$('#gate').addEventListener('cancel',e=>{if(mustSignIn())e.preventDefault();});
$('#gate').addEventListener('close',()=>{if(mustSignIn()&&!leaving)showGate();});

/* =============== START =============== */
loadDB();
if(!SR)document.body.classList.add('no-voice');
(function start(){
 applyOutdoor(lsGet(OUTKEY)==='1');
 const d=loadDraft();
 if(d&&isObj(d.walk)&&!isEmptyWalk(cleanWalk(d.walk),d.sys)){
  const edit=d.editId&&walkById(d.editId)?d.editId:null;
  touched=d.touched!==false;restoredAt=+d.ts||1;setWalk(d.walk,d.sys,edit);
 }else setWalk(freshWalk(),[],null);
 history.replaceState(null,'','#home');render();
 showGate();
 if(REP&&getClientId()&&navigator.onLine)gdLoadLib().catch(()=>{});
 if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
