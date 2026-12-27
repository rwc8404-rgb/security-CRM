'use strict';
/* =============== READING A WALK =============== */
const G=(d,k)=>{const v=d.fields[k];return v==null?'':v;};
const has=(d,k)=>{const v=d.fields[k];return v!=null&&v!==''&&v!==false&&!(Array.isArray(v)&&!v.length);};
const cityOf=d=>G(d,'pv_city')==='Other'?G(d,'pv_city_other'):G(d,'pv_city');
const SYSPREFIX={fire:['fire_'],cctv:['cctv_'],access:['access_'],burglar:['burg_','burglar_']};
const sysTable=id=>{const s=SCHEMA[id].sections.find(x=>x.table);return s?s.table:null;};
const rowUsed=r=>!!r&&Object.values(r).some(Boolean);
const showIfOK=(f,d)=>{if(!f.showIf)return true;const [k,v]=f.showIf.split('=');return v==null?has(d,k):[].concat(G(d,k)).includes(v);};
/* Questions about a system the customer has now. They count only while that system is ticked. */
const CURRENT=Object.values(SCHEMA).flatMap(s=>s.sections.filter(x=>x.cur).flatMap(x=>x.f.filter(f=>f.showIf)));
/* A copy of the walk for the report, without the answers of systems that were switched off
   and without answers about a current system that is not ticked. */
function scoped(d,sys){
 const c=clone(d),off=Object.keys(SCHEMA).filter(k=>!sys.includes(k));
 off.forEach(id=>{
  Object.keys(c.fields).forEach(k=>{if(SYSPREFIX[id].some(p=>k.startsWith(p)))delete c.fields[k];});
  delete c.pd[id];if(c.plans)delete c.plans[id];
  const t=sysTable(id);if(t)delete c.tables[t.key];
 });
 CURRENT.forEach(f=>{if(!showIfOK(f,c))delete c.fields[f.k];});
 return c;
}
/* Cameras or doors: a row with answers, or a pin on a plan, each counts once. */
function sysCount(d,id){
 const c=SCHEMA[id].count;
 if(c.type!=='table')return c.keys.reduce((a,k)=>a+(parseInt(d.fields[k])||0),0)||itemList(d,id).length;
 const n=new Set();(d.tables[c.key]||[]).forEach((r,i)=>{if(rowUsed(r))n.add(i+1);});
 ((d.plans||{})[id]||[]).forEach(p=>(p.pins||[]).forEach(q=>n.add(q.n)));
 return n.size;
}
const firstWord=s=>String(s||'').toLowerCase().replace(/[^a-z]/g,' ').trim().split(' ')[0];
/* The answer of a platform-fit question: its text and its points. Older walks hold a range as text. */
function pfqAnswers(d,q){
 const v=G(d,'cctv_'+q.k);if(!v.length||!showIfOK(q,d))return [];
 return q.a.filter(a=>[].concat(v).includes(a[0])).concat(q.num&&parseFloat(v)>0&&!q.a.some(a=>a[0]===v)?[q.a.find(a=>parseFloat(v)<=a[2])]:[]);
}
function pfqReasons(d){
 const p=PFQ_PLATS.find(x=>x[1]===G(d,'cctv_platform'));if(!p)return [];
 return PFQ.flatMap(q=>pfqAnswers(d,q).filter(a=>a[1][p[0]]>0&&a[0]!=='No').map(a=>q.num?`${G(d,'cctv_'+q.k)} ${q.num}`:q.why||a[0]));
}
function platReason(d,id){
 const pw=firstWord(G(d,id+'_platform')),list=d.pd[id]||[],m=list.filter(x=>firstWord(x.plat)===pw);
 return (pw?m:list).map(x=>x.crit).concat(id==='cctv'?pfqReasons(d):[]);
}
/* Pixels per foot = horizontal pixels / scene width. 20 detect, 40 recognize, 60 identify. */
const RESPX={'4MP':2560,'8MP':3840,'12MP':4000},DRIPPF={Detect:20,Recognize:40,Identify:60,'License plate':50};
function cameraNotes(r){
 const out=[],px=RESPX[r.res],w=parseFloat(r.width);
 if(px&&w>0){
  const p=Math.round(px/w),got=p>=60?'identify':p>=40?'recognize':p>=20?'detect':'less than detect';
  const need=DRIPPF[r.dri];
  out.push({warn:!!need&&p<need,t:`${p} pixels per foot: ${got}`+(need&&p<need?`. ${r.dri} needs ${need}. Use a tighter lens or a narrower view.`:'')});
 }
 if(parseFloat(r.run)>328)out.push({warn:true,t:'Cable run is over the 328 ft limit. Plan an extender, a closer switch or fiber.'});
 return out;
}
function doorNotes(r){
 return r.hw==='Mag Lock'?[{warn:true,t:'Mag lock: include fire alarm release, push-to-exit button and signage.'}]:[];
}
const rowNotes=(key,r)=>key==='cctv_cameras'?cameraNotes(r):key==='access_doors'?doorNotes(r):[];
/* Field estimate: GB per day per camera x days x 1.2 headroom. */
function storageEstimate(d){
 const days=Math.max(parseInt(G(d,'cctv_retention'))||0,parseInt(G(d,'cctv_compretention'))||0);
 const rows=(d.tables.cctv_cameras||[]).filter(rowUsed);if(!days||!rows.length)return '';
 const gb=rows.reduce((a,r)=>a+({'8MP':86,'12MP':130}[r.res]||43),0)*days*1.2;
 return `About ${(gb/1000).toFixed(1)} TB for ${rows.length} camera${rows.length===1?'':'s'} at ${days} days. Field estimate only: use the vendor calculator for the proposal.`;
}

