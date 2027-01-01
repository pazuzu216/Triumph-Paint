import {serve} from './serve.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const server=serve('dist',4473),b=await chromium.launch();
try{
 const p=await b.newPage({hasTouch:true,viewport:{width:1366,height:768}});
 p.setDefaultTimeout(15000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e)});
 await p.goto('http://127.0.0.1:4473/dpaint/');
 await p.waitForFunction(()=>document.querySelector('.status')?.dataset.build);
 await p.locator('header strong').click();
 await p.locator('nav .group>button[title="Extras"]').hover();await p.locator('nav').getByText('New',{exact:true}).click();
 await p.locator('dialog[open] select').selectOption('Amiga PAL');
 await p.locator('dialog[open]').getByText('OK',{exact:true}).click();
 await p.waitForFunction(()=>document.querySelector('.left .maincanvas').width===320);
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 let canvas=p.locator('.left .maincanvas'),r=await canvas.boundingBox();
 const at=(x,y)=>[r.x+r.width*(x+.5)/320,r.y+r.height*(y+.5)/256];
 const click=(label,button='left')=>p.locator('aside [aria-label="'+label+'"]').click({button});
 const key=k=>p.keyboard.press(k);
 const dot=(x,y)=>p.mouse.click(...at(x,y));
 const drag=async(x,y,a,b)=>{await p.mouse.move(...at(x,y));await p.mouse.down();await p.mouse.move(...at(a,b),{steps:4});await p.mouse.up()};
 const pixel=(x,y)=>p.evaluate(([x,y])=>[...ImageFile.getCanvas().getContext('2d').getImageData(x,y,1,1).data],[x,y]);
 const red=[255,0,0,255],empty=[0,0,0,0];

 const menu=async(group,...actions)=>{
  await p.locator('header strong').click();
  await p.locator('nav').locator('.group>button[title="'+group+'"]').hover();
  const list=p.locator('nav .over .list');
  for(const name of actions.slice(0,-1))await list.getByText(name,{exact:true}).hover();
  await list.getByText(actions.at(-1),{exact:true}).filter({visible:true}).click();
 };
 const ok=()=>p.locator('dialog[open]').getByText(/^(OK|Draw)$/).filter({visible:true}).first().click();
 const settle=()=>p.waitForTimeout(180);


 const dialog=p.locator('dialog[open]');
 const field=(name,n)=>dialog.getByLabel(name,{exact:true}).fill(String(n));
 const command=name=>dialog.getByText(name,{exact:true}).click();


 const fresh=async()=>{await menu('Extras','New');await ok();await settle();await click('Brush 1');await click('Color 2');await key('s')};
 const save=async()=>{await menu('Picture','Save');await command('Amiga IFF')};
 const reload=async (file,name="check.iff")=>{
  p.once('dialog',d=>d.accept());
  const choose=p.waitForEvent('filechooser');await menu('Picture','Load');
  await (await choose).setFiles({name,mimeType:'application/octet-stream',buffer:await (await import('node:fs/promises')).readFile(await file.path())});
  await p.waitForFunction(name=>name.endsWith('.json')?ImageFile.getCurrentFile().width===640:ImageFile.getCurrentFile().name===name,name);
  await settle();
 };
 const purple=[223,0,139,255];
 await fresh();await dot(30,30);await click('Color 12');await key('Alt+t');await dot(30,30);await key('Alt+t');
 assert.deepEqual(await pixel(30,30),purple);
 assert.equal(await p.evaluate(()=>ImageFile.classicIndices()[30][30]),15);
 let download=p.waitForEvent('download');await save();await reload(await download);
 assert.deepEqual(await pixel(30,30),purple);
 await fresh();
 await p.evaluate(()=>{const ctx=ImageFile.getActiveContext();ctx.fillStyle='rgb(128,0,128)';ctx.fillRect(30,30,1,1);ImageFile.getActiveLayer().update()});
 await dot(35,30);
 await save();assert.equal(await dialog.locator('canvas').count(),2);await command('Cancel');
 assert.deepEqual(await pixel(30,30),[128,0,128,255]);
 await save();download=p.waitForEvent('download');await command('Save');
 assert.deepEqual(await pixel(30,30),[128,0,128,255]);await reload(await download);assert.deepEqual(await pixel(30,30),purple);
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:['INDEX']}));console.log('IFF indexed painting, conversion preview and reload passed');
 await fresh();await dot(20,20);await key('Control+s');await dot(20,20);await key('Control+s');
 await menu('Picture','Page Size');await field('Width',640);await field('Height',512);await ok();await settle();
 await key('Control+z');await settle();assert.equal(await p.evaluate(()=>ImageFile.getCurrentFile().width),320);
 await key('Control+Shift+z');await settle();assert.equal(await p.evaluate(()=>ImageFile.getCurrentFile().width),640);
 await click('Color 12');await key('s');
 for(const [x,y] of [[0,0],[639,0],[0,511],[639,511],[20,20]]){
  const box=await canvas.boundingBox();
  await p.mouse.click(box.x+(x+.5)*box.width/640,box.y+(y+.5)*box.height/512);
  assert.deepEqual(await pixel(x,y),x===20?red:[0,0,255,255],x+','+y);
 }
 download=p.waitForEvent('download');await menu('Picture','Save');await command('Project');
 const project=await download;await fresh();await reload(project,'check.json');
 assert.deepEqual(await pixel(639,511),[0,0,255,255]);
 assert.equal(await p.evaluate(()=>ImageFile.getCurrentFile().classic.stencil.width),640);
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:['RESIZE']}));console.log('Page corners, undo, redo, project reload and protection passed');
 await fresh();await key('Alt+=');await settle();
 await key('Control+s');await dot(30,30);await key('Control+s');
 const indicator=async()=>/Color S/.test(await p.locator('header').innerText());
 assert.ok(await indicator());await key('1');await settle();assert.ok(!await indicator());await key('2');await settle();assert.ok(await indicator());
 await fresh();await key('p');await command('Copy');await dialog.locator('.pad').click();
 const pad=()=>dialog.locator('.pad').evaluate(c=>[...c.getContext('2d').getImageData(2,2,1,1).data]);
 assert.deepEqual(await pad(),red);await key('p');await key('p');assert.deepEqual(await pad(),red);await command('OK');await key('p');assert.deepEqual(await pad(),[255,255,255,255]);await command('Cancel');
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:['MIX-P_skjuler_blanding', 'MIX-OK_tømmer_blanding']}));console.log('Frame stencil and mixer passed');
 await menu('Extras','Display','PAL aspect');await menu('Prefs','Be Square');
 await settle();r=await canvas.boundingBox();await click('Brush 7');await menu('Extras','Transform','Set size');await field('Size',31);await ok();await key('s');await dot(60,60);
 assert.equal(await p.evaluate(()=>ImageFile.getCanvas().getContext('2d').getImageData(45,44,31,33).data.filter((n,i)=>i%4===0&&n===255).length),31*33);
 await key('b');await drag(50,50,59,59);await settle();
 const brush=()=>p.evaluate(()=>ImageFile.getCurrentFile().classic.brush.frames[0]);
 const small=await brush();await key('Alt+n');await key('b');await drag(50,50,64,64);await settle();
 const large=await brush();assert.notEqual(small,large);
 for(const target of [small,large]){await key('Alt+b');await settle();assert.equal(await brush(),target)}
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:['PREF-Be_Square', 'KEY-Alt+B_reserve']}));console.log('PAL square and brush swap passed');
 await fresh();await key('Shift+m');await field('Frames',31);await field('X angle',45);await field('Ease-In frames',7);await command('Create Animation');
 for(const cancel of [true,false]){
  await command('Draw path');if(cancel)await key('Escape');else await drag(10,12,40,42);
  for(const [label,n] of [['Frames',31],['X angle',45],['Ease-In frames',7]])assert.equal(await dialog.getByLabel(label,{exact:true}).inputValue(),String(n));
  assert.equal(await dialog.locator('button[title="Create Animation"]').getAttribute('aria-pressed'),'true');
 }
 await command('Preview');
 await dialog.getByLabel('Frames',{exact:true}).waitFor();
 assert.equal(await dialog.getByLabel('Frames',{exact:true}).inputValue(),'31');
 assert.equal(await dialog.getByLabel('X angle',{exact:true}).inputValue(),'45');
 await command('Exit');if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:['PATH']}));if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:["MOVE-Preview"]}));console.log('Move path and cancellation passed');
 await menu('Anim','Frames','Set Number of Frames');await field('Frames',10);await ok();await settle();
 const slider=p.getByLabel('Frame slider'),box=await slider.boundingBox();
 const pos=t=>[box.x+t*box.width,box.y+box.height/2];
 await p.mouse.click(...pos(.88));await settle();assert.equal(await slider.inputValue(),'2');
 await p.mouse.move(...pos(.13));await p.mouse.down();await p.mouse.move(...pos(.99),{steps:4});await p.mouse.up();await settle();assert.equal(await slider.inputValue(),'10');
 r=await canvas.boundingBox();await click('Brush 1');await click('Color 2');await key('s');
 const frames=()=>p.evaluate(()=>Array.from({length:10},(_,i)=>ImageFile.getCanvas(i).toDataURL()));
 const before=await frames();
 await p.evaluate(()=>{window.historyEvents=0;EventBus.on(EVENT.historyChanged,()=>window.historyEvents++)});
 const buttons=await p.locator('footer.iv .transportIcon').evaluateAll(items=>items.map(el=>el.getAttribute('aria-label')));
 assert.deepEqual(buttons.slice(0,4),['Loop backward','Once backward','Prev','Next']);
 for(const k of ['4','5','6','Shift+4','Shift+5','Shift+6']){
  const start=k.includes('Shift')?9:0;
  await p.evaluate(index=>ImageFile.activateFrame(index),start);await key(k);
  await p.waitForFunction(index=>ImageFile.getActiveFrameIndex()!==index,start);
  if(k==='Shift+4')await p.touchscreen.tap(...at(90,90));
  else if(k==='Shift+5')await p.mouse.click(...at(90,90),{button:'right'});
  else if(k==='Shift+6')await drag(90,90,115,90);
  else await dot(90,90);
  const stopped=await slider.inputValue();await settle();assert.equal(await slider.inputValue(),stopped);
  assert.ok(JSON.stringify(await frames())===JSON.stringify(before),'Stop '+k);
 }
 assert.equal(await p.evaluate(()=>window.historyEvents),0);
 await dot(90,90);assert.deepEqual(await pixel(90,90),red);
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:['STOP']}));if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:["CTRL-Play"]}));console.log('Slider and playback stops passed');
 await fresh();await key('Alt+=');await settle();
 for(const mode of ['Compressed','Expanded']){
  await menu('Anim','Method',mode);
  await menu('Picture','Page Size');await field('Width',mode==='Compressed'?340:360);await field('Height',276);
  await dialog.getByLabel('Anchor').selectOption(mode==='Compressed'?'center':'bottomright');await ok();await settle();
  for(const keyName of ['1','2']){
   await key(keyName);await settle();const box=await canvas.boundingBox();
   await p.mouse.click(box.x+1,box.y+1);
   assert.deepEqual(await pixel(0,0),red);
  }
 }
 await p.evaluate(()=>{
  for(let i=0;i<2;i++){
   ImageFile.activateFrame(i);
   const ctx=ImageFile.getActiveContext();ctx.fillStyle='rgb(128,0,128)';ctx.fillRect(30,30,1,1);
   ImageFile.getActiveLayer().update();EventBus.trigger(EVENT.layerContentChanged,{commit:true});
  }
 });
 await menu('Picture','Save');await command('Numbered IFF');
 await dialog.getByLabel('Frames').selectOption('All');await ok();await ok();
 const affected=dialog.getByLabel('Affected frame');assert.equal(await affected.getAttribute('max'),'2');
 await affected.press('End');assert.match(await dialog.innerText(),/Frame 2/);
 download=p.waitForEvent('download');await command('Save');
 const {unzipSync}=await import('fflate');
 const files=unzipSync(await (await import('node:fs/promises')).readFile(await (await download).path()));
 assert.equal(Object.keys(files).filter(name=>name.endsWith('.iff')).length,2);
 assert.deepEqual(await pixel(30,30),[128,0,128,255]);
 assert.deepEqual(errors,[]);console.log('Centered resize, compressed frames and numbered IFF preview passed');
}finally{await b.close();server.close()}
