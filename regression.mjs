import {composeRotation,screenAngles,rotation,nearClip,distances,soften} from './_script/classicGeometry.js';
for(const m of [rotation({xAngle:37,yAngle:-43,angle:19}),composeRotation({angle:19},{xAngle:37,yAngle:-43})]){
 const {a,b,c,d,zx,zy}=m;
 assert.ok(Math.abs(a*a+b*b+zx*zx-1)<1e-12);
 assert.ok(Math.abs(c*c+d*d+zy*zy-1)<1e-12);
 assert.ok(Math.abs(a*c+b*d+zx*zy)<1e-12);
}
{
 // Deluxe Paint IV chapter 5, figures 5.9 and 5.10, Shift-2 then Shift-7.
 const first={angle:45},second={xAngle:-45},h=Math.SQRT1_2;
 const screen=rotation({...first,...second}),brush=composeRotation(first,second);
 const close=(m,expected,eps=1e-10)=>{
  for(const k in expected)assert.ok(Math.abs(m[k]-expected[k])<eps,k+' '+m[k]+' vs '+expected[k]);
 };
 close(screen,{a:h,b:.5,zx:-.5,c:-h,d:.5,zy:-.5});
 close(brush,{a:h,b:h,zx:0,c:-.5,d:.5,zy:-h});
 close(composeRotation(second,first),screen);
 const pose={local:true,matrix:brush,...screenAngles(brush)};
 assert.deepEqual(screenAngles(brush),{xAngle:-35,yAngle:30,angle:35});
 const bytes=writePerspective(null,poseFields(pose,{x:160,y:128},{}));
 const loaded=poseFrom(readPerspective(bytes),{});
 close(loaded.matrix,brush,1/65536);
 close(composeRotation(loaded,{xAngle:45}),rotation(first),2/65536);
 for(const yAngle of [-90,-60,0,60,90]){
  const matrix=rotation({xAngle:21,yAngle,angle:123});
  close(rotation(screenAngles(matrix)),matrix);
 }
}
assert.deepEqual(nearClip([[0,0,-1],[6,3,2]]),[[4,2,1],[6,3,2]]);
assert.deepEqual(nearClip([[6,3,2],[0,0,-1]]),[[6,3,2],[4,2,1]]);
assert.deepEqual(nearClip([[6,3,-2],[0,0,-1]]),[]);
{
 const points=[],outside=[];
 for(let x=-1;x<=15;x++)for(let y=-1;y<=10;y++){
  const inside=x>=0&&x<15&&y>=0&&y<10&&!(x===4&&y===4);
  (inside?points:outside).push({x,y});
 }
 const f=distances(points,0,0,14,9);
 const exact=points.map(p=>Math.min(...outside.map(q=>Math.hypot(p.x-q.x,p.y-q.y))));
 const depth=Math.max(...exact);
 points.forEach(({x,y},i)=>assert.ok(Math.abs(f(x,y)-(exact[i]-1)/(depth-1))<1e-10));
}
{
 const test=(order,level=2)=>{
  const data=new Uint8ClampedArray(4*5*3),entries=new Map();
  for(const i of order){entries.set(i,0);data.set([255,0,0,128],i)}
  soften(data,5,entries,level,i=>i!==4,(i,rgb,a)=>{entries.set(i,0);data.set([...rgb,a*255],i)});
  return data;
 };
 const out=test([20,24]);
 assert.deepEqual(out,test([24,20]));
 assert.deepEqual([...out.slice(40,44)],[255,0,0,43]);
 assert.equal(test([20,24],1)[43],21);
 assert.equal(out[7],0);assert.equal(out[19],0);
}
for(const invert of [false,true]){
 const bits=Array.from({length:34},(_,i)=>+(i%3===0));
 const mask=stencilFile({width:17,height:2,bytes:btoa(String.fromCharCode(...bits)),invert});
 assert.deepEqual([...readILBM(mask.buffer,false,true).data],bits.map(b=>b^Number(invert)));
}
const colors=Array.from({length:256},(_,i)=>[i,0,255-i]);
assert.deepEqual(readILBM(colorFile(colors).buffer,true),colors);
console.log('Tilted axes, clipping, gradient distances, edge coverage, stencil IFF and CMAP passed');
import {maskFile,setFile,brushFile,readILBM,stencilFile,colorFile} from './_script/classicILBM.js';
import {diskFont} from './_script/diskFont.js';
const fixture={width:3,height:1,data:new Uint8ClampedArray([255,0,0,255,0,0,0,0,0,0,0,255])};
const meta={handle:{x:2,y:0},palette:[[0,0,0],[255,0,0]]};
const bytes=brushFile(fixture,meta);
const ranges=[{active:true,low:0,high:1,fps:15,reverse:true},{active:true,reverse:false,low:0,high:1,fps:15,stops:[{index:1,at:0},{index:0,at:100}]}];
assert.deepEqual(readILBM(brushFile(fixture,{...meta,ranges}).buffer).meta.ranges,ranges);
const parsed=readILBM(bytes.buffer);
assert.deepEqual(parsed.data,fixture.data);
assert.deepEqual(parsed.meta.handle,meta.handle);
const compressed=Buffer.from(bytes),body=compressed.indexOf('BODY');
compressed[compressed.indexOf('BMHD')+18]=1;
compressed.writeUInt32BE(6,body+4);compressed.writeUInt32BE(compressed.length-6,4);
const packed=Buffer.concat([compressed.subarray(0,body+8),Buffer.from([1,128,0,1,160,0])]);
assert.deepEqual(readILBM(Uint8Array.from(packed).buffer).data,fixture.data);
assert.deepEqual([...readILBM(Uint8Array.from(packed).buffer,false,true).data],[0,1,0]);
const font=new ArrayBuffer(256),fv=new DataView(font);
[1011,0,1,0,0,56,1001,56].forEach((v,i)=>fv.setUint32(4*i,v));
const tf=90;
fv.setUint16(50,0xf80);fv.setUint16(tf+20,1);fv.setUint16(tf+24,3);
fv.setUint8(tf+32,65);fv.setUint8(tf+33,65);fv.setUint32(tf+34,180);fv.setUint16(tf+38,2);
fv.setUint32(tf+40,184);fv.setUint16(218,3);fv.setUint8(212,160);
const dots=[],ctx={fillRect:x=>dots.push(x)};
assert.equal(diskFont(font).draw(ctx,'AA',0,1,{size:1}),6);assert.deepEqual(dots,[0,2,3,5]);
// Split the font payload across two segments and relocate glyph data.
const multi=Buffer.alloc(320),bodyFont=Buffer.from(font).subarray(32);
[1011,0,2,0,1,45,11,1001,45].forEach((v,i)=>multi.writeUInt32BE(v,i*4));
bodyFont.copy(multi,36,0,180);
multi.writeUInt32BE(0,36+58+34);multi.writeUInt32BE(4,36+58+40);
[1004,2,1,58+34,58+40,0,1010,1002,11].forEach((v,i)=>multi.writeUInt32BE(v,216+4*i));
bodyFont.copy(multi,252,180);multi.writeUInt32BE(1010,296);
dots.length=0;diskFont(Uint8Array.from(multi).buffer).draw(ctx,'A',0,1,{size:1});
assert.deepEqual(dots,[0,2]);
fv.setUint8(tf+22,64);fv.setUint8(tf+54,4);fv.setUint32(tf+60,160);fv.setUint16(194,2);fv.setUint32(196,168);fv.setUint16(202,0xf00);
for(let i=0;i<4;i++)fv.setUint32(tf+64+i*4,i?182:180);
const inks=[];diskFont(font).draw({fillRect(){inks.push(this.fillStyle)}},'A',0,1,{size:1});assert.deepEqual(inks,['rgb(255,0,0)','rgb(255,0,0)']);
console.log('ILBM mask, GRAB, ByteRun1 and mono/color font fixtures passed');
import {serve} from './serve.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {poseFrom,poseFields,readPerspective,writePerspective} from './_script/classicPerspective.js';
for(const aga of [false,true]){
 const palette=Array.from({length:aga?256:32},(_,i)=>[aga?i:i%16*17,255,34]);
 const file=setFile(palette,0x11000,aga);
 assert.equal(file.length,60+palette.length*3);
 assert.equal(file[49],aga?255:240);
 const decoded=readILBM(file.buffer,true);
 assert.deepEqual(decoded,palette);
 assert.equal(decoded.aga,aga);
 assert.equal(decoded.camg,0x11000);
 assert.deepEqual(setFile(decoded,decoded.camg,decoded.aga),file);
}
for(const width of [17,2049])for(const invert of [true,false]){
 const pixels=Array.from({length:width*2},(_,i)=>+(i<width&&i%7<2));
 const file=maskFile({width,height:2,invert,bytes:btoa(String.fromCharCode(...pixels))});
 assert.deepEqual([...file.slice(28,31)],[0,1,1]);
 assert.deepEqual([...readILBM(file.buffer,false,true).data],pixels.map(n=>n^Number(invert)));
 assert.throws(()=>readILBM(file.slice(0,-2).buffer,false,true));
}
{
 const original=Array.from({length:104},(_,i)=>(i*31+128)%256);
 assert.deepEqual(writePerspective(null,readPerspective(original)),original);
 const edited=writePerspective(original,{gridX:-2.5,m33:1});
 assert.deepEqual(edited.slice(20,24),[255,253,128,0]);
 assert.deepEqual(edited.slice(24,100),original.slice(24,100));
 assert.equal(readPerspective(edited).m33,1);
 assert.throws(()=>writePerspective(original,{distance:32768}));
 assert.equal(readPerspective(original.slice(1)),null);
}
console.log('IV SET, AGA SET, MSK and DPPV passed');
const server=serve('dist',4432),b=await chromium.launch();
try{
 const p=await b.newPage({viewport:{width:1366,height:768}});
 p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e)});
 await p.goto('http://127.0.0.1:4432/dpaint/');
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
 const ok=()=>p.locator('dialog[open]').getByText(/^(OK|Draw)$/).filter({visible:true}).first().click();
 const settle=()=>p.waitForTimeout(180);


 const dialog=p.locator('dialog[open]');
 const field=(name,n)=>dialog.getByLabel(name,{exact:true}).fill(String(n));
 const command=name=>dialog.getByText(name,{exact:true}).click();
 await key('g');await key('d');await dot(81,81);assert.deepEqual(await pixel(81,81),red);
 await key('s');await dot(97,97);assert.deepEqual(await pixel(96,96),red);await key('g');
 await click('Color 4');await key('p');await command('Pick');await dot(31,31);await ok();
 await key('d');await dot(66,66);assert.deepEqual(await pixel(66,66),red);
 await key('p');if(await p.locator('.mixcontrols input').first().getAttribute('max')==='15')await p.locator('dialog[open]').getByText('12 / 24 bit',{exact:true}).click();await p.locator('.mixcontrols input').first().fill('130');await ok();
 await menu('Color','Palette','Restore Palette');assert.deepEqual(await pixel(40,40),red);
 await key('p');await command('Pick');await p.mouse.click(...at(35,35),{button:'right'});await ok();
 assert.equal(await p.evaluate(()=>Palette.getBackColorIndex()),2);await click('Color 0','right');
 await click('Color 4');await key('Shift+R');await drag(40,30,50,50);
 await click('Color 3');await key('f');await p.keyboard.down('i');await dot(34,34);await p.keyboard.up('i');
 assert.deepEqual(await pixel(34,34),await pixel(44,34));assert.deepEqual(await pixel(51,34),empty);
 await key('u');await click('Color 2');
 await key('d');await p.mouse.move(...at(200,30));await p.mouse.down();for(let i=0;i<6;i++)await key('=');
 await p.mouse.move(...at(210,30));await p.mouse.up();
 assert.deepEqual(await pixel(210,32),red);await key('.');
 await key('b');await drag(31,31,37,33);await key('o');await key('z');
 assert.deepEqual(await p.evaluate(()=>[Brush.get().width,Brush.get().height]),[5,9]);
 await menu('Extras','Transform','Original');await settle();
 assert.deepEqual(await p.evaluate(()=>[Brush.get().width,Brush.get().height]),[7,3]);
 await key('Enter');await key('Numpad8');await key('Shift+Numpad9');await key('Numpad8');
 assert.equal(await p.evaluate(()=>ImageFile.getCurrentFile().classic.brush.transform.xAngle),2);
 await key('Numpad0');
 assert.equal(await p.title(),'Triumph Paint 1.0 RC2');
 assert.ok(await p.locator('header.iv .ivVersion').isVisible());
 assert.equal(await p.locator('header.iv .ivVersion').innerText(),'1.0 RC2');
 const indexed=()=>p.evaluate(()=>ImageFile.getCurrentFile().classic.brush.indexRows);
 const base=await indexed();
 await key('Shift+Numpad2');
 assert.deepEqual(await indexed(),base[0].map((_,x)=>base.map(row=>row[x]).reverse()));
 for(let i=0;i<3;i++)await key('Shift+Numpad2');
 assert.deepEqual(await indexed(),base);
 await menu('Effect','Perspective','Settings');
 await dialog.getByLabel('Axes',{exact:true}).selectOption('Brush');
 await field('Angle Step',45);await ok();
 await key('Shift+Numpad2');await key('Shift+Numpad7');
 const rotated=await p.evaluate(()=>ImageFile.getCurrentFile().classic.dppv);
 const plane=readPerspective(rotated);
 assert.deepEqual([plane.kind,plane.xAngle,plane.yAngle,plane.angle],[1,-35,30,35]);
 assert.deepEqual([plane.m12,plane.m22,plane.m31],[-.5,.5,0]);
 await key('Shift+Numpad9');
 assert.deepEqual((await p.evaluate(()=>ImageFile.getCurrentFile().classic.dppv)).slice(68),rotated.slice(68));
 console.log('Title, quarter-turn pixel indices, cumulative brush axes and axis lock passed');
 await key('Shift+Numpad0');await key('Escape');
 await key('Shift+Z');await drag(90,90,117,113);await menu('Brush','Restore');await settle();
 assert.deepEqual(await p.evaluate(()=>[Brush.get().width,Brush.get().height]),[7,3]);
 await key('p');if(await p.locator('.mixcontrols input').first().getAttribute('max')==='15')await p.locator('dialog[open]').getByText('12 / 24 bit',{exact:true}).click();await p.locator('.mixcontrols input').first().fill('130');await ok();
 await menu('Brush','Flip','Flip X');await key('x');
 await menu('Color','Palette','Use Brush Palette');assert.deepEqual(await pixel(31,31),red);
 await menu('Color','Palette','Restore Palette');assert.equal((await pixel(31,31))[0],130);
 await menu('Color','Palette','Restore Palette');
 await key('.');await key('Shift+E');await dot(180,100);await drag(200,110,170,120);
 assert.deepEqual(await pixel(180,117),red);
 await key('Shift+F');await dialog.getByLabel('Type').selectOption('Line');await ok();
 await key('Shift+R');await drag(120,60,140,80);assert.deepEqual(await pixel(125,65),empty);await key('Escape');
 await key('Shift+F');await dialog.getByLabel('Type').selectOption('Circular');await ok();
 await key('Shift+R');await drag(120,60,140,80);assert.deepEqual(await pixel(125,65),empty);
 await key('Escape');assert.deepEqual(await pixel(125,65),empty);
 await drag(120,60,140,80);await dot(125,65);assert.equal((await pixel(125,65))[3],255);
 await key('u');assert.deepEqual(await pixel(125,65),empty);
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:["BRUSH-Restore"]}));console.log('Grid, Pick, indexed restore, outline, ellipse and interactive fill passed');
 await key('b');await drag(31,31,37,33);await key('Shift+m');
 await dialog.getByText('Create Animation').click();await field('Frames',10);await field('Start X',100);await field('Start Y',100);await field('Move X',100);await field('Z angle',360);
 await dialog.getByLabel('Cyclic').selectOption('On');await ok();
 await p.waitForFunction(()=>ImageFile.getFrameCount()===10);
 const last=await p.evaluate(()=>{
  const data=ImageFile.getCanvas(9).getContext('2d').getImageData(160,80,60,40).data,pts=[];
  for(let i=0;i<data.length;i+=4)if(data[i+3])pts.push([160+i/4%60,80+Math.floor(i/240)]);
  return pts;
 });
 assert(last.some(([x,y])=>x===190&&y===100));assert(!last.some(([x])=>x===200));
 await key('Shift+m');
 const value=name=>dialog.getByLabel(name,{exact:true}).inputValue();
 assert.equal(await value('Start X'),'200');
 await dialog.getByText('Clear',{exact:true}).click();
 assert.equal(await value('Move X'),'0');assert.equal(await value('Z angle'),'0');
 assert.equal(await value('Frames'),'10');assert.equal(await value('Cyclic'),'On');
 await key('Escape');
 assert(last.some(([x,y])=>x<190&&y>100));
 await key('u');await settle();await key('.');
 await key('k');await key('j');await settle();
 await menu('Picture','Screen Format');await dialog.getByLabel('Overscan').selectOption('Max');await ok();await settle();
 if(await p.getByText('Convert both',{exact:true}).isVisible()){await p.getByText('Convert both',{exact:true}).click();await settle()}
 const dims=()=>p.evaluate(()=>[ImageFile.getCurrentFile().width,ImageFile.getCurrentFile().height]);
 assert.deepEqual(await dims(),[368,290]);await key('j');await settle();assert.deepEqual(await dims(),[320,256]);
 await key('j');await settle();assert.deepEqual(await dims(),[368,290]);
 await key('j');await settle();await key('k');await key('j');await settle();
 console.log('Cyclic Move and swapping pages with different dimensions passed');
 await key('d');await click('Color 0');await dot(32,32);
 await menu('Picture','Spare','Merge back');await settle();assert.deepEqual(await pixel(32,32),red);
 await key('u');await settle();
 await menu('Picture','Flip','Horiz');await settle();
 assert.deepEqual(await pixel(319-31,31),red);await key('u');await settle();
 await menu('Anim','Frames','Set Number of Frames');await field('Frames',3);await ok();await settle();
 await p.evaluate(()=>ImageFile.activateFrame(1));await settle();
 const setTicks=async n=>{await menu('Extras','Animation','Frame Timing');await field('Ticks (1/60 s)',n);await ok();await settle()};
 await p.evaluate(()=>ImageFile.activateFrame(0));await setTicks(5);
 await p.evaluate(()=>ImageFile.activateFrame(1));await setTicks(9);
 await p.evaluate(()=>ImageFile.activateFrame(2));await setTicks(14);
 await p.evaluate(()=>ImageFile.activateFrame(1));await menu('Anim','Frames','Add Frames');await field('Frames',2);await ok();await settle();
 const ticks=()=>p.evaluate(()=>ImageFile.getCurrentFile().timeline.frameTicks);
 assert.deepEqual(await ticks(),[5,9,9,9,14]);assert.equal(await p.evaluate(()=>ImageFile.getActiveFrameIndex()),3);
 await key('u');await settle();assert.deepEqual(await ticks(),[5,9,14]);
 await menu('Anim','Frames','Set Number of Frames');await field('Frames',2);await ok();await settle();
 assert.deepEqual(await ticks(),[5,14]);await key('u');await settle();
 await p.evaluate(async()=>ImageFile.handleBinary(await Generate.anim().file.arrayBuffer(),'timing.anim','file'));
 await p.getByText('Open',{exact:true}).filter({visible:true}).first().click();await settle();
 assert.deepEqual(await ticks(),[5,9,14]);
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:["CTRL-Slett"]}));console.log('Insert copies, delete from current and variable ANIM timing passed');
 await key('Shift+2');await key('b');await drag(31,31,37,33);await key('Shift+m');
 await field('Frames',3);await field('Start X',100);await field('Start Y',100);await field('Move X',40);
 await dialog.getByLabel('Path',{exact:true}).selectOption('Come To');await ok();await settle();
 assert.deepEqual(await p.evaluate(()=>ImageFile.getTracks().at(-1).keys.map(k=>k.frame)),[0,1,2]);
 await key('u');await settle();await key('Shift+1');
 await p.evaluate(()=>{const doc=ImageFile.getCurrentFile();const bytes=new Uint8Array(doc.width*doc.height);bytes[100+100*doc.width]=1;
 doc.classic.stencil={on:true,width:doc.width,height:doc.height,frame:0,bytes:btoa(Array.from(bytes,c=>String.fromCharCode(c)).join(''))}});
 const before=await pixel(100,100);
 await key('Shift+m');await field('Start X',100);await field('Start Y',100);await field('Frames',2);await ok();await settle();
 assert.deepEqual(await pixel(100,100),before);await key('u');await settle();
 await menu('Extras','Animation','Playback');await field('First',2);await field('Last',3);await ok();
 await key('Shift+2');await key('2');assert.equal(await p.evaluate(()=>ImageFile.getActiveFrameIndex()),0);
 await menu('Anim','AnimBrush','Pick up');await ok();
 const rect=await canvas.boundingBox();await p.mouse.move(rect.x+50,rect.y+50);await p.mouse.down();await p.mouse.move(rect.x+70,rect.y+70);await p.mouse.up();
 await menu('Anim','AnimBrush','Settings');await field('Duration',9);await ok();
 await menu('Anim','AnimBrush','Settings');await dialog.getByLabel('Direction',{exact:true}).selectOption('Reverse');await ok();
 assert.equal(await p.evaluate(()=>ImageFile.getCurrentFile().classic.brush.period),9);
 await menu('Picture','Screen Format');await dialog.getByLabel('Colors',{exact:true}).selectOption('EHB');await ok();await settle();
 if(await p.getByText('Convert both',{exact:true}).isVisible()){await p.getByText('Convert both',{exact:true}).click();await settle()}
 await menu('Picture','Save');const pending=p.waitForEvent('download');await command('Amiga IFF');
 const iff=await (await import('node:fs/promises')).readFile(await (await pending).path());
 assert.equal(iff[iff.indexOf('BMHD')+16],6);assert.equal(iff.readUInt32BE(iff.indexOf('CAMG')+8)&128,128);
 const zipDownload=p.waitForEvent('download');
 await menu('Picture','Save');await command('Numbered IFF');
 await dialog.getByLabel('Frames',{exact:true}).selectOption('All');await ok();
 await dialog.getByLabel('File prefix').fill('check');await ok();
 const zip=(await import('fflate')).unzipSync(await (await import('node:fs/promises')).readFile(await (await zipDownload).path()));
 assert.deepEqual(Object.keys(zip),['check001.iff','check002.iff','check003.iff']);
 const chooser=p.waitForEvent('filechooser');await menu('Picture','Load');
 await (await chooser).setFiles([{name:'check003.iff',mimeType:'application/octet-stream',buffer:Buffer.from(zip['check003.iff'])}]);
 await dialog.getByLabel('Action').waitFor();assert.equal(await dialog.getByLabel('Action').inputValue(),'Replace current frame');
 await command('Cancel');assert.equal(await p.evaluate(()=>ImageFile.getFrameCount()),3);
 console.log('Restore, palette transfer, playback, AnimBrush settings and EHB export passed');
 await p.evaluate(async()=>{
  ImageFile.getCurrentFile().timeline.frameTicks=[5,9,14];
  ImageFile.handleBinary(await Generate.anim().file.arrayBuffer(),'timing.anim','file');
 });
 const from=p.locator('.panel.form input:visible').first();
 await from.fill('2');await from.press('Tab');
 await p.getByText('Open',{exact:true}).filter({visible:true}).first().click();await settle();
 assert.deepEqual(await ticks(),[9,14]);
 console.log('Partial ANIM import retained frame durations');
 const seriesPick=p.waitForEvent('filechooser');await menu('Picture','Load');
 await (await seriesPick).setFiles(Object.entries(zip).map(([name,data])=>({name,mimeType:'application/octet-stream',buffer:Buffer.from(data)})));
 await dialog.getByLabel('Pattern').fill('check00?.iff');await field('First',2);await field('Count',2);await ok();
 await dialog.getByLabel('Action').waitFor();await ok();await settle();assert.equal(await p.evaluate(()=>ImageFile.getFrameCount()),2);
 assert.deepEqual(errors,[]);
}finally{await b.close();server.close()}