/* =============== MEDDPICC ===============
   ev = what the walk recorded. The rep then marks each item Confirmed or Assumed. Only Confirmed counts. */
const MED=[['M','Metrics'],['E','Economic Buyer'],['DC','Decision Criteria'],['DP','Decision Process'],['PP','Paper Process'],['I','Identified Pain'],['C','Champion'],['CO','Competition']];
const MEDLETTER={M:'M',E:'E',DC:'D',DP:'D',PP:'P',I:'I',C:'C',CO:'C'};
const MEDTASK={
 M:'Ask what the current problem costs each year',E:'Find out who signs the purchase order and get an introduction',
 DC:'Ask what the winning bid must prove',DP:'Ask for the approval steps and the timeline',
 PP:'Ask whose contract paper is used and how long purchasing takes',I:'Ask what deadline makes this urgent',
 C:'Find a champion and test access, personal stake and action',CO:'Ask who else is quoting, and if doing nothing is an option'};
function evalMeddpicc(d0,sys){
 const d=scoped(d0,sys),any=k=>sys.map(id=>G(d,id+k)).find(Boolean)||'';
 const join=(...a)=>a.flat().filter(Boolean).join('; ');
 const list=k=>[].concat(G(d,k)||[]);
 const counts=sys.map(id=>[sysCount(d,id),SCHEMA[id].count.unit]).filter(x=>x[0]).map(x=>x.join(' ')).join(', ');
 const budget=G(d,'pv_budget')||any('_budget'),crit=sys.flatMap(id=>platReason(d,id));
 const dmThere=d.fields.pv_dmsite||sys.some(id=>d.fields[id+'_dmpresent']);
 const buyer=G(d,'pv_signer')||join(G(d,'pv_dmname'),G(d,'pv_dm'));
 const ev={
  M:G(d,'pv_cost')?join('Cost now: '+G(d,'pv_cost'),budget&&'Budget: '+budget,counts):(budget&&counts?join('Budget: '+budget,counts):''),
  E:buyer?join(buyer,dmThere?'at the walk':'not confirmed at the walk'):'',
  DC:G(d,'pv_criteria')||(crit.length?join(crit.slice(0,4)):''),
  DP:join(list('pv_decproc'),(G(d,'pv_timeline')||any('_timeline'))&&'Timeline: '+(G(d,'pv_timeline')||any('_timeline'))),
  PP:join(G(d,'pv_paper'),(d.fields.fire_permit||d.fields.burg_permit)&&'Permit required',G(d,'fire_permitmuni'),G(d,'burg_permitno')&&'Permit '+G(d,'burg_permitno')),
  I:join(G(d,'pv_deadline'),G(d,'pv_reason'),list('pv_urgency'),G(d,'fire_violations'),G(d,'fire_inspresult')==='Failed'&&'Failed inspection',G(d,'burg_falsehist')),
  C:join(G(d,'pv_champion'),list('pv_champchecks').length&&list('pv_champchecks').length+' of 3 checks passed'),
  CO:G(d,'pv_competing')||any('_competing')
 };
 return MED.map(([k,el])=>{const st=ev[k]||d.med&&d.med[k]?((d.med||{})[k]||'a'):'b';return {k,el,sub:MEDLETTER[k],ev:ev[k],st,ok:st==='c'};});
}
const medScore=R=>R.filter(r=>r.ok).length;
const QUOTE_MIN=4;

