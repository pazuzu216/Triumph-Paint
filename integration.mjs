import {serve} from './serve.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const server=serve('dist',4403),b=await chromium.launch();
try{
 const p=await b.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
   const file=name=>({files:[{async getFile(){
     const canvas=document.createElement('canvas');canvas.width=49;canvas.height=31;
     return new File([await new Promise(r=>canvas.toBlob(r))],name,{type:'image/png'});
   }}]});
   Object.defineProperty(window,'launchQueue',{value:{setConsumer(callback){
    window.launch=name=>callback(file(name));window.launch('kald.png');
   }}});
 });
 await p.goto('http://127.0.0.1:4403/dpaint/');
 const opened=name=>p.waitForFunction(n=>window.ImageFile?.getCurrentFile().name===n,name);
 await opened('kald.png');
 await p.waitForFunction(()=>document.querySelector('.status').dataset.build);
 await p.locator('[aria-label="Color 2"]').click();await p.mouse.click(600,320);
 p.once('dialog',d=>d.dismiss());
 await p.evaluate(()=>window.launch('varm.png'));await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>ImageFile.getCurrentFile().name),'kald.png');
 p.once('dialog',d=>d.accept());
 await p.evaluate(()=>window.launch('varm.png'));await opened('varm.png');
 await p.evaluate(()=>{const ev=new Event('beforeinstallprompt',{cancelable:true});ev.prompt=async()=>{window.prompted=true;return {outcome:'dismissed'}};window.dispatchEvent(ev)});
 await p.locator('header strong').click();await p.locator('nav').getByText('Extras').hover();
 await p.locator('nav').getByText('Install',{exact:true}).click();
 assert(await p.evaluate(()=>window.prompted&&!window.paintInstall));
 const manifest=await p.evaluate(async()=>await (await fetch('./manifest.json')).json());
 for(const icon of manifest.icons){
  const size=await p.evaluate(async src=>{let img=new Image();img.src=src;await img.decode();return img.naturalWidth+'x'+img.naturalHeight},icon.src);
  assert.equal(size,icon.sizes);
 }
 assert.equal(await p.evaluate(async()=>await navigator.serviceWorker.getRegistration('/tracker/')===undefined),true);
 assert.deepEqual(errors,[]);
 console.log('Cold/warm simulated launch, rejection, simulated prompt, PNG sizes and scope passed');
}finally{await b.close();server.close();server.closeAllConnections()}
