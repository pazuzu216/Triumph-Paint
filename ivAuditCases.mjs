import {readFile} from 'node:fs/promises';
import {unzipSync} from 'fflate';
export async function probe(p,id){

const key=k=>p.keyboard.press(k), delay=(n=250)=>p.waitForTimeout(n), dialog=p.locator('dialog[open]');
const menu=async(group,...actions)=>{
  await p.locator('header strong').click();
  await p.locator('nav').locator('.group>button[title="'+group+'"]').hover();
  const list=p.locator('nav .over .list');
  for(const name of actions.slice(0,-1))await list.getByText(name,{exact:true}).hover();
  await list.getByText(actions.at(-1),{exact:true}).filter({visible:true}).click();
 };
 const ok=()=>dialog.getByText('OK',{exact:true}).click();
 const newdoc=async()=>{await menu('Extras','New');await ok();await delay()};
const at=async(x,y)=>{const r=await p.locator('.left .maincanvas').boundingBox();return [r.x+r.width*(x+.5)/320,r.y+r.height*(y+.5)/256]};
const dot=async(x,y)=>p.mouse.click(...await at(x,y));
const pixel=(x,y)=>p.evaluate(([x,y])=>[...ImageFile.getCanvas().getContext('2d').getImageData(x,y,1,1).data],[x,y]);
const click=(label,button='left')=>p.locator('aside [aria-label="'+label+'"]').click({button});

 const choose=async(label,value)=>dialog.getByLabel(label,{exact:true}).selectOption({label:value});
 const frames=async n=>{
  await menu('Anim','Frames','Set Number of Frames');
  await dialog.getByLabel('Frames',{exact:true}).fill(String(n));await ok();await delay();
 };
 const format=async(label,value,aspect=false)=>{
  await menu('Picture','Screen Format');
  await choose(label,value);
  if(aspect)await choose('Pixel aspect','PAL');
  await ok();await delay();
 };
 const move=async(x,y)=>p.mouse.move(...await at(x,y));
 const swap=async()=>{await key('j');await delay()};
 const draw=async i=>{await click('Color '+i);await key('s');await dot(20,20)};
 const cmd=n=>dialog.getByText(n,{exact:true}).click();
 const cell=i=>dialog.locator('[aria-label="Index '+i+'"]').click();
 const result=(got,want)=>({got,want,pass:JSON.stringify(got)===JSON.stringify(want)});
 await newdoc();await click('Brush 1');await click('Color 2');await key('s');
 if(id>=92)return (await import('./ivExercises.mjs')).exercise({p,at,click,key,dialog,delay,menu,cmd,cell,frames,choose,ok,dot,pixel,format},id);
 if(id>=61)return (await import('./ivChecks.mjs')).actions({p,at,click,key,dialog,delay,menu,cmd,cell,frames,choose,ok,dot,pixel,format},id);
 if(id>=47)return (await import('./ivMore.mjs')).actions({p,at,click,key,dialog,delay,menu,cmd,cell,frames,choose,ok,dot,pixel,format},id);
 if(id>=30)return (await import('./ivActions.mjs')).actions({p,at,click,key,dialog,delay,menu,cmd,cell,frames,choose,ok,dot,pixel,format},id);
 if(id>=18&&id<=29)return (await import('./ivScenarios.mjs')).scenarios({p,at,click,key,dialog,delay,menu,cmd,cell,frames,choose,ok,dot,pixel,format},id);
 if(id===17)return (await import('./ivGestures.mjs')).gestures({p,at,click,key,dialog,delay,menu});
 switch(id){
 case 1:{
  await frames(2);const found=[];
  for(const type of ['Circular','Contours','Highlight']){
   await key('Shift+f');await choose('Type',type);await ok();
   await key('f');await p.keyboard.down('Alt');await dot(20,20);await p.keyboard.up('Alt');await p.locator('.left .ivPreview').first().waitFor();await dot(40,40);await delay();
   found.push(await p.evaluate(()=>[0,1].filter(i=>ImageFile.getCanvas(i).getContext('2d').getImageData(30,30,1,1).data[0]>0).length));
   if(type!=='Highlight'){await newdoc();await frames(2);await click('Color 2')}
  }
  return result(found,[1,1,1]);
 }
 case 2:{
  await frames(3);
  await p.evaluate(()=>{
   for(let i=0;i<3;i++){
    ImageFile.activateFrame(i);
    const c=ImageFile.getActiveContext();c.fillStyle='black';c.fillRect(0,0,320,256);
    c.fillStyle=['red','white','blue'][i];c.fillRect(20+20*i,20,2,2);
    ImageFile.getActiveLayer().update();EventBus.trigger(EVENT.layerContentChanged,{commit:true});
   }
   ImageFile.activateFrame(1);
  });
  await menu('Effect','LightTable','Next');await delay();
  const visible=await p.locator('.ivLight').first().evaluate(c=>c.getContext('2d').getImageData(20,20,1,1).data[0]>0);
  await menu('Effect','LightTable','Merge');await ok();await delay();
  return result([visible,(await pixel(20,20))[0]>0,(await pixel(60,20))[2]>0],[true,true,true]);
 }
 case 3:case 14:{
  await click('Brush 7');await menu('Extras','Transform','Set size');await dialog.getByLabel('Size',{exact:true}).fill('31');await ok();
  await menu('Prefs','Fast FB');await key('Escape');
  if(id===3){
   await key('v');await move(40,80);await p.keyboard.down('Control');await p.mouse.down();
   await move(150,80);await move(40,210);await p.mouse.up();await p.keyboard.up('Control');
   return result(await Promise.all([70,80,90].map(async y=>(await pixel(100,y))[0])),[255,255,255]);
  }
  const heights=[];
  for(const [i,tool] of ['Line','Curve','Polygon'].entries()){
   await p.locator('aside [aria-label="'+tool+'"]').click({position:{x:4,y:4}});
   await move(40,60+i*60);await p.mouse.down();await move(100,60+i*60);
   heights.push(await p.locator('.left .ivPreview').first().evaluate(c=>c.getContext('2d').getImageData(70,0,1,256).data.filter((n,i)=>i%4===3&&n>0).length));
   await p.mouse.up();await key('Escape');
  }
  return result(heights,[1,1,1]);
 }
 case 4:{
  await key('Control+s');await dot(20,20);await key('Control+s');await draw(2);
  const before=await pixel(20,20);
  await format('Resolution','Med-Res');
  const r=await p.locator('.left .maincanvas').boundingBox();
  await key('s');await p.mouse.click(r.x+r.width*20.5/640,r.y+r.height*20.5/256);
  return result([before[0],(await pixel(20,20))[0]],[0,0]);
 }
 case 5:
  await draw(2);await swap();await format('Colors','2');await cmd('Cancel');
  if(await p.evaluate(()=>Palette.get().length)!==32)throw Error('Cancel changed palette');
  await format('Colors','2');await cmd('Convert both');await delay();
  if(await p.evaluate(()=>Palette.get().length)!==2)throw Error('No conversion');
  await swap();
  return result(await p.evaluate(()=>{
   const rgb=ImageFile.getCanvas().getContext('2d').getImageData(20,20,1,1).data.slice(0,3);
   return [Palette.get().length===2&&+ImageFile.getCurrentFile().classic.format.colors===2,Palette.get().some(c=>c.slice(0,3).join()===rgb.join())];
  }),[true,true]);
 case 6:
  await draw(2);await click('Color 2','right');await swap();await draw(3);await click('Color 3','right');
  const back=await pixel(20,20);await swap();await menu('Picture','Spare','Merge back');await delay();
  return result(await pixel(20,20),back);
 case 7:{
  await draw(2);await menu('Effect','Background','Fix');await key('p');await cell(2);await cmd('Ex');await cell(12);await ok();await delay();
  const blue=await pixel(20,20);await draw(5);await p.mouse.click(...await at(20,20),{button:'right'});
  return result([blue,await pixel(20,20),await p.evaluate(()=>ImageFile.classicIndices()[20][20])],[[0,0,255,255],[0,0,255,255],2]);
 }
 case 8:{
  await format('Standard','NTSC');await menu('Anim','Save');
  const [d]=await Promise.all([p.waitForEvent('download'),ok()]);
  let data=await readFile(await d.path());
  if(d.suggestedFilename().endsWith('.zip'))data=Buffer.from(unzipSync(data)['animation.anim']);
  if(data.toString('ascii',8,12)!=='ANIM')throw Error('Expected ANIM');
  const offset=data.indexOf('CAMG');
  return result(offset<0?null:data.readUInt32BE(offset+8).toString(16),'11000');
 }
 case 9:
  await frames(3);await p.evaluate(()=>ImageFile.setFps(30));await menu('Extras','Animation Player');
  await dialog.locator('canvas').waitFor();
  await p.evaluate(()=>{
   document.querySelector('dialog[open] canvas').dispatchEvent(new KeyboardEvent('keydown',{key:'5',code:'Digit5',bubbles:true}));
   const end=performance.now()+145;while(performance.now()<end){}
  });
  await delay(140);return result(await dialog.getByText(/^\d+\/3$/).innerText(),'3/3');
 case 10:{
  const ratios=[];
  for(const res of ['Lo-Res','Med-Res','Interlace','Hi-Res']){
   await format('Resolution',res,true);const r=await p.locator('.left .maincanvas').boundingBox();
   ratios.push(+(r.width/r.height).toFixed(2));
  }
  return result(ratios,[1.33,1.33,1.33,1.33]);
 }
 case 11:
  await key('p');return result(await dialog.locator('input[type=range]').evaluateAll(xs=>xs.map(x=>+x.max)),[15,15,15]);
 case 12:{
  const colors=()=>p.evaluate(()=>Palette.get().slice(1,6));
   await key('p');await cell(2);const before=await colors();
   await cmd('Delete');const pending=await colors();
   await cell(4);
   const black=[0,0,0];
   if(JSON.stringify(await colors())!==JSON.stringify([before[0],black,black,black,before[4]]))throw Error('Delete 2 through 4');
   await cmd('Undo');
   if(JSON.stringify(await colors())!==JSON.stringify(before))throw Error('Undo Delete');
   return result(pending[1],[255,0,0]);
  }
 case 13:{
  await key('p');await cell(2);await cmd('Copy');const pad=dialog.locator('.pad');await pad.click();
  await cell(5);await key(',');await pad.click();await ok();return result(await p.evaluate(()=>Palette.get()[5]),[255,0,0]);
 }
 case 15:{
  const c=p.waitForEvent('filechooser');await menu('Picture','Load');
  await(await c).setFiles(['a.iff','aa.iff','aaa.iff','ab.iff'].map(name=>({name,mimeType:'application/octet-stream',buffer:Buffer.from([1])})));
  await dialog.getByLabel('Pattern').fill('a#a.iff');return result(+await dialog.getByLabel('Count').inputValue(),3);
 }
 case 16:
  return result(await p.locator('nav .branch').filter({has:p.locator('button[title="Handle"]')}).locator('.sub button').evaluateAll(bs=>bs.map(b=>b.title)),['Center','Corner','Place']);
 default:throw Error('Unknown case '+id);
 }
}