/* =============== WHAT IS MISSING FROM THE WALK =============== */
const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
/* Cameras or doors that have an answer, a photo or a pin. */
function itemList(d,id){
 const rows=d.tables[sysTable(id).key]||[],pinned=new Set(((d.plans||{})[id]||[]).flatMap(p=>(p.pins||[]).map(q=>q.n))),out=[];
 for(let i=0;i<Math.max(rows.length,...pinned);i++)if(rowUsed(rows[i])||pinned.has(i+1))out.push({n:i+1,r:rows[i]||{}});
 return out;
}
/* Fire and intrusion devices are optional, and need only a location. */
const itemMissing=(r,id)=>sysTable(id).opt?(rowUsed(r)&&!r.loc?['no location']:[]):[!r.loc&&'no location',id==='cctv'&&!r.type&&'no camera type',!r._photo&&'no photo'].filter(Boolean);
const itemName=r=>[r.loc,r.type].filter(Boolean).join(', ');
function sysGaps(d,id){
 const t=sysTable(id),name=SCHEMA[id].name,out=[];
 if(t){
  const list=itemList(d,id),u=t.unit;if(!list.length&&!t.opt)out.push({t:`${name}: no ${u.toLowerCase()}s added`,to:'s/'+id});
  list.forEach(x=>{const m=itemMissing(x.r,id);if(m.length)out.push({t:`${t.opt?name+' '+u.toLowerCase():u} ${x.n}: ${m.join(', ')}`,to:`i/${id}/${x.n}`});});
 }
 if((!t||t.opt)&&!sysCount(d,id))out.push({t:`${name}: no ${SCHEMA[id].count.unit} counted`,to:'s/'+id});
 if(!G(d,id+'_platform'))out.push({t:`${name}: no platform picked`,to:'s/'+id});
 return out;
}
function walkGaps(d,sys){
 const out=[];
 if(!G(d,'pv_company'))out.push({t:'No company name',to:'s/previsit'});
 if(!G(d,'pv_address'))out.push({t:'No address',to:'s/previsit'});
 if(!((d.photos||{}).site_photos||[]).length)out.push({t:'No site photos',to:'s/site'});
 if(!sys.length)out.push({t:'No system picked',to:'home'});
 return out.concat(...sys.map(id=>sysGaps(d,id)));
}
const countText=(d,id)=>{const n=sysCount(d,id),u=SCHEMA[id].count.unit;return n+' '+(n===1?u.replace(/s\b/g,''):u);};
function sysStatus(d,id){
 const g=sysGaps(d,id),t=sysTable(id),n=sysCount(d,id),u=countText(d,id);
 if(!g.length)return {ok:1,t:`${u}${t&&!t.opt?', all with photos':''}`};
 return {bad:1,t:(n?`${u}. `:'')+cap(g[0].t.replace(SCHEMA[id].name+': ',''))+(g.length>1?`, and ${g.length-1} more missing`:'')};
}

