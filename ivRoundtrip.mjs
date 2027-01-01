import {serve} from './serve.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const server=serve('dist',4463),b=await chromium.launch();
try{
 const p=await b.newPage({viewport:{width:1366,height:768}});
 p.setDefaultTimeout(20000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e)});
 await p.goto('http://127.0.0.1:4463/dpaint/');
 await p.waitForFunction(()=>document.querySelector('.status')?.dataset.build);
 await p.locator('header strong').click();
 await p.locator('nav .group>button[title="Extras"]').hover();await p.locator('nav').getByText('New',{exact:true}).click();
 await p.locator('dialog[open] select').selectOption('Amiga PAL');
 await p.locator('dialog[open]').getByText('OK',{exact:true}).click();
 await p.waitForFunction(()=>document.querySelector('.left .maincanvas').width===320);
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 const canvas=p.locator('.left .maincanvas'),r=await canvas.boundingBox();
 const at=(x,y)=>[r.x+r.width*(x+.5)/320,r.y+r.height*(y+.5)/256];
 const click=(label,button='left')=>p.locator('aside [aria-label="'+label+'"]').click({button});
 const key=k=>p.keyboard.press(k);
 const dot=(x,y)=>p.mouse.click(...at(x,y));
 const drag=async(x,y,a,b)=>{await p.mouse.move(...at(x,y));await p.mouse.down();await p.mouse.move(...at(a,b),{steps:4});await p.mouse.up()};
 const pixel=(x,y)=>p.evaluate(([x,y])=>[...ImageFile.getCanvas().getContext('2d').getImageData(x,y,1,1).data],[x,y]);
 const red=[255,0,0,255],empty=[0,0,0,0];
 await click('Color 2');await key('Shift+R');await drag(30,30,50,50);
 const menu=async(group,...actions)=>{
  await p.locator('header strong').click();
  await p.locator('nav').locator('.group>button[title="'+group+'"]').hover();
  const list=p.locator('nav .over .list');
  for(const name of actions.slice(0,-1))await list.getByText(name,{exact:true}).hover();
  await list.getByText(actions.at(-1),{exact:true}).filter({visible:true}).click();
 };
 const ok=()=>p.locator('dialog[open]').getByText('OK',{exact:true}).click();
 const settle=()=>p.waitForTimeout(180);


 const dialog=p.locator('dialog[open]');
 const field=(name,n)=>dialog.getByLabel(name,{exact:true}).fill(String(n));
 const command=name=>dialog.getByText(name,{exact:true}).click();

 const pick=(name,label)=>dialog.getByLabel(name,{exact:true}).selectOption({label});
 const {readFile}=await import("node:fs/promises");
 const cell=i=>dialog.locator('[aria-label="Index '+i+'"]');
 await key('b');await drag(30,30,49,37);await key('=');
 assert.deepEqual(await p.evaluate(()=>[ImageFile.getCurrentFile().classic.brush.transform.width,ImageFile.getCurrentFile().classic.brush.transform.height]),[21,8]);
 await key('Shift+m');assert.ok(await dialog.getByLabel('Record').isDisabled());await field('Frames',3);await command('Draw');await settle();
 assert.equal(await p.evaluate(()=>ImageFile.getFrameCount()),1);
 await click('Brush 1');await key('s');await dot(35,35);
 await key('j');await settle();await key('k');await key('j');await settle();await key('j');await settle();
 assert.deepEqual(await pixel(35,35),[0,0,0,255]);
 await menu('Effect','Background','Fix');await click('Color 2');await dot(55,55);
 await menu('Effect','Background','Lock FG');
 assert.ok(await p.evaluate(()=>ImageFile.getCurrentFile().classic.stencil.foreground));
 await menu('Effect','Stencil','Free stencil');await menu('Effect','Background','Free background');
 console.log('Brush aspect, single Move, spare replacement and Lock FG passed');
 for(const mode of ['HAM6','EHB']){
  await menu('Extras','New');await ok();await settle();
  await menu('Picture','Screen Format');await pick('Colors',mode);await ok();await settle();
 if(await p.getByText('Convert both',{exact:true}).isVisible()){await p.getByText('Convert both',{exact:true}).click();await settle()}
  await menu('Color','Palette','Default Palette');
  await click('Brush 1');await key('s');Object.assign(r,await canvas.boundingBox());
  if(mode==='HAM6'){
   await click('Color 2');await key('p');await cell(17).click();
   const slider=dialog.locator('input[type=range]').first();
   await slider.evaluate(e=>{e.value=e.max==15?8:136;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))});
   await ok();
  }else await click('Color 34');
  await dot(82,82);const expected=await pixel(82,82);
  if(mode==='HAM6')assert.deepEqual(expected,[136,0,0,255]);
  else assert.deepEqual(expected,[127,0,0,255]);
  await key('Alt+=');await settle();await click('Color 2');Object.assign(r,await canvas.boundingBox());await dot(90,82);assert.deepEqual(await pixel(90,82),red);
  assert.equal(await p.locator('.transport button').count(),15);
  const pending=p.waitForEvent('download');await menu('Anim','Save');await pick('Frames','All');await ok();await ok();
  const buf=await readFile(await(await pending).path());
  assert.equal(buf[buf.indexOf('BMHD')+16],6);
  assert.equal(buf.readUInt32BE(buf.indexOf('CAMG')+8)&0x880,mode==='HAM6'?2048:128);
  assert.equal(buf.readUInt32BE(buf.indexOf('CMAP')+4),mode==='HAM6'?48:96);
  await p.evaluate(a=>ImageFile.handleBinary(Uint8Array.from(a).buffer,'test.anim','file'),[...buf]);
  await p.getByText('Open',{exact:true}).filter({visible:true}).first().click();await settle();
  assert.equal(await p.evaluate(()=>ImageFile.getFrameCount()),2);
  assert.deepEqual(await pixel(82,82),expected);
  await key('2');await settle();assert.deepEqual(await pixel(82,82),expected);assert.deepEqual(await pixel(90,82),red);
  await key('1');await settle();Object.assign(r,await canvas.boundingBox());
  await menu('Anim','AnimBrush','Pick up');await ok();await drag(80,80,94,86);
  const brushDownload=p.waitForEvent('download');await menu('Anim','AnimBrush','Save Amiga');
  await dialog.getByLabel('File').fill('sample');await ok();
  const file=await brushDownload;assert.equal(file.suggestedFilename(),'sample.animbrush');
  const brushPath=await file.path(),bytes=await readFile(brushPath);
  assert.equal(bytes[bytes.indexOf('BMHD')+16],6);
  assert.equal(bytes.readUInt32BE(bytes.indexOf('CAMG')+8)&0x880,mode==='HAM6'?2048:128);
  await key('.');const picker=p.waitForEvent('filechooser');await menu('Anim','AnimBrush','Load Amiga');await (await picker).setFiles(brushPath);
  await p.waitForFunction(()=>Brush.get().studio?.frames.length===2);
  assert.deepEqual(await p.evaluate(async()=>{
   const im=new Image();im.src=Brush.get().studio.frames[0];await im.decode();
   const ctx=document.createElement('canvas').getContext('2d');ctx.drawImage(im,0,0);
   return [...ctx.getImageData(2,2,1,1).data];
  }),expected);
  await key('2');await settle();assert.deepEqual(await pixel(90,82),red);
  console.log(mode,'ANIM and AnimBrush passed');
 }
 await p.context().setOffline(true);
 await menu('Extras','Animation Player');await dialog.locator('canvas').waitFor();
 const upload=p.waitForEvent('filechooser');await command('Load');
 const png=await dialog.locator('canvas').screenshot();
 await (await upload).setFiles([{name:'show.txt',mimeType:'text/plain',buffer:Buffer.from('"a b.png" 1\n"a b.png"')},{name:'a b.png',mimeType:'image/png',buffer:png}]);
 await p.waitForFunction(()=>document.querySelector('[aria-label="Playlist"]')?.selectedIndex===1);
 await command('Quit');await settle();assert.deepEqual(await pixel(90,82),red);
 console.log('Offline playlist and editor restore passed');
 await menu('Extras','New');await ok();await settle();
