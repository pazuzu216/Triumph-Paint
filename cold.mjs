import {serve} from './serve.mjs';
import {chromium} from 'playwright';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const profile=mkdtempSync(join(tmpdir(),'paint-profile-')), server=serve('dist',4411);
const url='http://127.0.0.1:4411/dpaint/';
let browser;
async function boot(){
 browser=await chromium.launchPersistentContext(profile,{headless:true});
 const p=browser.pages()[0];
 p.setDefaultTimeout(25000);p.on('pageerror',console.error);
 await p.goto(url);await p.waitForFunction(()=>navigator.serviceWorker.controller&&document.querySelector('.status')?.dataset.build);
 return p;
}
try{
 let p=await boot();
 const data=await p.evaluate(async()=>{
   Palette.setColorIndex(2);
   const ctx=ImageFile.getActiveContext();ctx.fillStyle='red';ctx.fillRect(0,0,15,15);EventBus.trigger(EVENT.layerContentChanged);
   const {file}=await Generate.file('IFF',{palette:'locked'});
   return Array.from(new Uint8Array(await file.arrayBuffer()));
 });
 await p.waitForTimeout(1300);await browser.close();
 server.close();server.closeAllConnections();
 p=await boot();
 await p.waitForFunction(()=>ImageFile.getCanvas().getContext('2d').getImageData(3,3,1,1).data[0]===255);
 await p.locator('[aria-label="Color 3"]').click();
 await p.mouse.click(600,300);
 p.on('dialog',d=>d.accept());
 await p.evaluate(bytes=>ImageFile.handleUpload([new File([new Uint8Array(bytes)],'ÆØÅ.ilbm')],'file'),data);
 await p.waitForFunction(()=>ImageFile.getCurrentFile().name==='ÆØÅ.ilbm');
 await p.locator('.swatch').click({button:'right'});
 await p.locator('.mixgrid').waitFor();await p.keyboard.press('Escape');
 const out=await p.evaluate(async()=>{
   const picture=ImageFile.getCurrentFile();
   const iff=await Generate.file('IFF',{palette:'locked'});
   const png=await Generate.file('PNG');
   return {color:picture.originalData.pixels[3][3],png:png.file.type,iff:Array.from(new Uint8Array(await iff.file.arrayBuffer()))};
 });
 assert.equal(out.color,2);assert.equal(out.png,'image/png');assert.deepEqual(Buffer.from(out.iff).equals(Buffer.from(data)),true);
 console.log('Chromium restarted offline. Autosave, ILBM index 2, byte-identical IFF, Color Mixer and PNG passed.');
}finally{if(server.listening)server.close();await browser?.close();rmSync(profile,{recursive:true,force:true,maxRetries:4})}