/* =============== REPORT MODEL (one source for the PDF and the printed page) =============== */
const showVal=(f,v)=>v===true?'Yes':Array.isArray(v)?v.join(', '):f.t==='date'?fmtDay(v):String(v);
const answered=(fs,d,skip=[])=>(fs||[]).filter(f=>f.t!=='photos'&&f.t!=='cur'&&!skip.includes(f.k)&&has(d,f.k)&&showIfOK(f,d)).map(f=>[f.l,showVal(f,d.fields[f.k])]);
/* The customer copy leaves out what the sales team learned about the deal. full = the internal copy. */
const INTERNAL=['Proposal Notes & Next Steps','Service & Recurring Revenue'],DEALROWS=['ICP','Budget','Competing bids'];
function reportModel(d0,sys,full){
 const d=scoped(d0,sys),R=evalMeddpicc(d,sys),v=k=>showVal({},G(d,k)||'—'),any=k=>sys.map(id=>G(d,id+k)).find(Boolean);
 const head=[['Address',v('pv_address')],['City',cityOf(d)||'—'],['Contact',[G(d,'pv_contact'),G(d,'pv_title')].filter(Boolean).join(', ')||'—'],
  ['Phone',v('pv_phone')],['Email',v('pv_email')],['ICP',v('pv_icp')],['Date of walk',fmtDay(G(d,'site_date'))||'—'],['Sales rep',v('site_rep')],
  ['Building',v('site_btype')],['Size',(G(d,'site_sqft')?Number(G(d,'site_sqft')).toLocaleString('en-US')+' sq ft':'—')+(G(d,'site_floors')?', '+G(d,'site_floors')+' floor(s)':'')],
  ['Budget',G(d,'pv_budget')||any('_budget')||'—'],['Timeline',G(d,'pv_timeline')||any('_timeline')||'—'],
  ['Competing bids',G(d,'pv_competing')||any('_competing')||'—'],['Current vendor',has(d,'pv_current')?v('pv_curbrand'):'—']];
 const used=['pv_company','pv_contact','pv_title','pv_phone','pv_email','pv_address','pv_city','pv_city_other','pv_icp','pv_budget','pv_timeline','pv_competing','pv_curbrand','site_date','site_rep','site_btype','site_sqft','site_floors','pv_scope'];
 if(!full)DEALROWS.forEach(k=>head.splice(head.findIndex(r=>r[0]===k),1));
 const shared=s=>full||!INTERNAL.some(x=>s.t.includes(x));
 const intel=(full?[...PREVISIT,...SITE]:SITE.filter(shared)).map(s=>({t:s.t,rows:answered(s.f,d,used)})).filter(s=>s.rows.length);
 const systems=sys.map(id=>{
  const sy=SCHEMA[id],tbl=sysTable(id),rows=[];
  if(tbl){
   const all=d.tables[tbl.key]||[],pinned=new Set(((d.plans||{})[id]||[]).flatMap(p=>(p.pins||[]).map(q=>q.n)));
   for(let i=0;i<Math.max(all.length,...pinned,0);i++){
    const r=all[i]||{};if(!rowUsed(r)&&!pinned.has(i+1))continue;
    rows.push({n:i+1,loc:r.loc||'(no location)',spec:tbl.cols.filter(c=>c.k!=='loc'&&r[c.k]&&(full||id==='access'||c.k==='type')).map(c=>c.l.replace(/\?$/,'')+': '+r[c.k]),notes:full?rowNotes(tbl.key,r).map(x=>x.t):[],photos:rowPhotos(r)});
   }
  }
  const top=['_platform','_projtype'].map(x=>id+x);
  const details=sy.sections.filter(s=>s.f||s.pfq&&full).filter(shared).map(s=>({t:s.t.replace(/^[A-Z]\d? · /,''),
   rows:s.pfq?answered(pfqFields(),d):answered(s.f,d,full?top:[...top,'cctv_wontwork'])})).filter(s=>s.rows.length);
  const st=full&&id==='cctv'?storageEstimate(d):'';if(st)details.push({t:'Storage',rows:[['Estimate',st]]});
  return {id,name:sy.name,unit:tbl&&tbl.unit,plat:G(d,id+'_platform')||(full?'Not picked yet':''),reason:platReason(d,id).join('; '),
   kv:[['Count',countText(d,id)],['Project type',G(d,id+'_projtype')||'—']],
   details,rows,plans:((d.plans||{})[id]||[]).map(p=>({...p,legend:(p.pins||[]).slice().sort((a,b)=>a.n-b.n).map(q=>{const r=tbl&&(d.tables[tbl.key]||[])[q.n-1];return {n:q.n,t:r&&itemName(r)};}).map(x=>x.n+(x.t?' '+x.t:'')).join('  ·  '),pins:(p.pins||[]).map(q=>({...q,type:tbl&&((d.tables[tbl.key]||[])[q.n-1]||{}).type||''}))}))};
 });
 if(full){const old=Object.entries(RETIRED).filter(([k])=>has(d,k)).map(([k,m])=>[m.l||k,showVal({},d.fields[k])]);if(old.length)intel.push({t:'Answers to questions that were removed',rows:old});}
 const known=l=>l.filter(r=>r[1]!=='—');
 systems.forEach(s=>{s.kv=known(s.kv);});
 return {company:G(d,'pv_company')||'Unnamed account',sysNames:sys.map(id=>SCHEMA[id].name),head:known(head),intel,systems,score:medScore(R),
  open:full?[...walkGaps(d,sys).map(g=>g.t),...R.filter(r=>!r.ok).map(r=>r.el)]:[],photos:(d.photos||{}).site_photos||[]};
}
const pfqFields=()=>PFQ.map(q=>({k:'cctv_'+q.k,l:q.l,showIf:q.showIf,t:q.num?'num':q.multi?'multi':'radio',o:q.a.map(x=>x[0])}));
const BRAND='Eastern NC Security Solutions',TAGLINE='compliant, secure, and stress-free, all under one roof';

