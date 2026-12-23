import {chromium,expect} from '@playwright/test';
import fs from 'node:fs/promises';
import {blank,rectangle,validatePlan,makeItem} from '../src/plan/model.ts';
import {catalogue} from '../src/plan/items/catalogue.ts';
import {objectTouchesWall,objectsOverlap} from '../src/plan/geometry/placement.ts';
const out='.impeccable/review/bathroom-kitchen';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Users/mihne/.agent-browser/browsers/chrome-157.0.8103.78/chrome.exe'});
const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true}),page=await context.newPage(),results=[],errors=[];
page.on('pageerror',e=>errors.push(e.message));
const check=async(name,fn)=>{await fn();results.push({name,status:'pass'});};
const fixture=()=>{const p=blank('Home');p.name='Kitchen and bathroom journey';rectangle(p,{x:0,y:0},{x:5000,y:5000},'Kitchen');return p;};
const load=async(p)=>{await page.getByRole('button',{name:'Import',exact:true}).click();await page.locator('#file-input').setInputFiles({name:'journey.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});await expect(page.locator('#canvas-title')).toHaveText(p.name);};
const pos=async(x,y)=>page.locator('#canvas').evaluate((el,p)=>{const q=new DOMPoint(p.x,p.y).matrixTransform(el.getScreenCTM());return{x:q.x,y:q.y};},{x,y});
const click=async(x,y)=>{const q=await pos(x,y);await page.mouse.click(q.x,q.y);};
const snapshot=async()=>{await page.getByRole('button',{name:'Export plan',exact:true}).click();const d=page.waitForEvent('download');await page.getByRole('button',{name:/Editable project/}).click();const p=validatePlan(JSON.parse(await fs.readFile(await(await d).path(),'utf8')));await page.getByRole('button',{name:'Close dialog'}).click();return p;};
const clear=p=>{for(let k=0;k<p.items.length;k++){const i=p.items[k];for(const w of p.walls)expect(objectTouchesWall(i,w)).toBe(false);for(const o of p.items.slice(k+1))expect(objectsOverlap(i,o)).toBe(false);}};
try{
 await page.goto(new URL("#shop", process.env.BASE_URL||'http://127.0.0.1:5175').href);await expect(page.locator('#save-status')).toHaveText('Saved on this device');
 await check('all four proposed room layouts preview, insert as one action and undo without changing the original room',async()=>{
  for(const [kind,count]of[['straight',5],['l-shaped',5],['galley',6],['compact-bath',3]]){
   const p=fixture();await load(p);await page.locator('#element-picker').selectOption(p.rooms[0].id);await page.getByRole('button',{name:'Add kitchen or bathroom layout'}).click();
   await expect(page.locator('#apply-layout')).toBeDisabled();await page.locator(`[data-layout="${kind}"]`).click();await expect(page.locator('#layout-preview svg')).toBeVisible();await expect(page.locator('#apply-layout')).toBeEnabled();await expect(page.locator('#drawing [data-kind=item]')).toHaveCount(0);
   if(kind==='galley')await page.screenshot({path:`${out}/layout-preview.png`,fullPage:true});
   await page.locator('#apply-layout').click();let n=await snapshot();expect(n.items).toHaveLength(count);clear(n);
   await page.getByRole('button',{name:'Undo (Ctrl+Z)'}).click();n=await snapshot();expect(n.items).toHaveLength(0);
   await page.getByRole('button',{name:'Redo (Ctrl+Shift+Z)'}).click();n=await snapshot();expect(n.items).toHaveLength(count);clear(n);
  }
 });
 await check('undersized room shows a clear preview error without altering the plan',async()=>{
  const p=blank('Home');p.name='Small room';rectangle(p,{x:0,y:0},{x:1000,y:1000},'Small');await load(p);await page.locator('#element-picker').selectOption(p.rooms[0].id);await page.getByRole('button',{name:'Add kitchen or bathroom layout'}).click();await page.locator('[data-layout=galley]').click();await expect(page.locator('#layout-preview')).toContainText('does not fit');await expect(page.locator('#apply-layout')).toBeDisabled();await page.getByRole('button',{name:'Close dialog'}).click();expect((await snapshot()).items).toHaveLength(0);
 });
 await check('catalogue fixture can become an integrated sink unit and retains it across rotation and duplication',async()=>{
  const p=fixture();await load(p);await page.getByRole('button',{name:'Object catalogue (C)',exact:true}).click();await page.locator('#search').fill('Sink cabinet');await page.locator('#catalogue-list [data-type=sink-cabinet]').click();await page.getByRole('button',{name:'Place in plan'}).click();await click(2000,2000);
  await page.locator('[data-field=fixture]').selectOption('sink');await page.locator('[data-field=rotation]').fill('90');await page.locator('[data-field=rotation]').press('Tab');let n=await snapshot();expect(n.items[0].appearance.fixture).toBe('sink');expect(n.items[0].rotation).toBe(90);
  await page.getByRole('button',{name:'Duplicate',exact:true}).click();n=await snapshot();expect(n.items).toHaveLength(2);expect(n.items.every(i=>i.appearance.fixture==='sink')).toBe(true);clear(n);
 });
 await check('apartment template provides distinct toilet and bathtub fixtures',async()=>{
  await page.getByRole('button',{name:'New plan',exact:true}).click();await page.locator('[data-apartment="2"]').click();await expect(page.locator('#canvas-title')).toHaveText('2-room apartment');const n=await snapshot();expect(n.items.some(i=>i.typeId==='toilet')).toBe(true);expect(n.items.some(i=>i.typeId==='bathtub')).toBe(true);clear(n);await page.screenshot({path:`${out}/apartment.png`,fullPage:true});
 });
 await check('user-entered references, prices and separate finish colours survive exports',async()=>{
  const p=fixture(),type=catalogue.find(t=>t.id==='sink-cabinet');p.items=[makeItem(type,type.variants[0],{x:2500,y:2500})];await load(p);await page.locator('#element-picker').selectOption(p.items[0].id);
  await page.locator('[data-field=quoteSku]').fill('LOCAL-SINK-01');await page.locator('[data-field=quoteSku]').press('Tab');await page.locator('[data-field=quotePrice]').fill('275.5');await page.locator('[data-field=quotePrice]').press('Tab');await page.locator('[data-field=quoteCurrency]').fill('RON');await page.locator('[data-field=quoteCurrency]').press('Tab');
  await page.locator('[data-field=fixture]').selectOption('sink');await page.locator('[data-object-section=appearance]').click();await page.locator('[data-field=topColor]').fill('#b5a184');await page.locator('[data-field=topColor]').press('Tab');await page.locator('[data-field=frontColor]').fill('#d5d6c3');await page.locator('[data-field=frontColor]').press('Tab');await page.locator('[data-field=hardwareColor]').fill('#765f42');await page.locator('[data-field=hardwareColor]').press('Tab');
  const n=await snapshot(),i=n.items[0];expect(i.quote).toEqual({sku:'LOCAL-SINK-01',price:275.5,currency:'RON'});expect(i.appearance).toMatchObject({fixture:'sink',topColor:'#b5a184',frontColor:'#d5d6c3',hardwareColor:'#765f42'});
  await page.getByRole('tab',{name:/Items/}).click();await expect(page.locator('#inspector')).toContainText('LOCAL-SINK-01');await expect(page.locator('#inspector')).toContainText('275');
  await page.getByRole('button',{name:'Export plan',exact:true}).click();const download=page.waitForEvent('download');await page.getByRole('button',{name:'Item list · CSV',exact:true}).click();const csv=await fs.readFile(await(await download).path(),'utf8');expect(csv).toContain('LOCAL-SINK-01');expect(csv).toContain('275.5');expect(csv).toContain('integrated sink');await page.getByRole('button',{name:'Close dialog'}).click();
 });
 await check('wall-attached utility point supports exact offset, notes, locking, visibility and reload',async()=>{
  const p=fixture();await load(p);await page.locator('#element-picker').selectOption(p.rooms[0].id);await page.getByRole('button',{name:'Add utility point',exact:true}).click();await page.locator('[data-service-kind=water]').click();await click(1000,0);
  await expect(page.locator('#inspector h2')).toHaveText('Utility point');await expect(page.locator('[data-field=serviceOffset]')).toHaveValue('1000');
  await page.locator('[data-field=serviceOffset]').fill('1200');await page.locator('[data-field=serviceOffset]').press('Tab');await page.locator('[data-field=serviceNote]').fill('Cold water');await page.locator('[data-field=serviceNote]').press('Tab');await page.locator('#service-locked').check();
  let n=await snapshot();expect(n.services).toHaveLength(1);expect(n.services[0]).toMatchObject({kind:'water',note:'Cold water',locked:true,visible:true});expect(n.services[0].t).toBeCloseTo(.24);await expect(page.locator('[data-field=serviceOffset]')).toBeDisabled();
  await page.locator('#service-visible').uncheck();n=await snapshot();expect(n.services[0].visible).toBe(false);await expect(page.locator('#drawing [data-kind=service]')).toHaveCount(0);
  await page.locator('#service-visible').check();await expect(page.locator('#drawing [data-kind=service]')).toHaveCount(1);await expect(page.locator('#save-status')).toHaveText('Saved on this device');await page.reload();await expect(page.locator('#canvas-title')).toHaveText(p.name);n=await snapshot();expect(n.services[0]).toMatchObject({kind:'water',note:'Cold water',locked:true,visible:true});
  await page.getByRole('button',{name:'Export plan',exact:true}).click();const popup=context.waitForEvent('page');await page.getByRole('button',{name:'Plan & item list · print / PDF',exact:true}).click();const print=await popup;await print.waitForLoadState();await expect(print.locator('svg [data-kind=service]')).toHaveCount(1);await print.close();await page.getByRole('button',{name:'Close dialog'}).click();
 });
 await check('adjustable fixture clearance reports conflicts and clears when moved',async()=>{
  const p=fixture(),type=catalogue.find(t=>t.id==='kitchen-base'),v=type.variants[0];p.items=[makeItem(type,v,{x:1600,y:1400}),makeItem(type,v,{x:1600,y:2400})];await load(p);await page.locator('#element-picker').selectOption(p.items[0].id);await page.locator('#clearance-enabled').check();await page.locator('[data-field=clearanceDepth]').fill('800');await page.locator('[data-field=clearanceDepth]').press('Tab');
  let n=await snapshot();expect(n.items[0].clearance).toEqual({enabled:true,depth:800});await expect(page.locator(`#drawing [data-clearance="${p.items[0].id}"]`)).toHaveCount(1);await page.getByRole('tab',{name:'Issues',exact:true}).click();await expect(page.locator('#inspector')).toContainText(/clearance/i);
  await page.getByRole('tab',{name:'Properties',exact:true}).click();await page.locator('#element-picker').selectOption(p.items[1].id);await page.locator('[data-field=x]').fill('3000');await page.locator('[data-field=x]').press('Tab');await page.getByRole('tab',{name:'Issues',exact:true}).click();await expect(page.locator('#inspector')).not.toContainText(/clearance overlaps/i);
 });
 expect(errors).toEqual([]);
}catch(e){console.error(e);results.push({status:'fail',error:e.message});await page.screenshot({path:`${out}/failure.png`,fullPage:true});process.exitCode=1;}
finally{await fs.writeFile('.factory/evidence/bathroom-kitchen-journey-results.json',JSON.stringify({at:new Date().toISOString(),results,errors},null,2));console.log(JSON.stringify(results,null,2));await browser.close();}