await menu('Picture','Screen Format');await dialog.getByLabel('Colors',{exact:true}).selectOption('HAM6');await ok();await settle();
 if(await p.getByText('Convert both',{exact:true}).isVisible()){await p.getByText('Convert both',{exact:true}).click();await settle()}
await p.evaluate(()=>{
 const c=ImageFile.getActiveContext();
 for(let y=0;y<64;y++){
  const g=(y%16)*17,b=Math.floor(y/16)*17;
  for(let x=0;x<18;x++){c.fillStyle='rgb('+Math.max(x-2,0)*17+','+g+','+(x<1?0:b)+')';c.fillRect(x,y,1,1)}
 }
 ImageFile.getActiveLayer().update();
});
const bytes=await p.evaluate(async()=>[...new Uint8Array(await Generate.anim({iffMode:'ham6'}).file.arrayBuffer())]);
await p.evaluate(a=>ImageFile.handleBinary(Uint8Array.from(a).buffer,'test.anim','file'),bytes);await p.waitForFunction(()=>ImageFile.getCurrentFile().name==='test.anim');await settle();
assert.deepEqual(await p.evaluate(()=>{let diff=0;const ctx=ImageFile.getCanvas().getContext('2d');for(let y=0;y<64;y++)for(let x=2;x<18;x++){const d=ctx.getImageData(x,y,1,1).data;if(d[0]!==17*(x-2)||d[1]!==17*(y%16)||d[2]!==17*Math.floor(y/16))diff++}return [ImageFile.getCurrentFile().name,ImageFile.getFrameCount(),diff]}),['test.anim',1,0]);
 console.log('Single frame HAM6, 1024 colors passed');assert.deepEqual(errors,[]);
}finally{await b.close();server.close()}