/* ---- printed page ---- */
async function reportHTML(d,sys,full){
 const m=reportModel(d,sys,full),kv=rows=>`<div class="ps-grid">${rows.map(r=>`<div class="ps-kv"><b>${esc(r[0])}</b><span>${esc(r[1])}</span></div>`).join('')}</div>`;
 const det=l=>l.map(s=>`<div class="ps-sub">${esc(s.t)}</div>${kv(s.rows)}`).join('');
 const img=async id=>{const u=await PhotoStore.getURL(id);return u?`<img src="${esc(u)}" alt="">`:'';};
 let body='';
 for(const s of m.systems){
  let rows='';for(const r of s.rows){const im=(await Promise.all(r.photos.map(img))).filter(Boolean);rows+=`<tr><td>${r.n}</td><td><b>${esc(r.loc)}</b><br>${esc(r.spec.join(' · '))}${r.notes.map(n=>`<br><i>${esc(n)}</i>`).join('')}</td><td>${im.length?`<div class="ps-pics n${Math.min(3,im.length)}">${im.join('')}</div>`:''}</td></tr>`;}
  let plans='';for(const p of s.plans){const u=await planComposite(p);if(u)plans+=`<div class="ps-planwrap"><div class="ps-sub">${esc(p.name||'Floor plan')}</div><img class="ps-plan" src="${u}" alt=""><div class="ps-note">${esc(p.legend)}</div></div>`;}
  body+=`<section class="ps-sec"><div class="ps-sec-h">${esc(s.name)}</div>${s.plat?`<div class="ps-plat"><b>Recommended platform: ${esc(s.plat)}</b>${s.reason?'<br>Why: '+esc(s.reason):''}</div>`:''}${kv(s.kv)}${det(s.details)}
   ${rows?`<table class="ps-tbl"><thead><tr><th>#</th><th>${esc(s.unit)}</th><th>Photo</th></tr></thead><tbody>${rows}</tbody></table>`:''}${plans}</section>`;
 }
 let gal='';for(const [i,id] of m.photos.entries()){const h=await img(id);if(h)gal+=`<figure>${h}<figcaption>Site photo ${i+1}</figcaption></figure>`;}
 return `<div class="ps-hd"><div class="ps-brand">${BRAND}<small>Site walk report${full?': internal copy':''}</small></div><div class="ps-meta">${fmtDay(isoLocal())}<br>${esc(m.sysNames.join(' · '))}</div></div>
  <div class="ps-co">${esc(m.company)}</div>${kv(m.head)}
  ${m.open.length?`<div class="ps-open"><b>Confirm before quoting:</b> ${esc(m.open.join(', '))}</div>`:''}${det(m.intel)}${body}
  ${gal?`<section class="ps-sec"><div class="ps-sec-h">Site photos</div><div class="ps-gal">${gal}</div></section>`:''}
  <div class="ps-ft">${BRAND}: ${TAGLINE}</div>`;
}
async function printReport(d,sys,full){
 const root=$('#printRoot');root.innerHTML=await reportHTML(d,sys,full);
 await Promise.all($$('img',root).map(i=>i.decode().catch(()=>{})));
 window.print();
}

