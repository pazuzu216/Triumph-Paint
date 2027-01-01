import {chromium} from 'playwright';
import {createServer} from 'vite';
const s=await createServer();await s.listen();
const b=await chromium.launch();try{
const p=await b.newPage();p.on('pageerror',console.error);
await p.addInitScript(()=>localStorage.dp_about='true');
await p.goto(s.resolvedUrls.local[0]);await p.waitForTimeout(800);
await p.screenshot({path:'docs/shots/before.png'});
console.log(await p.evaluate(async()=>{
let c=ImageFile.getActiveContext();c.fillStyle="black";c.fillRect(5,5,1,1);EventBus.trigger(EVENT.layerContentChanged);
let a=await Generate.file('IFF',{palette:'locked'});
ImageFile.handleBinary(await a.file.arrayBuffer(),'test.iff','file');
return [...document.querySelector('.container').children].map(e=>e.className)
}));await p.waitForTimeout(350);console.log(await p.evaluate(()=>[...ImageFile.getCanvas().getContext('2d').getImageData(5,5,1,1).data]))
}finally{await b.close();await s.close()}
