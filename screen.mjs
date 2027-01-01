import {serve} from './serve.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const server=serve('dist',4406),b=await chromium.launch(),errors=[];
async function open(width,height,deviceScaleFactor=1,pal=false){
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor});
 p.setDefaultTimeout(25000);
 p.on('pageerror',e=>errors.push(e.message));
 if(pal)await p.addInitScript(()=>{localStorage['tp.pal']='1'});
 await p.goto('http://127.0.0.1:4406/dpaint/');
 await p.waitForFunction(()=>document.querySelector('.status')?.dataset.build);
 await settle(p);
 return p;
}
const settle=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
const box=p=>p.locator('.left .maincanvas').boundingBox();
const size=p=>p.evaluate(()=>[ImageFile.getCurrentFile().width,ImageFile.getCurrentFile().height,ImageFile.getActiveContext().canvas.width,ImageFile.getActiveContext().canvas.height]);
async function menu(p,group,item){
 await p.locator('header strong').click();
 await p.locator('nav').getByText(group,{exact:true}).hover();
 await p.locator('nav .over').getByText(item,{exact:true}).click();
 await settle(p);
}
try{
 async function checkFrame(p,ratio=1.25){
  const r=await box(p),frame=await p.locator('body>.container').boundingBox();
  const bar=await p.locator('header.iv').boundingBox(),tools=await p.locator('aside.iv').boundingBox();
  const {width,height}=p.viewportSize();
  const near=(a,b)=>assert(Math.abs(a-b)<.09,JSON.stringify({a,b,r,frame,bar,tools}));
  near(r.width,r.height*ratio);
  near(frame.x*2+frame.width,width);near(frame.y*2+frame.height,height);
  near(r.x,frame.x);near(r.y,frame.y+bar.height);
  near(r.x+r.width,tools.x);near(r.y+r.height,frame.y+frame.height);
  near(tools.x+tools.width,frame.x+frame.width);
  near(Math.min(width-frame.width,height-frame.height),0);
  assert.equal(await p.locator('body').evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(36, 36, 36)');
 }
 for(const [width,height] of [[1366,768],[1920,1080],[1280,720],[390,740]]){
  const [w,h]=[320,256];
  const p=await open(width,height);
  assert.deepEqual(await size(p),[w,h,w,h]);
  await checkFrame(p);
  const r=await box(p);
  await p.locator('aside [aria-label="Color 2"]').click();
  for(const x of [0,w-1])for(const y of [0,h-1]){
   await p.mouse.click(r.x+(x+.5)*r.width/w,r.y+(y+.5)*r.height/h);
   assert.equal(await p.evaluate(([x,y])=>ImageFile.getActiveContext().getImageData(x,y,1,1).data[0],[x,y]),255,JSON.stringify({width,height,r,x,y}));
  }
  await p.keyboard.press('k');await p.keyboard.press('0');await settle(p);
  assert(Math.abs((await box(p)).width-Math.min(width,height*1.25))<.05);
  await p.keyboard.press('k');await p.keyboard.press('0');await settle(p);await checkFrame(p);
  await p.setViewportSize({width:960,height:600});await settle(p);
  assert.deepEqual(await size(p),[w,h,w,h]);await p.close();
 }
 for(const d of [1,1.25,1.5]){
  const p=await open(1920,1080,d,true),r=await box(p),v=await p.locator('.left .viewport').boundingBox();
  await checkFrame(p);
  assert.equal(await p.locator('[aria-label="PAL screen"]').count(),0);
  if(d===1){
   assert.equal(r.height,1036);
   await p.waitForTimeout(1300);
   await p.reload();await p.waitForSelector('.colors button');await p.waitForTimeout(500);
   await checkFrame(p);
   await p.setViewportSize({width:1280,height:720});await settle(p);await checkFrame(p);
  }
  assert(Math.abs(v.height-r.height)<.03&&Math.abs(v.width-r.width)<.03,JSON.stringify({v,r}));
  await p.close();
 }
 const p=await open(1366,768);
 await menu(p,'Extras','New');
 await p.locator('dialog[open] select').selectOption('Custom');
 await p.getByLabel('Width',{exact:true}).fill('300');await p.getByLabel('Height',{exact:true}).fill('300');
 await p.locator('dialog[open]').getByText('OK').click();await settle(p);
 const original=await box(p);await checkFrame(p,1);
 const state=()=>p.evaluate(()=>[ImageFile.getActiveLayerIndex(),Palette.getDrawColor(),ImageFile.getCanvas().toDataURL()]);
 const before=await state();
 await p.keyboard.press('t');await p.mouse.click(100,280);await p.waitForTimeout(100);assert.deepEqual(await state(),before);
 await p.keyboard.press(',');await p.mouse.click(100,280);assert.deepEqual(await state(),before);
 await p.keyboard.press('d');await p.locator('aside [aria-label="Magnify"]').click();await p.mouse.click(100,280);
 assert(!await p.locator('.right .maincanvas').isVisible());await p.keyboard.press('Escape');
 await menu(p,'Extras','Actual Pixels');assert.equal((await box(p)).width,300);
 await menu(p,'Extras','Fit');assert.deepEqual(await box(p),original);
 await p.mouse.move(660,300);await p.keyboard.press('m');await settle(p);
 assert.equal((await box(p)).width,original.width);assert(await p.locator('.ivDetail').isVisible());
 const div=await p.locator('.splitter').boundingBox();await p.mouse.move(div.x+3,300);await p.mouse.down();await p.mouse.move(div.x+90,300,{steps:5});await p.mouse.up();
 assert((await p.locator('.splitter').boundingBox()).x>div.x+60);
 await p.keyboard.press('m');await settle(p);assert.deepEqual(await box(p),original);
 assert.deepEqual(await state(),before);assert.deepEqual(errors,[]);
 console.log('Screen corners, legacy PAL flag ignored on startup/reload/resize, DPR, Custom, margins, Fit, Actual Pixels and splitter passed');
}finally{await b.close();server.closeAllConnections();server.close()}