/* ---- floor plan with its pins drawn on ---- */
async function planComposite(pl){
 const url=await PhotoStore.getURL(pl.photo);if(!url)return '';
 const im=new Image();im.src=url;try{await im.decode();}catch(e){return '';}
 const cv=document.createElement('canvas');cv.width=im.naturalWidth;cv.height=im.naturalHeight;
 const c=cv.getContext('2d');c.drawImage(im,0,0);
 const R=Math.max(14,Math.round(Math.max(cv.width,cv.height)*0.02));c.textAlign='center';c.textBaseline='middle';
 (pl.pins||[]).forEach(p=>{const x=p.x*cv.width,y=p.y*cv.height;
  c.beginPath();c.arc(x,y,R,0,Math.PI*2);c.fillStyle='#F2921D';c.fill();c.lineWidth=Math.max(2,R*0.14);c.strokeStyle='#182632';c.stroke();
  c.fillStyle='#182632';c.font='700 '+Math.round(R*(String(p.n).length>2?0.9:1.15))+'px Arial';c.fillText(String(p.n),x,y+1);
  if(p.type){c.font='700 '+Math.round(R*0.95)+'px Arial';const w=c.measureText(p.type).width+R*0.7,h=R*1.35,ty=y+R*1.2;c.fillRect(x-w/2,ty,w,h);c.fillStyle='#fff';c.fillText(p.type,x,ty+h/2+1);}});
 return cv.toDataURL('image/jpeg',0.85);
}

/* ---- PDF ---- */
const loaded={};
function loadScript(u){
 return loaded[u]||(loaded[u]=new Promise((res,rej)=>{
  const s=document.createElement('script');s.src=u;s.onload=res;
  s.onerror=()=>{delete loaded[u];s.remove();rej(new Error('Could not load a part of the app. Connect once, then try again.'));};
  document.head.appendChild(s);}));
}
/* The PDF's built-in fonts only hold Western characters. */
const pdfText=s=>String(s==null?'':s).replace(/≥/g,'>=').replace(/≤/g,'<=').replace(/→/g,'>').replace(/[\u2028\u2029]/g,'\n').replace(/\t/g,' ')
 .replace(/[^\n\x20-\x7e\u00a1-\u00ff–—‘’“”•…€™]/gu,'').trim();
