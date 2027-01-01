import {once} from 'node:events';
import {serve} from './serve.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'tp-test-'));
cpSync('dist',dir,{recursive:true});
const url='http://127.0.0.1:4399/dpaint/';
let server=serve(dir,4399);
const browser=await chromium.launch(),context=await browser.newContext();
const errors=[];
async function open(c=context){
 const p=await c.newPage();p.setDefaultTimeout(25000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 p.on('dialog',d=>d.accept());
 await p.goto(url+'?check=1');
 await p.waitForFunction(()=>document.querySelector('.status')?.dataset.build);
 await p.waitForTimeout(250);return p;
}
const build=p=>p.locator('.status').getAttribute('data-build');
const pixel=(p,x,y)=>p.evaluate(([x,y])=>[...ImageFile.getCanvas().getContext('2d').getImageData(x,y,1,1).data],[x,y]);
const stop=()=>new Promise(r=>{server.close(r);server.closeAllConnections()});
try{
 for(const [width,height] of [[1366,768],[1920,1080]])for(const d of [1,1.25,1.5]){
 const c=await browser.newContext({viewport:{width,height},deviceScaleFactor:d}),p=await open(c);
 await p.locator('header strong').click();
 await p.locator('nav .group>button[title="Extras"]').hover();await p.locator('nav').getByText('New',{exact:true}).click();
 await p.locator('dialog[open] select').selectOption('Amiga PAL');
 await p.locator('dialog[open]').getByText('OK',{exact:true}).click();
 await p.waitForFunction(()=>document.querySelector('.left .maincanvas').width===320);
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 await p.locator('[aria-label="Color 2"]').click();
 await p.locator('[aria-label="Color 3"]').click({button:'right'});
 const canvas=p.locator('.left .maincanvas');
 let r=await canvas.boundingBox();
 await p.keyboard.press('k');await p.keyboard.press('0');
 await p.waitForTimeout(100);r=await canvas.boundingBox();
 assert.equal(r.width,height*1.25);
 for(const x of [0,319])for(const y of [0,255]){
 await p.mouse.click(r.x+(x+.5)*r.width/320,r.y+(y+.5)*r.height/256,{button:x?'right':'left'});
 const v=await pixel(p,x,y);
 assert.deepEqual(v,x?[186,0,1,255]:[255,0,0,255],JSON.stringify({width,d,x,y,v,r}));
 }
 console.log('Corners',width,d);
 await c.close();
 }
 let a=await open(),b=await open();
 await a.evaluate(async()=>{await caches.open('Triumph:sentinel')});
 await a.mouse.click(600,340);
 const sw=join(dir,'sw.js'),source=readFileSync(sw,'utf8'),id=await build(a);
 async function upgrade(p,tag){
 // After the offline phase, wait for the replacement HTTP listener before updating.
 if(!server.listening)await once(server,'listening');
 writeFileSync(sw,source.replace("id='"+id+"'","id='"+tag+"'"));
 await p.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()});
 }
 await upgrade(a,'B');
 await a.waitForFunction(()=>document.querySelector('.status').textContent.startsWith('Update ready'));
 assert.equal(await build(a),id);
 await a.close();assert.equal(await build(b),id);await b.close();
 await new Promise(r=>setTimeout(r,500));
 await stop();a=await open();assert.equal(await build(a),'B');
 console.log('Two windows A -> B, server stopped');
 await a.locator('.swatch').click({button:'right'});
 await a.locator('.mix').waitFor();await a.getByText('Ranges',{exact:true}).last().click();await a.locator('dialog[open] .rangeBar').waitFor();
 await a.keyboard.press('Escape');
 await a.locator('[aria-label="Color 2"]').click();
 await a.mouse.click(610,350);
 const files=await a.evaluate(async()=>{
 const data={};
 for(const type of ['PNG','IFF']){
 let result=await Generate.file(type,{palette:'locked'});
 data[type]=[...new Uint8Array(await result.file.arrayBuffer())];
 }
 return data;
 });
 assert.equal(files.PNG[0],137);assert.equal(files.IFF[28],5);
 for(const ext of ['iff','ilbm','lbm','png']){
 await a.evaluate(({ext,bytes})=>{ImageFile.handleUpload([new File([new Uint8Array(bytes)],'Ã¸.'+ext,{type:ext==='png'?'image/png':'image/iff'})],'file')},{ext,bytes:ext==='png'?files.PNG:files.IFF});
 await a.waitForTimeout(450);
 assert.equal(await a.evaluate(()=>ImageFile.getCurrentFile().name),'Ã¸.'+ext);console.log('Opened',ext,await a.evaluate(()=>[ImageFile.getCurrentFile().name,Palette.get().length]));
 }
 await a.evaluate(async()=>{
 EventBus.trigger(COMMAND.ADDFRAME);
 const ctx=ImageFile.getActiveContext();ctx.fillStyle='red';ctx.fillRect(3,3,8,8);EventBus.trigger(EVENT.layerContentChanged);
 let result=await Generate.file('ANIM',{palette:'locked'});
 ImageFile.handleUpload([new File([result.file],'two.anim')],'file');
 });
 await a.locator('.framerangedialog .primary').click();
 await a.waitForFunction(()=>ImageFile.getFrameCount()===2);
 console.log('Offline palette, PNG, IFF and ANIM');
 server=serve(dir,4399);
 const png=join(dir,'paint192.png');
 renameSync(png,png+'.missing');
 await upgrade(a,'C');
 await a.waitForFunction(()=>document.querySelector('.status').textContent.includes('failed'));
 await a.close();await stop();a=await open();assert.equal(await build(a),'B');
 renameSync(png+'.missing',png);server=serve(dir,4399);
 await upgrade(a,'C');await a.waitForFunction(()=>document.querySelector('.status').textContent.startsWith('Update ready'));
 await a.close();await new Promise(r=>setTimeout(r,600));a=await open();assert.equal(await build(a),'C');
 assert(await a.evaluate(async()=>await caches.has('Triumph:sentinel')));
 console.log('Broken C and repaired C, isolated cache');
 assert.deepEqual(errors,[]);
}finally{await browser.close();if(server.listening)await stop();rmSync(dir,{recursive:true,force:true})}
