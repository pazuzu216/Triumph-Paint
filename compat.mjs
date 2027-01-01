import {serve} from './serve.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const server=serve('dist',4415),b=await chromium.launch();
try{
 const p=await b.newPage({viewport:{width:1366,height:768}});
 p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e)});
 await p.goto('http://127.0.0.1:4415/dpaint/');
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
 await key('d');await key('k');await key('7');await drag(60,60,70,60);
 assert.deepEqual(await pixel(62,60),red);
 await p.mouse.click(...at(61,60),{button:'right'});assert.deepEqual(await pixel(61,60),[0,0,0,255]);
 await key('k');await key('1');await click('Color 1');await dot(30,30);await menu('Prefs','AutoTransp');
 await key('b');await drag(30,30,40,40);
 assert.deepEqual(await p.evaluate(()=>Brush.get().background),[0,0,0]);
 await key('b');await key('b');await dot(31,31);await dot(38,31);await dot(38,37);await key('Space');
 assert.equal(await p.evaluate(()=>Brush.get().width),8);
 await key('Shift+Z');await drag(50,50,67,55);assert.equal(await p.evaluate(()=>Brush.get().width),18);
 await key('b');await p.mouse.move(...at(30,30));await p.mouse.down();await key('m');await key('m');await p.mouse.move(...at(35,35));await p.mouse.up();
 assert.equal(await p.evaluate(()=>Brush.get().width),6);
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:["PREF-AutoTransp", "TOOLS-Polygonopptak", "BRUSH-Stretch"]}));console.log('Cycle, right mouse, AutoTransp, polygon, Stretch and Magnify passed');
 await key('.');await key('d');await click('Color 2');
 await menu('Anim','Frames','Set Number of Frames');await p.locator('dialog[open]').getByLabel('Frames',{exact:true}).fill('3');await ok();await settle();
 await key('.');await key('d');await click('Color 2');
 const area=await canvas.boundingBox();
 const pos=(x,y)=>[area.x+area.width*(x+.5)/320,area.y+area.height*(y+.5)/256];
 await p.keyboard.down('Alt');await p.mouse.move(...pos(100,100));await p.mouse.down();await p.mouse.move(...pos(101,100));assert.equal(await p.getByLabel('Frame slider').inputValue(),'2');
 await p.mouse.move(...pos(102,100));assert.equal(await p.getByLabel('Frame slider').inputValue(),'3');
 await p.mouse.up();await p.keyboard.up('Alt');
 const alphas=()=>p.evaluate(()=>[0,1,2].map(i=>[...ImageFile.getCanvas(i).getContext('2d').getImageData(100,100,3,1).data].filter((_,k)=>k%4===3)));
 const expected=[[255,0,0],[0,255,0],[0,0,255]];
 assert.deepEqual(await alphas(),expected);
 await key('u');await settle();assert.deepEqual(await alphas(),expected.map(()=>[0,0,0]));
 await key('Shift+U');await settle();assert.deepEqual(await alphas(),expected);
 const anim=Buffer.from(await p.evaluate(async()=>{ImageFile.setFps(12);return [...new Uint8Array(await Generate.anim().file.arrayBuffer())]}));
 for(let i=anim.indexOf('ANHD');i>=0;i=anim.indexOf('ANHD',i+4))assert.equal(anim.readUInt32BE(i+22),5);
 console.log('AnimPainting, grouped undo, ANIM at 12 fps passed');
 await menu('Anim','AnimBrush','Pick up');
 await p.getByLabel('First',{exact:true}).fill('1');await p.getByLabel('Count',{exact:true}).fill('3');await ok();
 await p.mouse.move(...pos(98,98));await p.mouse.down();await p.mouse.move(...pos(105,105));await p.mouse.up();
 const download=p.waitForEvent('download');await menu('Anim','AnimBrush','Save Amiga');await ok();
 const path=await (await download).path();
 await key('.');
 const chooser=p.waitForEvent('filechooser');await menu('Anim','AnimBrush','Load Amiga');await (await chooser).setFiles(path);
 await p.waitForFunction(()=>Brush.get().studio?.frames.length===3);
 const samples=await p.evaluate(async()=>Promise.all(Brush.get().studio.frames.map(async url=>{
  const im=new Image();im.src=url;await im.decode();const c=document.createElement('canvas'),d=c.getContext('2d');d.drawImage(im,0,0);
  return [...d.getImageData(2,2,3,1).data].filter((_,i)=>i%4===0);
 })));
 assert.deepEqual(samples,expected);
 console.log('Amiga AnimBrush XOR pixel roundtrip passed');
 // Independent, hand-built DPaint-style fixture, with no DPAN and a final
 // XOR delta back to the first cel (ANIM.brush.doc).
 const word=n=>Buffer.from([n>>8,n&255]);
 const long=n=>Buffer.concat([word(n>>16),word(n)]);
 const chunk=(tag,...parts)=>{
  const payload=Buffer.concat(parts);return Buffer.concat([Buffer.from(tag),long(payload.length),payload,Buffer.alloc(payload.length%2)]);
 };
 const form=(type,...parts)=>chunk('FORM',Buffer.from(type),...parts);
 const first=form('ILBM',chunk('BMHD',word(16),word(1),long(0),Buffer.from([1,2,0,0]),word(0),Buffer.from([10,11]),word(16),word(1)),
  chunk('CMAP',Buffer.from([0,0,0,255,0,0])),chunk('GRAB',word(4),word(0)),chunk('BODY',Buffer.from([128,0])));
 const delta=form('ILBM',chunk('ANHD',Buffer.from([5,0]),word(16),word(1),long(0),long(0),long(1),word(256),long(4),Buffer.alloc(16)),
  chunk('DLTA',long(64),Buffer.alloc(60),Buffer.from([1,129,192,0])));
 const fixture=form('ANIM',first,delta,delta);
 const pick=p.waitForEvent('filechooser');await menu('Anim','AnimBrush','Load Amiga');
 await (await pick).setFiles({name:'independent.animbrush',mimeType:'application/octet-stream',buffer:fixture});
 await p.waitForFunction(()=>Brush.get().studio?.frames.length===2);
 assert.equal(await p.evaluate(()=>Brush.get().handle.x),4);
 assert.deepEqual(await p.evaluate(async()=>Promise.all(Brush.get().studio.frames.map(async url=>{
  const img=new Image();img.src=url;await img.decode();const ctx=document.createElement('canvas').getContext('2d');ctx.drawImage(img,0,0);
  return [ctx.getImageData(0,0,1,1).data[0],ctx.getImageData(1,0,1,1).data[0]];
 }))),[[255,0],[0,255]]);
 console.log('Independent GRAB and loop delta fixture passed');
 const format=async(name,mode)=>{
  await menu('Picture','Screen Format');
  await p.getByLabel('Standard',{exact:true}).selectOption(name);
  await p.getByLabel('Colors',{exact:true}).selectOption(mode);
  await ok();await settle();
 };
 const info=()=>p.evaluate(()=>[ImageFile.getCurrentFile().height,Palette.get().length,Palette.isEHB()]);
 await format('NTSC','EHB');assert.deepEqual(await info(),[200,64,true]);
 await key('u');await settle();assert.deepEqual(await info(),[256,32,false]);
 await format('PAL','HAM6');assert.deepEqual(await info(),[256,16,false]);
 const pages=p.getByLabel('HAM page');
 assert.equal(await pages.locator('option').count(),16);
 await p.evaluate(()=>{const m=ImageFile.getCurrentFile().classic;m.colorSet??=[];m.colorSet[255]=[221,170,51]});
 await pages.selectOption('P');await click('Color 255');
 assert.deepEqual(await p.evaluate(()=>[...Palette.getDrawColor().match(/\d+/g)].map(Number)),[221,170,51]);
 await pages.selectOption('A');assert.equal(await p.locator('aside .colors button').count(),16);
 console.log('Screen Format, EHB, undo and HAM6 palette passed');
 assert.deepEqual(errors,[]);
}finally{await b.close();server.close()}

