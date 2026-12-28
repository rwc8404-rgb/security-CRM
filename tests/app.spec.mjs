import {test as base,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {readFile} from 'node:fs/promises';

/* Every test also fails on a page error, a console error or a blocked resource. */
const test=base.extend({page:async({page},use)=>{
 const bad=[];page.on('pageerror',e=>bad.push(e.message));page.on('console',m=>{if(m.type()==='error')bad.push(m.text());});
 page.answers=[];page.on('dialog',d=>{page.answers.push(d.message());return page.refuse?d.dismiss():d.accept();});
 await use(page);expect(bad).toEqual([]);
}});
const KEY='encs_field_console_v1',DRAFT='encs_walk_draft_v1';
const ls=(p,k)=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),k);
const APP='/Field_Console_Drive.html';
const seed=(page,o)=>page.addInitScript(o=>{if(sessionStorage.seeded)return;sessionStorage.seeded=1;for(const k in o)localStorage.setItem(k,typeof o[k]==='string'?o[k]:JSON.stringify(o[k]));},o);
async function jpg(page,color='#c33',w=640,h=480){
 const u=await page.evaluate(([c,w,h])=>{const k=document.createElement('canvas');k.width=w;k.height=h;const x=k.getContext('2d');x.fillStyle=c;x.fillRect(0,0,w,h);return k.toDataURL('image/jpeg');},[color,w,h]);
 return {name:'p.jpg',mimeType:'image/jpeg',buffer:Buffer.from(u.split(',')[1],'base64')};
}
const to=(page,id)=>page.locator(`[data-goto="${id}"]`).first().click();
const back=page=>page.getByRole('button',{name:'Back'}).first().click();
const acc=async(page,name)=>{const h=page.locator('.acc-head',{hasText:name}).first();if(await h.getAttribute('aria-expanded')==='false')await h.click();};
const title=page=>page.locator('#hdTitle');
const blobs=page=>page.evaluate(()=>new Promise(r=>{const q=indexedDB.open('encs_photos_v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('blobs');q.onsuccess=()=>{const g=q.result.transaction('blobs').objectStore('blobs').getAllKeys();g.onsuccess=()=>{q.result.close();r(g.result);};};}));
const toast=page=>page.locator('#toast');
/* The app asks for a Google sign-in. Most tests run it without a Google ID, so they can go on without one. */
const noId=page=>page.route('**/js/drive.js',async r=>{const a=await r.fetch();await r.fulfill({response:a,body:(await a.text()).replace(/DEFAULT_CLIENT_ID='[^']*'/,"DEFAULT_CLIENT_ID=''")});});
async function start(page,o={}){await noId(page);await seed(page,{encs_skip:'1',...o});await page.goto(APP);}
async function walk(page,name='Test Co',...systems){await page.fill('#f_pv_company',name);for(const s of systems){if(await page.locator('[data-addopen]').count())await page.click('[data-addopen]');await page.click(`[data-addsys="${s}"]`);}}
async function photo(page,color){await page.locator('[data-photo="row"]').first().setInputFiles(await jpg(page,color));await expect(page.locator('.ph img')).toHaveAttribute('src',/^blob:/);}
async function plan(page){await acc(page,'Floor Plan');await page.locator('[data-planfile]').first().setInputFiles(await jpg(page,'#ddd',900,600));await expect(page.locator('.plan-stage').first()).toBeVisible();}
async function save(page){await to(page,'finish');await page.click('[data-savewalk]');await expect(title(page)).toContainText('Saved walks');}
const pick=(page,name)=>page.locator('label.chip:visible').filter({hasText:new RegExp(`^${name}$`)});
const loc=page=>page.locator('[data-col="loc"]');

test('a full fake walk: fire, CCTV, access and intrusion, to ready to quote and a PDF',async({page},info)=>{
 await start(page);await expect(page).toHaveTitle('Security Site Walk');await walk(page,'Sample Mechanical, Inc.','cctv','access','fire','burglar');
 await expect(page.locator('.rq')).toContainText('Not yet');await to(page,'s/previsit');await page.fill('#f_pv_address','100 Test Road');await page.selectOption('#f_pv_city','Other');await page.fill('#f_pv_city_other','Lumberton');
 await acc(page,'Decision-Maker');await page.fill('#f_pv_champion','Internal champion name');await page.fill('#f_pv_competing','Rival Alarm');await page.fill('#f_pv_budget','$12K');await to(page,'home');
 await to(page,'s/site');await page.locator('[data-photo="site_photos"]').last().setInputFiles([await jpg(page,'#3a3'),await jpg(page,'#33a',480,640)]);await expect(page.locator('.thumb')).toHaveCount(2);await to(page,'home');
 await to(page,'s/cctv');await page.locator('#itemList .btn').click();
 for(const [i,p] of['Front entrance','Loading dock','Office'].entries()){await expect(title(page)).toContainText(`Camera ${i+1} of`);await loc(page).fill(p);await pick(page,['Dome','Bullet','Turret'][i]).click();if(i<2)await photo(page,i?'#963':'#c33');if(i<2)await page.click('[data-next]');}
 await pick(page,'Identify').click();await acc(page,'More questions');await page.fill('[data-col="width"]','80');await page.locator('label.chip',{hasText:'4MP'}).click();await expect(page.locator('#itemNotes')).toContainText('Identify needs 60');
 await back(page);await expect(page.locator('#itemList .hrow')).toHaveCount(3);await expect(page.locator('#itemList')).toContainText('No photo');
 await acc(page,'Platform and notes');await page.selectOption('#f_cctv_platform','Hybrid');await plan(page);await page.locator('.plan-stage').click({position:{x:100,y:80}});await expect(page.locator('.pinchip')).toContainText('Front entrance, Dome');await expect(page.locator('.pin i')).toHaveText('Dome');await to(page,'home');
 await to(page,'s/access');await page.locator('#itemList .btn').click();await loc(page).fill('Server room');await pick(page,'Mag Lock').click();await expect(page.locator('#itemNotes')).toContainText('fire alarm release');await photo(page,'#35c');await back(page);
 await acc(page,'Platform and notes');await page.selectOption('#f_access_platform','Genetec');await to(page,'home');
 await to(page,'s/fire');await acc(page,'Detection Devices');await page.fill('#f_fire_nSmoke','12');await acc(page,'Platform and notes');await page.selectOption('#f_fire_platform','Edwards EST');await to(page,'home');
 await to(page,'s/burglar');await page.evaluate(()=>document.querySelectorAll('.acc-head[aria-expanded=false]').forEach(h=>h.click()));await page.fill('#f_burg_zones','4');await page.selectOption('#f_burglar_platform','Alarm.com');await to(page,'home');
 await to(page,'finish');await expect(page.locator('#screen .slim')).toHaveText(['Camera 3: no photo']);for(const k of['M','E','DC','I'])await page.click(`[data-med="${k}"][data-v="c"]`);
 await expect(page.locator('.gap-summary')).toContainText('Not ready');await page.locator('#screen .slim').click();await photo(page,'#cc3');await page.click('.nums [data-goitem="1"]');await expect(loc(page)).toHaveValue('Front entrance');await back(page);await to(page,'home');
 await expect(page.locator('.rq')).toContainText('Ready to quote? Yes');await to(page,'preview');
 const sheet=page.locator('#sheet');await expect(sheet).toContainText('Server room');for(const x of['Internal champion name','Rival Alarm','$12K','Identify','Scene width'])await expect(sheet).not.toContainText(x);for(const x of['Loading dock','Camera type: Bullet','1 Front entrance, Dome'])await expect(sheet).toContainText(x);await expect(sheet.locator('img')).toHaveCount(7);
 const pdf=async n=>{const [d]=await Promise.all([page.waitForEvent('download'),page.click('[data-pdf="save"]')]);const f=info.outputPath(n);await d.saveAs(f);const b=await readFile(f);expect(b.subarray(0,5).toString()).toBe('%PDF-');expect(b.toString('latin1').match(/\/Subtype \/Image/g).length).toBeGreaterThanOrEqual(7);return d.suggestedFilename();};
 expect(await pdf('customer.pdf')).toMatch(/^SiteWalk_Sample_Mechanical_Inc_\d{4}-\d\d-\d\d\.pdf$/);
 await page.click('[data-pdffull="1"]');for(const x of['Internal champion name','Rival Alarm','$12K','Identify','Scene width'])await expect(sheet).toContainText(x);expect(await pdf('internal.pdf')).toContain('INTERNAL');
 await back(page);await save(page);await expect(page.locator('.rec')).toContainText('Ready to quote');await expect(page.locator('.rec')).toContainText('Lumberton');
 expect(await ls(page,DRAFT)).toBeNull();const w=(await ls(page,KEY)).walks;expect(w).toHaveLength(1);expect(w[0].walk.tables.cctv_cameras[2]).toMatchObject({loc:'Office',dri:'Identify',res:'4MP',width:'80'});
});

test('the short address opens the app',async({page})=>{
 await noId(page);await seed(page,{encs_skip:'1'});await page.goto('/');await expect(page).toHaveURL(/\/Field_Console_Drive\.html/);await expect(page.locator('#f_pv_company')).toBeVisible();
});

test('a walk needs a company and a system, and names are shown as text',async({page})=>{
 await start(page);await to(page,'finish');await page.click('[data-savewalk]');await expect(toast(page)).toContainText('company');
 await page.fill('#f_pv_company',"Bob's <b>Bait</b> & Tackle");await to(page,'finish');await page.click('[data-savewalk]');await expect(toast(page)).toContainText('system');
 await page.click('[data-addsys="fire"]');await expect(title(page)).toContainText("Bob's <b>Bait</b> & Tackle");await save(page);await expect(page.locator('.rec h2')).toHaveText("Bob's <b>Bait</b> & Tackle");
});

test('a dropdown starts blank, and a second tap clears a choice',async({page})=>{
 await start(page);await walk(page,'A','cctv');await to(page,'s/cctv');await acc(page,'Platform and notes');await expect(page.locator('#f_cctv_platform')).toHaveValue('');
 await pick(page,'Retrofit / Upgrade').click();await pick(page,'Takeover').click();expect(await page.evaluate(()=>walkState.fields.cctv_projtype)).toBe('Takeover');
 await pick(page,'Takeover').click();expect(await page.evaluate(()=>walkState.fields.cctv_projtype)).toBeUndefined();
});

test('the open walk comes back after a reload, and the phone back button stays in the app',async({page})=>{
 await start(page);await walk(page,'Test Co','cctv');await to(page,'s/cctv');await page.locator('#itemList .btn').click();await loc(page).fill('Front door');await photo(page);await page.click('[data-next]');
 await page.goBack();await expect(title(page)).toContainText('CCTV');await plan(page);await page.locator('.plan-stage').click({position:{x:100,y:80}});await page.goBack();await expect(title(page)).toContainText('Test Co');
 await page.reload();await expect(page.locator('.resume-banner')).toContainText('Your open walk is back');await to(page,'s/cctv');await expect(page.locator('.pic img')).toHaveAttribute('src',/^blob:/);await expect(page.locator('.pinchip')).toContainText('Front door');
 await to(page,'home');await page.click('[data-newwalk]');await expect(page.locator('#f_pv_company')).toHaveValue('');await expect.poll(()=>blobs(page)).toEqual([]);
});

test('deleting a camera moves the pins, and a pin can be dragged',async({page})=>{
 await start(page);await walk(page,'Test Co','cctv');await to(page,'s/cctv');await plan(page);
 for(const [i,x] of[60,130,200].entries()){await page.locator('.plan-stage').click({position:{x,y:80}});await expect(page.locator('.pin')).toHaveCount(i+1);}
 await expect(page.locator('#itemList .hrow')).toHaveCount(3);await to(page,'i/cctv/3');await loc(page).fill('Dock');await page.click('.nums [data-goitem="1"]');await page.click('[data-delitem]');expect(page.answers.at(-1)).toContain('its pin');
 await expect(page.locator('#itemList .hrow').nth(1)).toContainText('Camera 2: Dock');await expect(page.locator('.pin')).toHaveText(['1','2']);await expect(page.locator('.pinchip').nth(1)).toContainText('Dock');
 const pin=page.locator('.pin').first();await page.waitForTimeout(300);await pin.evaluate(e=>e.scrollIntoView({block:'center'}));const b=await pin.boundingBox();await page.mouse.move(b.x+15,b.y+15);await page.mouse.down();await page.mouse.move(b.x+75,b.y+45,{steps:4});await page.mouse.up();
 const a=await pin.boundingBox();expect(Math.round(a.x-b.x)).toBeGreaterThan(45);await expect(page.locator('.pin')).toHaveCount(2);
});

test('a pin takes a typed number and a camera type, and a tap changes the type',async({page})=>{
 await start(page);await walk(page,'Test Co','cctv');await to(page,'s/cctv');await plan(page);const types=()=>page.evaluate(()=>walkState.tables.cctv_cameras.map(r=>r&&r.type));
 await page.fill('[data-plannext]','5');await page.selectOption('[data-plantype]','Turret');await page.locator('.plan-stage').click({position:{x:60,y:80}});
 await expect(page.locator('.pin')).toHaveText('5Turret');await expect(page.locator('[data-plannext]')).toHaveValue('6');await expect(page.locator('[data-plantype]')).toHaveValue('Turret');
 await page.selectOption('[data-plantype]','PTZ');await page.locator('.plan-stage').click({position:{x:200,y:80}});await expect(page.locator('.pin')).toHaveCount(2);expect((await types()).slice(4)).toEqual(['Turret','PTZ']);
 await page.locator('.pin').first().click();await page.selectOption('#pinType','Bullet');await page.getByRole('button',{name:'Close',exact:true}).click();await expect(page.locator('.pin').first()).toHaveText('5Bullet');
 await page.locator('[data-pinopen="6"]').click();await page.getByRole('button',{name:'Open camera 6'}).click();await expect(title(page)).toContainText('Camera 6');await expect(page.locator('label.chip:has(input:checked)',{hasText:'PTZ'})).toBeVisible();await back(page);
 await page.locator('[data-pindel="6"]').click();await expect(page.locator('.pin')).toHaveCount(1);await expect(page.locator('#itemList')).not.toContainText('Camera 6');
});

test('a camera, a door and a fire or intrusion device can each hold more than one photo',async({page},info)=>{
 await start(page);await walk(page,'Test Co','cctv','access','fire','burglar');const add=async(...c)=>page.locator('[data-photo="row"]').last().setInputFiles(await Promise.all(c.map(x=>jpg(page,x)))),shots=page.locator('#itemPhoto img');
 for(const [id,u,n] of[['cctv','Camera',6],['access','Door',3],['fire','Device',2],['burglar','Device',2]]){
  await to(page,'s/'+id);await page.locator('#itemList .btn').click();await loc(page).fill('Spot '+id);await add('#c33');await expect(shots).toHaveCount(1);await add(...['#3c3','#33c','#cc3','#3cc','#c3c'].slice(0,n-1));await expect(shots).toHaveCount(n);
  if(id==='fire')await pick(page,'Pull station').click();await back(page);await expect(page.locator('#itemList')).toContainText(`${u} 1: Spot ${id}`);await expect(page.locator('#itemList')).toContainText(n+' photos');
  if(id==='fire'){await plan(page);await expect(page.locator('[data-plantype]')).toHaveValue('Pull station');await page.locator('.plan-stage').click({position:{x:100,y:80}});await expect(page.locator('.pin')).toHaveText('1Pull station');}
  await to(page,'home');}
 await to(page,'s/cctv');await to(page,'i/cctv/1');const ids=await page.evaluate(()=>rowPhotos(walkState.tables.cctv_cameras[0]));await page.locator('[data-viewrow]').first().click();await page.getByRole('button',{name:'Remove photo'}).click();await expect(shots).toHaveCount(5);
 expect(await page.evaluate(()=>rowPhotos(walkState.tables.cctv_cameras[0]))).toEqual(ids.slice(1));await expect.poll(()=>blobs(page)).not.toContain(ids[0]);
 await back(page);await to(page,'home');await save(page);await page.reload();await to(page,'walks');await page.click('[data-walkopen]');await to(page,'preview');const sheet=page.locator('#sheet');await expect(sheet.locator('.ps-pics img')).toHaveCount(12);for(const x of['Spot fire','Pull station','Spot burglar'])await expect(sheet).toContainText(x);
 const [d]=await Promise.all([page.waitForEvent('download'),page.click('[data-pdf="save"]')]);const f=info.outputPath('many.pdf');await d.saveAs(f);expect((await readFile(f)).toString('latin1').match(/\/Subtype \/Image/g)).toHaveLength(7);/* 6 colors and the plan: equal photos are stored once */
});

test('questions about the current system show only when there is one',async({page})=>{
 await start(page);await walk(page,'A','fire','cctv','access','burglar');const now=page.locator('.curbox label.chip').first(),q={fire:'fire_panelmfr',cctv:'cctv_curplat',access:'access_curplat',burglar:'burg_panelmfr'};
 for(const id in q){await to(page,'s/'+id);const f=page.locator('#f_'+q[id]);await expect(now).toContainText('system now');await expect(f).toBeHidden();await now.click();await expect(f).toBeVisible();await f.fill('Brand '+id);await to(page,'home');}
 await to(page,'s/previsit');await acc(page,'Current System');await expect(page.locator('label.chip:has(input[data-fk="pv_current"]:checked)')).toHaveCount(4);await expect(page.locator('#f_pv_curbrand')).toBeVisible();await to(page,'home');
 await to(page,'s/fire');await now.click();await expect(page.locator('#f_fire_panelmfr')).toBeHidden();await page.reload();await to(page,'s/fire');await expect(page.locator('#f_fire_panelmfr')).toBeHidden();await to(page,'home');
 await to(page,'preview');await page.click('[data-pdffull="1"]');await expect(page.locator('#sheet')).toContainText('Brand cctv');await expect(page.locator('#sheet')).not.toContainText('Brand fire');expect(await page.evaluate(()=>walkState.fields.fire_panelmfr)).toBe('Brand fire');
});

test('answers of removed questions move, and none is lost',async({page})=>{
 await start(page,{[KEY]:{walks:[{id:'o',created:1.79e12,updated:1.79e12,company:'Old',sys:['cctv','fire'],gaps:0,walk:{fields:{pv_company:'Old',cctv_budget:'$8K',fire_budget:'$5K',cctv_timeline:'Spring',cctv_dmpresent:true,cctv_existing:'XRN-1610',pv_signer:'Owner name',fire_exist:true,cctv_lines:['Turret'],cctv_q_view:'__first__'},pd:{},tables:{cctv_cameras:[{loc:'Lobby',lens:'2.8-12 mm'}]},photos:{},plans:{}}}]}});
 await to(page,'walks');await page.click('[data-walkopen]');const f=await page.evaluate(()=>walkState.fields);
 expect(f).toMatchObject({pv_timeline:'Spring',pv_dmsite:true,pv_dmname:'Owner name',pv_current:['Fire alarm','CCTV / cameras'],cctv_existing:'XRN-1610',cctv_lines:['Turret'],cctv_q_view:['__first__']});for(const x of['$8K','$5K'])expect(f.pv_budget).toContain(x);
 await to(page,'s/cctv');await to(page,'i/cctv/1');await acc(page,'More questions');await expect(page.locator('#f_lens')).toHaveValue('2.8-12 mm');await back(page);await to(page,'home');
 await to(page,'preview');await page.click('[data-pdffull="1"]');await expect(page.locator('#sheet')).toContainText('Hanwha camera lines');
});

test('editing a saved walk never harms the saved copy, and saving does not duplicate it',async({page})=>{
 await start(page);await walk(page,'Test Co','access');await to(page,'s/access');await page.locator('#itemList .btn').click();await loc(page).fill('Gate');await photo(page);await back(page);await to(page,'home');await save(page);
 const drop=async()=>{await page.click('[data-walkopen]');await to(page,'s/access');await to(page,'i/access/1');await page.click('[data-viewrow]');await page.getByRole('button',{name:'Remove photo'}).click();await expect(page.locator('.ph.none')).toBeVisible();};
 await drop();expect(await blobs(page)).toHaveLength(1);await page.reload();await expect(page.locator('.resume-banner')).toContainText('editing a saved walk');
 await page.click('[data-cancel-edit]');await expect(page.locator('.resume-banner')).toHaveCount(0);await to(page,'walks');
 await page.click('[data-walkopen]');await to(page,'s/access');await expect(page.locator('.pic img')).toHaveAttribute('src',/^blob:/);await to(page,'home');await to(page,'walks');
 await drop();await back(page);await to(page,'home');await to(page,'s/previsit');await page.fill('#f_pv_company','Renamed');await to(page,'home');await save(page);
 const db=await ls(page,KEY);expect(db.walks).toHaveLength(1);expect(db.walks[0].company).toBe('Renamed');await expect.poll(()=>blobs(page)).toEqual([]);
});

test('removing a system and adding it again keeps its answers',async({page})=>{
 await start(page);await walk(page,'A','cctv','fire');await to(page,'s/cctv');await page.locator('#itemList .btn').click();await loc(page).fill('Gate');await back(page);await page.click('[data-dropsys]');
 await expect(page.locator('[data-goto="s/cctv"]')).toHaveCount(0);await page.click('[data-addopen]');await page.click('[data-addsys="cctv"]');await to(page,'s/cctv');await expect(page.locator('#itemList')).toContainText('Gate');
});

test('platform fit questions suggest a platform',async({page})=>{
 await start(page);await walk(page,'A','cctv');await to(page,'s/cctv');await acc(page,'Platform Fit');await expect(page.locator('#f_cctv_curplat')).toBeHidden();await page.locator('label.chip',{hasText:'There is a camera system now'}).click();const names=await page.$$eval('label.chip input[data-fk^="cctv_q_"]',x=>[...new Set(x.map(i=>i.dataset.fk))]);expect(names).toHaveLength(7);
 for(const n of names)await page.locator(`label:has(input[data-fk="${n}"])`).first().click();for(const [k,v] of[['q_sites','3'],['q_count','40'],['retention','90 days']])await page.fill('#f_cctv_'+k,v);
 await page.locator('#f_cctv_retention').blur();await expect(page.locator('#f_cctv_retention')).toHaveValue('90');await expect(page.locator('#pfqResult')).toContainText('10 of 10 answered');
 const view=page.locator('label:has(input[data-fk="cctv_q_view"])');await view.nth(1).click();expect(await page.evaluate(()=>walkState.fields.cctv_q_view.length)).toBe(2);await expect(page.locator('input[type=number]')).toHaveCount(0);
});

test('walks saved by the first version of the app still open',async({page})=>{
 const px='data:image/jpeg;base64,'+(await jpg(page)).buffer.toString('base64');
 await start(page,{[KEY]:{walks:[{id:'old1',created:1.79e12,updated:1.79e12,company:'Old Co',sys:['cctv','access'],gaps:3,
  walk:{fields:{pv_company:'Old Co',pv_icp:'A category that is gone',cctv_platform:'Hybrid',site_sqft:'<img src=x onerror=alert(1)>'},pd:{access:[{plat:'S2 (On-Prem)',crit:'x'}]},tables:{cctv_cameras:[{loc:'Lobby',mount:'Old mount',io:'Both',_photo:px},{}]},photos:{site_photos:[px]},plans:{}}}],prospects:[{id:'p1',company:'Kept'}],settings:{gdrive:{folder:'My Folder',folderId:''}}}});
 await to(page,'walks');await expect(page.locator('.rec')).toContainText('3 gaps');await page.click('[data-walkopen]');await to(page,'s/previsit');await expect(page.locator('#f_pv_icp')).toHaveValue('A category that is gone');await to(page,'home');
 await to(page,'s/cctv');await to(page,'i/cctv/1');await expect(page.locator('.ph img')).toHaveAttribute('src',/^data:/);await acc(page,'More questions');await expect(page.locator('#f_mount')).toHaveValue('Old mount');await expect(page.locator('label.chip',{hasText:'Both'})).toBeVisible();await back(page);await to(page,'home');
 await to(page,'preview');await expect(page.locator('#sheet')).toContainText('Lobby');await back(page);await save(page);await to(page,'settings');await expect(page.locator('#gdFolder')).toHaveValue('My Folder');
 expect((await ls(page,KEY)).prospects).toEqual([{id:'p1',company:'Kept'}]);
});

test('backup and restore keep walks and photos',async({page,browser})=>{
 await start(page);await walk(page,'A','cctv');await to(page,'s/cctv');await page.locator('#itemList .btn').click();await photo(page);await back(page);await to(page,'home');await save(page);
 await to(page,'settings');const [d]=await Promise.all([page.waitForEvent('download'),page.click('[data-expbackup]')]);const buffer=await readFile(await d.path());expect(Object.keys(JSON.parse(buffer).photos)).toHaveLength(1);
 const ctx=await browser.newContext({serviceWorkers:'block',baseURL:'http://localhost:4173'}),p=await ctx.newPage();p.on('dialog',x=>x.accept());await start(p);await walk(p,'Mine','fire');await save(p);await to(p,'settings');
 const put=b=>p.setInputFiles('#impBackup',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(b)});
 await put('not json');await expect(toast(p)).toContainText('not a backup');
 await put(buffer);await expect(toast(p)).toContainText('1 walk(s) restored');expect((await ls(p,KEY)).walks).toHaveLength(2);expect(await blobs(p)).toHaveLength(1);
 await put(buffer);await expect(toast(p)).toContainText('0 walk(s) restored');await ctx.close();
});

test('a full phone never loses the open walk',async({page})=>{
 await start(page);await walk(page,'Test Co','cctv');await to(page,'finish');
 await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError');};});await page.click('[data-savewalk]');
 await expect(toast(page)).toContainText('NOT SAVED');await back(page);await expect(title(page)).toContainText('Test Co');
});

test('renaming an ICP category updates saved walks',async({page})=>{
 await start(page);await walk(page,'A','fire');await to(page,'s/previsit');const first=await page.locator('#f_pv_icp option').nth(1).textContent();await page.selectOption('#f_pv_icp',first);await to(page,'home');await save(page);await to(page,'settings');
 await page.fill('[data-icp="0"]','New name');await page.locator('[data-icp="0"]').blur();await expect.poll(async()=>(await ls(page,KEY)).walks[0].walk.fields.pv_icp).toBe('New name');
});

test('works with no signal after the first visit',async({browser},info)=>{
 const ctx=await browser.newContext({...info.project.use,serviceWorkers:'allow'}),page=await ctx.newPage();await seed(page,REP);await page.goto(APP);
 await page.evaluate(()=>navigator.serviceWorker.ready);await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 await ctx.setOffline(true);await page.goto(APP);await walk(page,'Offline Co','cctv');await to(page,'preview');const [d]=await Promise.all([page.waitForEvent('download'),page.click('[data-pdf="save"]')]);const f=info.outputPath('o.pdf');await d.saveAs(f);
 await back(page);await to(page,'s/cctv');await acc(page,'Floor Plan');await page.locator('[data-planfile="cctv"]').first().setInputFiles(f);await expect(page.locator('.plan-stage')).toBeVisible({timeout:15000});await ctx.close();
});

/* ---- Google Drive, with a stand-in for Google ---- */
async function fakeGoogle(page,{email='rep@example.com'}={}){
 const files=new Map(),log=[];let n=0;const st={files,log,email,fail:null};
 await page.route('https://accounts.google.com/gsi/client',r=>r.fulfill({contentType:'text/javascript',body:`window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:c=>({requestAccessToken(){setTimeout(()=>c.callback({access_token:'t',expires_in:3600}),5)}})}}};`}));
 await page.route('https://www.googleapis.com/**',async r=>{
  const q=r.request(),u=new URL(q.url()),h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'Location'};
  const json=(b,status=200,x={})=>r.fulfill({status,headers:{...h,...x},contentType:'application/json',body:JSON.stringify(b)});
  if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:h});
  if(u.pathname.endsWith('userinfo'))return json({email:st.email,name:'Rep One'});
  if(st.fail&&st.fail(q,u))return json({error:{errors:[{reason:'backendError'}]}},500);
  const id=u.pathname.match(/files\/([^/]+)$/)?.[1];
  if(u.pathname.startsWith('/upload')){
   if(u.searchParams.get('uploadType')==='resumable'){const m=q.postDataJSON(),k=id||'f'+ ++n;files.set(k,{...files.get(k),...m});return json({},200,{Location:'https://www.googleapis.com/put/'+k});}
   const body=q.postDataBuffer().toString('latin1'),m=JSON.parse(Buffer.from(body.split('\r\n\r\n')[1].split('\r\n--')[0],'latin1').toString()),k=id||'f'+ ++n;
   files.set(k,{...files.get(k),...m,size:body.length,body});log.push(m.name);return json({id:k});
  }
  if(u.pathname.startsWith('/put/')){const k=u.pathname.slice(5);files.get(k).size=q.postDataBuffer().length;return json({id:k});}
  if(q.method()==='POST'){const m=q.postDataJSON(),k='d'+ ++n;files.set(k,m);return json({id:k});}
  if(id)return files.has(id)?json({id,name:files.get(id).name,trashed:false}):json({error:{errors:[{reason:'notFound'}]}},404);
  const s=u.searchParams.get('q'),nm=s.match(/name='((?:\\.|[^'])*)'/)?.[1].replace(/\\(.)/g,'$1'),par=s.match(/'([^']+)' in parents/)?.[1],wid=s.match(/value='([^']+)'/)?.[1];
  return json({files:[...files].filter(([,f])=>wid?f.appProperties?.walkId===wid:f.name===nm&&(!par||f.parents?.includes(par))).map(([id])=>({id}))});
 });
 return st;
}
const REP={encs_rep:{email:'rep@example.com',name:'Rep One'}},RKEY='encs_fc_v2_rep@example.com';

test('sign-in keeps earlier walks, and each walk gets its own Drive folder',async({page})=>{
 const g=await fakeGoogle(page);await start(page);await walk(page,'Before','fire');await save(page);await to(page,'settings');
 await page.fill('#gdClient','abc.apps.googleusercontent.com');await page.locator('#gdClient').blur();await page.click('[data-signin]');
 await expect.poll(()=>ls(page,RKEY).then(d=>d?.walks.length).catch(()=>0)).toBe(1);await expect(page.locator('#f_pv_company')).toBeVisible();
 for(const i of[1,2]){await walk(page,"Twin's",'cctv');await to(page,'s/cctv');await page.locator('#itemList .btn').click();await photo(page);await back(page);await to(page,'home');await save(page);
  await expect.poll(async()=>(await ls(page,RKEY)).walks.every(w=>w.drive?.syncedAt&&!w.dirty)).toBe(true);if(i<2)await page.click('[data-newwalk]');}
 const dirs=[...g.files.values()].filter(f=>f.appProperties);expect(dirs).toHaveLength(3);expect(dirs.filter(f=>f.name.startsWith("Twin's"))).toHaveLength(2);
 expect(g.log.filter(x=>x==='Camera 1.jpg')).toHaveLength(2);expect(g.log.filter(x=>x==='Proposal.pdf')).toHaveLength(3);await expect(page.locator('.callout')).toContainText('All walks are on Google Drive');
});

test('with a Google ID, a rep must sign in, and earlier walks on the phone are kept',async({page})=>{
 const old=(id,c)=>({id,created:1.79e12,updated:1.79e12,company:c,sys:['fire'],walk:{fields:{pv_company:c}}});
 const g=await fakeGoogle(page);await seed(page,{encs_skip:'1',[KEY]:{walks:[old('w1','On phone')],prospects:[{id:'p1',company:'Kept'}]},[RKEY]:{walks:[old('w2','Already mine')]},[DRAFT]:{ts:1.79e12,sys:['cctv'],walk:{fields:{pv_company:'Still open'}},touched:true},encs_walk_draft_v2_x:'0'});
 await page.goto(APP);const gate=page.locator('#gate');await expect(gate).toBeVisible();await expect(page.locator('#gateSkip')).toBeHidden();await expect(page.locator('#gateClientBox')).toBeHidden();
 await page.keyboard.press('Escape');await page.keyboard.press('Escape');await expect(gate).toBeVisible();
 await page.evaluate(k=>localStorage.setItem(k,JSON.stringify({ts:1,sys:['fire'],walk:{fields:{pv_company:'My draft'}}})),'encs_walk_draft_v2_rep@example.com');
 await page.click('#gateSignin');await expect(gate).toBeHidden();await expect.poll(async()=>(await ls(page,RKEY)).walks.map(w=>w.company).sort()).toEqual(['Already mine','On phone','Still open']);
 expect(await ls(page,KEY)).toEqual({walks:[],prospects:[{id:'p1',company:'Kept'}]});await expect(title(page)).toContainText('My draft');
 await to(page,'walks');await page.click('[data-sync]');await expect.poll(async()=>(await ls(page,RKEY)).walks.every(w=>w.drive?.syncedAt)).toBe(true);expect(g.log.filter(x=>x==='walk.json')).toHaveLength(3);
});

test('a signed-in rep can open the app with no signal, and the walk goes to Drive later',async({browser},info)=>{
 const ctx=await browser.newContext({...info.project.use,serviceWorkers:'allow'}),page=await ctx.newPage();await seed(page,REP);await page.goto(APP);
 await page.evaluate(()=>navigator.serviceWorker.ready);await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 await ctx.setOffline(true);await page.goto(APP);await expect(page.locator('#gate')).toBeHidden();await walk(page,'No signal','fire');await save(page);
 await expect(page.locator('.callout')).toContainText('1 walk not on Google Drive');await expect(page.locator('.rec')).toContainText('No signal');await ctx.close();
});

test('each rep sees only their own walks',async({page})=>{
 await seed(page,REP);const g=await fakeGoogle(page);await page.goto(APP);await walk(page,'Rep one walk','fire');await save(page);await expect(toast(page)).toContainText('saved to Google Drive');
 await to(page,'settings');await page.click('[data-signout]');await expect(page.locator('#gate')).toBeVisible();g.email='two@example.com';await page.click('#gateSignin');await expect(page.locator('#gate')).toBeHidden();
 await expect.poll(()=>page.evaluate(()=>REP&&REP.email).catch(()=>'')).toBe('two@example.com');await to(page,'walks');await expect(page.locator('.rec')).toHaveCount(0);await expect(page.locator('#walkList')).toContainText('No saved walks yet');
 expect((await ls(page,RKEY)).walks).toHaveLength(1);
});

test('a failed sync tells the rep and works the next time, also when the folder was deleted',async({page})=>{
 await seed(page,REP);const g=await fakeGoogle(page);g.fail=(q,u)=>u.pathname.startsWith('/upload');await page.goto(APP);await walk(page,'X','fire');page.removeAllListeners('console');await save(page);
 await expect(toast(page)).toContainText('1 not saved');await expect(page.locator('.callout')).toContainText('1 walk not on Google Drive');
 g.fail=null;g.files.clear();await page.click('[data-sync]');await expect(toast(page)).toContainText('1 walk saved to Google Drive');
});

test('an edit made during a sync goes to Drive too',async({page})=>{
 await seed(page,REP);const g=await fakeGoogle(page);await page.goto(APP);await walk(page,'First','fire');
 await page.evaluate(()=>{const b=buildPdf;window.hold=new Promise(r=>window.release=r);buildPdf=async(...a)=>{await window.hold;return b(...a);};});
 await save(page);await expect.poll(()=>g.log.includes('walk.json')).toBe(true);
 await page.click('[data-walkopen]');await to(page,'s/previsit');await page.fill('#f_pv_company','Second');await to(page,'home');await save(page);expect((await ls(page,RKEY)).walks[0].dirty).toBe(true);
 await page.evaluate(()=>release());await expect.poll(async()=>(await ls(page,RKEY)).walks[0].dirty,{timeout:15000}).toBe(false);
 expect([...g.files.values()].find(f=>f.name==='walk.json').body).toContain('"company": "Second"');expect(g.log.filter(x=>x==='walk.json')).toHaveLength(2);
});

test('no accessibility errors, and nothing is wider than the screen',async({page},info)=>{
 const check=async n=>{await page.evaluate(()=>{document.activeElement.blur();document.querySelector('#toast').classList.remove('show');});await page.waitForTimeout(350);
  await page.screenshot({path:info.outputPath(n+'.png')});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),n).toBeLessThanOrEqual(0);
  const r=await new AxeBuilder({page}).analyze();expect(r.violations.map(v=>`${n}: ${v.id} ${v.nodes.slice(0,3).map(x=>x.html.slice(0,120)+' '+(x.any[0]?.message||'')).join(' | ')}`)).toEqual([]);};
 await page.goto(APP);await expect(page.locator('#gateSkip')).toBeHidden();await check('01-sign-in');await noId(page);await page.reload();await page.click('#gateSkip');await check('02-new');await walk(page,'Sample Mechanical, Inc.','cctv','access');
 await to(page,'s/previsit');await check('03-customer');await page.fill('#f_pv_address','100 Test Road');await to(page,'home');await to(page,'s/site');await page.locator('[data-photo]').last().setInputFiles(await jpg(page,'#5a8'));await expect(page.locator('.thumb')).toHaveCount(1);await to(page,'home');
 await to(page,'s/cctv');await page.locator('#itemList .btn').click();await check('04-camera-blank');await loc(page).fill('Loading dock');await photo(page,'#789');await page.click('[data-next]');await loc(page).fill('Front entrance');await photo(page,'#a86');await page.click('[data-next]');await loc(page).fill('Office');await page.click('.nums [data-goitem="2"]');await check('05-camera');
 await acc(page,'More questions');await check('06-camera-more');await back(page);await plan(page);await page.locator('.plan-stage').click({position:{x:100,y:80}});await expect(page.locator('.pin')).toBeVisible();await check('07-cctv');
 await page.evaluate(()=>document.querySelectorAll('.acc-head[aria-expanded=false]').forEach(h=>h.click()));await check('08-cctv-open');await to(page,'home');await check('09-home');
 await to(page,'finish');await page.click('[data-med="M"][data-v="c"]');await page.click('[data-med="E"][data-v="a"]');await check('10-finish');await to(page,'preview');await expect(page.locator('#sheet')).toContainText('Office');await check('11-preview');
 await back(page);await save(page);await check('12-saved');await to(page,'settings');await check('13-settings');await page.click('#outdoorBtn');await check('14-outdoor');
});
