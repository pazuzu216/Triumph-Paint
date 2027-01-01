import {serve} from './serve.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const server=serve('dist',4416),b=await chromium.launch();
try{
 const p=await b.newPage({viewport:{width:1366,height:768}});
 p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e)});
 await p.goto('http://127.0.0.1:4416/dpaint/');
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
  await list.getByText(actions.at(-1),{exact:true}).click();
 };
 const ok=()=>p.locator('dialog[open]').getByText('OK',{exact:true}).click();
 const settle=()=>p.waitForTimeout(180);

 await key('Shift+S');await p.locator('.ivPageRect').waitFor();await key('ArrowRight');await key('Enter');await settle();
 await key('k');await key('h');assert.equal(await p.locator('body.allHidden').count(),1);await key('k');await key('h');await settle();
 await key('Control+Shift+s');await p.getByText('Save Picture',{exact:true}).first().waitFor();await key('Escape');await settle();
 await key('Delete');assert.deepEqual(await pixel(31,31),red);
 await key('Delete');await key('d');await click('Color 0');await key('k');await key('6');
 await drag(31,31,38,31);assert.deepEqual(await pixel(36,31),red);
 await key('F2');await click('Color 2');await key('Control+s');
 await dot(60,60);await dot(65,65);await key('Control+s');
 await dot(60,60);await dot(65,65);await dot(70,70);
 assert.deepEqual(await pixel(60,60),empty);assert.deepEqual(await pixel(65,65),empty);
 assert.deepEqual(await pixel(70,70),red);
 await menu('Effect','Stencil','Free stencil');
 await menu('Effect','Background','Fix');await key('b');await drag(69,69,71,71);await key('k');await key('1');await dot(80,80);
 assert.deepEqual(await pixel(80,80),empty);
 await menu('Effect','Background','Free background');
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:["KEY-Ctrl+S_maler_stensil", "MASK-Mal_område"]}));console.log('Delete, Blend, two stencil strokes and fixed background pickup passed');
 await key('.');await key('k');await key('r');
 const bar=await p.locator('.rangeBar').boundingBox();
 for(const [i,f] of [[2,.02],[9,.5],[4,.98]]){
  await p.locator('dialog[open] .mixgrid button').nth(i).click();
  await p.mouse.click(bar.x+bar.width*f,bar.y+bar.height/2);
 }
 await ok();
 assert.deepEqual(await p.evaluate(()=>ImageFile.getCurrentFile().colorRange[0].stops.map(s=>s.index)),[2,9,4]);
 await key('k');await key('r');await p.locator('dialog[open] input[aria-label="Range"]').fill('2');
 const second=await p.locator('.rangeBar').boundingBox();
 for(const [i,f] of [[3,.02],[5,.5],[6,.98]]){
  await p.locator('dialog[open] .mixgrid button').nth(i).click();
  await p.mouse.click(second.x+second.width*f,second.y+second.height/2);
 }
 await ok();
 await click('Color 2');await key('k');await key('7');await key('d');await drag(100,100,102,100);
 assert.deepEqual(await pixel(101,100),await p.evaluate(()=>[...Palette.get()[9],255]));
 const iff=Buffer.from(await p.evaluate(async()=>[...new Uint8Array(await Generate.iff().file.arrayBuffer())]));
 assert.ok(iff.includes('DRNG'));
 await key('p');await p.locator('.mixer .mixgrid button').nth(99).click();if(await p.locator('.mixcontrols input').first().getAttribute('max')==='15')await p.locator('dialog[open]').getByText('12 / 24 bit',{exact:true}).click();await p.locator('.mixcontrols input').first().fill('133');await ok();
 assert.equal(await p.evaluate(()=>ImageFile.getCurrentFile().classic.colorSet[99][0]),133);
 assert.equal(await p.evaluate(()=>Palette.get().length),32);
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:["PAINT-Cycle"]}));console.log('Range 2/9/4, K 7, DRNG and spare slot 99 passed');
 await menu('Picture','Screen Format');await p.getByLabel('Colors',{exact:true}).selectOption('EHB');await ok();await settle();
 if(await p.getByText('Convert both',{exact:true}).isVisible()){await p.getByText('Convert both',{exact:true}).click();await settle()}
 await p.evaluate(()=>Palette.setColorIndex(34));await key('F2');await key('d');await dot(90,90);
 await key('p');await p.locator('.mixgrid button').nth(2).click();if(await p.locator('.mixcontrols input').first().getAttribute('max')==='15')await p.locator('dialog[open]').getByText('12 / 24 bit',{exact:true}).click();await p.locator('.mixcontrols input').first().fill('130');await ok();
 assert.deepEqual(await pixel(90,90),[65,0,0,255]);
 await menu('Anim','Frames','Set Number of Frames');await p.locator('dialog[open]').getByLabel('Frames',{exact:true}).fill('3');await ok();await settle();
 const area=await canvas.boundingBox();await key('f');await click('Color 4');await p.keyboard.down('Alt');
 await p.mouse.click(area.x+area.width/2,area.y+area.height/2);await p.keyboard.up('Alt');
 await p.waitForFunction(()=>ImageFile.getCanvas(2).getContext('2d').getImageData(160,128,1,1).data[3]===255);
 assert.deepEqual(await p.evaluate(()=>[0,1,2].map(i=>ImageFile.getCanvas(i).getContext('2d').getImageData(160,128,1,1).data[3])),[255,255,255]);
 await key('u');await settle();
 await menu('Extras','Edit Frames','Copy');await ok();await settle();
 assert.equal(await p.evaluate(()=>ImageFile.getFrameCount()),4);
 await key('u');await settle();
 assert.equal(await p.evaluate(()=>ImageFile.getFrameCount()),3);
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:["FILL-Alt_fyller_rammer", "CTRL-Kopier"]}));console.log('EHB pixel, Alt Fill, interval copy and undo passed');
 await p.evaluate(async()=>{ImageFile.setFps(5);const bytes=await Generate.anim().file.arrayBuffer();ImageFile.setFps(12);ImageFile.handleBinary(bytes,'timing.anim','file')});
 await p.getByText('Open',{exact:true}).filter({visible:true}).first().click();
 await p.waitForFunction(()=>ImageFile.getFps()===5);
 assert.equal(await p.evaluate(()=>ImageFile.getFrameCount()),3);
 console.log('ANIM 5 fps round trip passed');
 assert.deepEqual(errors,[]);
}finally{await b.close();server.close()}