const pdfName=(d,full)=>`SiteWalk_${full?'INTERNAL_':''}${(String(G(d,'pv_company')||'walk').replace(/[^a-z0-9]+/gi,'_').replace(/^_|_$/g,'')||'walk').slice(0,60)}_${G(d,'site_date')||isoLocal()}.pdf`;
async function buildPdf(d,sys,full){
 await loadScript('vendor/jspdf.umd.min.js');await loadScript('vendor/jspdf.plugin.autotable.min.js');
 const m=reportModel(d,sys,full),doc=new jspdf.jsPDF({unit:'mm',format:'letter',compress:true});
 const L=14,W=doc.internal.pageSize.getWidth()-2*L,H=doc.internal.pageSize.getHeight()-16;let y=14;
 const INK=[19,28,36],STEEL=[24,38,50],MUTED=[80,95,106],ORANGE=[242,146,29],LINE=[213,221,226];
 const need=h=>{if(y+h>H){doc.addPage();y=14;}};
 const font=(sz,b,col=INK)=>{doc.setFont('helvetica',b?'bold':'normal');doc.setFontSize(sz);doc.setTextColor(...col);};
 const table=o=>{doc.autoTable({startY:y,margin:{left:L,right:L,top:14,bottom:16},theme:'plain',...o,
  styles:{font:'helvetica',fontSize:9,cellPadding:{top:1.1,bottom:1.1,left:1.5,right:1.5},textColor:INK,overflow:'linebreak',valign:'top',...(o.styles||{})}});y=doc.lastAutoTable.finalY+3;};
 const kv=(rows,two)=>{
  const lab={fontStyle:'bold',textColor:MUTED},body=[];
  if(two)for(let i=0;i<rows.length;i+=2)body.push([...rows[i],...(rows[i+1]||['',''])].map(pdfText));
  else rows.forEach(r=>body.push(r.map(pdfText)));
  table({body,columnStyles:two?{0:{...lab,cellWidth:29},1:{cellWidth:W/2-29},2:{...lab,cellWidth:29},3:{cellWidth:W/2-29}}:{0:{...lab,cellWidth:68}},
   styles:{lineColor:LINE,lineWidth:{bottom:0.15}}});
 };
 const bar=t=>{need(46);y+=2;doc.setFillColor(...STEEL);doc.rect(L,y,W,8,'F');font(11,1,[255,255,255]);doc.text(pdfText(t).toUpperCase(),L+3,y+5.5);y+=11;};
 const sub=t=>{need(16);y+=1;font(10,1,STEEL);doc.text(pdfText(t),L,y+3);y+=5;};
 const box=(t,bg,edge)=>{font(9.5,0);const ln=doc.splitTextToSize(pdfText(t),W-8),h=ln.length*4.2+4;need(h+3);doc.setFillColor(...bg);doc.rect(L,y,W,h,'F');doc.setFillColor(...edge);doc.rect(L,y,1.2,h,'F');doc.text(ln,L+4,y+5);y+=h+3;};
 const pic=async(id,edge)=>{
  const b=await PhotoStore.getBlob(id);if(!b)return null;
  try{const s=await downscale(b,edge,0.75);const u=await blobToDataURL(s),p=doc.getImageProperties(u);return {u,r:p.width/p.height};}catch(e){return null;}
 };
 const fit=(p,w,h)=>p.r>w/h?[w,w/p.r]:[h*p.r,h];

 font(14,1,STEEL);doc.text(BRAND,L,y+4);font(8.5,1,[143,82,6]);doc.text(full?'SITE WALK REPORT: INTERNAL COPY':'SITE WALK REPORT',L,y+8.5);
 font(8.5,0,MUTED);doc.text([fmtDay(isoLocal()),pdfText(m.sysNames.join(' · '))],L+W,y+4,{align:'right'});
 y+=11;doc.setDrawColor(...ORANGE);doc.setLineWidth(0.7);doc.line(L,y,L+W,y);y+=8;
 font(18,1);const nm=doc.splitTextToSize(pdfText(m.company)||'Unnamed account',W);doc.text(nm,L,y);y+=nm.length*7-3;
 kv(m.head,true);
 if(m.open.length)box('Confirm before quoting: '+m.open.join(', '),[251,231,228],[194,59,43]);
 for(const s of m.intel){sub(s.t);kv(s.rows);}
 for(const s of m.systems){
  bar(s.name);
  if(s.plat)box('Recommended platform: '+s.plat+(s.reason?'\nWhy: '+s.reason:''),[251,240,220],ORANGE);
  kv(s.kv,true);
  for(const x of s.details){sub(x.t);kv(x.rows);}
  if(s.rows.length){
   const pics=[];for(const r of s.rows){const l=[];for(const id of r.photos){const p=await pic(id,700);if(p)l.push(p);}pics.push(l);}
   /* One photo is large. Up to 4 go two in a row, and more go three in a row. */
   const most=Math.max(0,...pics.map(l=>l.length)),any=most>0,pw=most>1?84:42;
   const grid=l=>{const c=l.length>4?3:l.length>1?2:1,w=l.length>4?25:38,h=l.length>4?19:28;return {c,w,h,tall:Math.ceil(l.length/c)*(h+2)+1};};
   need(any?27+(pics[0].length?grid(pics[0]).tall:12):30);sub(s.unit+' schedule');
   table({head:[['#','Location and details',...(any?['Photo']:[])]],
    body:s.rows.map((r,i)=>[String(r.n),pdfText(r.loc)+'\n'+pdfText(r.spec.join('  ·  '))+(r.notes.length?'\n'+pdfText(r.notes.join('\n')):''),...(any?['']:[])].map((c,j)=>j===2&&pics[i].length?{content:'',styles:{minCellHeight:grid(pics[i]).tall}}:c)),
    rowPageBreak:'avoid',columnStyles:{0:{cellWidth:10,fontStyle:'bold'},...(any?{2:{cellWidth:pw}}:{})},
    headStyles:{fillColor:[238,242,244],fontStyle:'bold'},styles:{lineColor:LINE,lineWidth:0.15,cellPadding:1.8},
    didDrawCell:c=>{if(any&&c.section==='body'&&c.column.index===2){const l=pics[c.row.index],g=grid(l);l.forEach((p,i)=>{const [w,h]=fit(p,g.w,g.h);doc.addImage(p.u,'JPEG',c.cell.x+2+(i%g.c)*(g.w+2),c.cell.y+1.5+Math.floor(i/g.c)*(g.h+2),w,h);});}}});
  }
  for(const p of s.plans){
   const u=await planComposite(p);if(!u)continue;
   const q=doc.getImageProperties(u),[w,h]=fit({r:q.width/q.height},W,190);
   need(h+16);sub(p.name||'Floor plan');doc.addImage(u,'JPEG',L,y,w,h);y+=h+3;
   if(p.legend){font(8.5,0,MUTED);const ln=doc.splitTextToSize(pdfText(p.legend),W);need(ln.length*4);doc.text(ln,L,y+2);y+=ln.length*4+2;}
  }
 }
 const pics=[];for(const id of m.photos){const p=await pic(id,1100);if(p)pics.push(p);}
 if(pics.length){
  bar('Site photos');const cw=(W-6)/2,ch=68;
  for(let i=0;i<pics.length;i+=2){
   need(ch+7);
   [pics[i],pics[i+1]].forEach((p,j)=>{if(!p)return;const x=L+j*(cw+6),[w,h]=fit(p,cw,ch);doc.addImage(p.u,'JPEG',x,y,w,h);font(8,0,MUTED);doc.text('Site photo '+(i+j+1),x,y+h+3.5);});
   y+=ch+7;
  }
 }
 const n=doc.getNumberOfPages();
 for(let i=1;i<=n;i++){doc.setPage(i);font(7.5,0,MUTED);doc.text(`${BRAND}: ${TAGLINE}`,L,H+9);doc.text(`Page ${i} of ${n}`,L+W,H+9,{align:'right'});}
 doc.setProperties({title:'Site walk: '+pdfText(m.company),author:BRAND});
 return doc.output('blob');
}
