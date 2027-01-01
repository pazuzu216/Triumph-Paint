import {readFile} from 'node:fs/promises';
import {menus as reference} from './ivRegister.mjs';
import {serve} from './serve.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const server=serve('dist',4470),b=await chromium.launch();
try{
 const p=await b.newPage({viewport:{width:1366,height:768}});
 p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:4470/dpaint/');
 await p.waitForFunction(()=>document.querySelector('.status')?.dataset.build);
 const menus=await p.evaluate(()=>[...document.querySelectorAll('nav .group')].map(g=>[g.firstElementChild.title,...Array.from(g.lastElementChild.children,n=>n.classList.contains('branch')?n.firstElementChild.title+' ('+Array.from(n.lastElementChild.children,b=>b.title).join(', ')+')':n.title)]));
 const inventory=menus.flatMap(([group,...items])=>items.map(i=>group+' / '+i));
 if(process.argv.includes('--list'))console.log(JSON.stringify(inventory));
 else{
  const doc=await readFile('docs/DPaint-IV-Coverage.md','utf8');
  assert.deepEqual(doc.split(/\r?\n/).filter(s=>s.startsWith('| @')).map(s=>s.split('|')[1].trim().slice(1)),inventory);
  for(const m of doc.matchAll(/\b([\w-]+\.mjs)\b/g))await readFile(m[1]);
 }
 assert.deepEqual(menus.slice(0,7).map(m=>m.length-1),[11,10,10,7,9,7,11]);
 const key=k=>p.keyboard.press(k),pause=()=>p.waitForTimeout(270);
 const menu=async(g,n)=>{
  await p.locator('header strong').click();await p.locator('nav .group>button[title="'+g+'"]').hover();
  await p.locator('nav .over .list').getByText(n,{exact:true}).filter({visible:true}).click();
 };
 const dialog=p.locator('dialog[open]'),act=n=>dialog.getByText(n,{exact:true}).click();
 await menu('Extras','New');await act('OK');await pause();
 for(const [width,height] of [[320,256],[390,740],[1920,1080],[1280,720],[1366,768]]){
  await p.setViewportSize({width,height});await pause();
  await p.locator('header strong').click();
  for(const [name] of menus){
   await p.locator('nav .group>button[title="'+name+'"]').hover();
   const box=await p.locator('nav .over .list').boundingBox();
   assert.ok(box&&box.x>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1,JSON.stringify({width,name,box}));
  }
  await key('Escape');
 }
 // Check the order on screen, including narrow windows where a submenu opens to the left.
 for(const [width,height] of [[320,256],[1366,768]]){
  await p.setViewportSize({width,height});await pause();
  for(const path of ['Brush/Size','Anim/Frames','Anim/Method','Color/Palette','Effect/Stencil','Effect/LightTable','Effect/Perspective']){
   const [group,name]=path.split('/');
   await p.locator('header strong').click();
   await p.locator('nav .group>button[title="'+group+'"]').hover();
   const branch=p.locator('nav .over .branch').filter({has:p.locator('button[aria-haspopup][title="'+name+'"]')});
   await branch.locator('button[aria-haspopup]').hover();
   const items=await branch.locator('.sub button:visible').evaluateAll(bs=>bs.sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top).map(v=>v.title));
   assert.deepEqual(items,reference[path],path);
   const rect=await branch.locator('.sub').boundingBox();
   assert.ok(rect.x>=-1&&rect.x+rect.width<=width+1&&rect.y>=-1&&rect.y+rect.height<=height+1,JSON.stringify({width,path,rect}));
   await key('Escape');
  }
 }
 await p.mouse.move(600,300);await key('Shift+q');await act('Quit');await act('Resume');
 const hit=async(x,y)=>{
  const c=await p.locator('.left .maincanvas').boundingBox();
  await p.mouse.click(c.x+(x+.5)*c.width/320,c.y+(y+.5)*c.height/256);
 };
 const pix=(x,y,frame)=>p.evaluate(([x,y,f])=>[...ImageFile.getCanvas(f).getContext('2d').getImageData(x,y,1,1).data],[x,y,frame]);
 const color=i=>p.locator('aside [aria-label="Color '+i+'"]').click();
 const red=[255,0,0,255];
 await p.getByLabel('Brush 1',{exact:true}).click();await color(2);await key('s');await hit(20,20);await hit(24,20);
 await key('u');await pause();await key('F9');await pause();await key('u');await pause();
 assert.deepEqual(await pix(20,20),red);assert.notDeepEqual(await pix(24,20),red);
 await key('F9');await pause();await color(12);await key('p');await hit(20,20);await act('OK');
 assert.deepEqual(await pix(20,20),red);await hit(22,20);assert.deepEqual(await pix(22,20),red);
 await key('Alt+=');await pause();await key('Control+s');await hit(30,30);await key('Control+s');await pause();
 const maskFrame=()=>p.evaluate(()=>ImageFile.getCurrentFile().classic.stencil?.frame);
 assert.equal(await maskFrame(),1);await key('1');await pause();await key('Alt+=');await pause();assert.equal(await maskFrame(),2);
 await key('2');await pause();
 await p.locator('header strong').click();await p.getByTitle('Anim',{exact:true}).hover();
 await p.locator('nav .over [title="Control"]').hover();await p.locator('nav .over [title="Set Range"]').click();
 await dialog.getByLabel('Last',{exact:true}).fill('2');await act('OK');
 await p.keyboard.down('Alt');await hit(80,80);await p.keyboard.up('Alt');await pause();
 assert.deepEqual(await pix(80,80,2),red);assert.notDeepEqual(await pix(80,80,0),red);
 await menu('Color','Remap Picture');assert.equal(await dialog.getByLabel('Frames').inputValue(),'Current');await act('Cancel');
 const png=await p.locator('.left .maincanvas').screenshot();
 await menu('Prefs','Workbench');const chooser=p.waitForEvent('filechooser');await act('Import copy');
 await (await chooser).setFiles({name:'insert.png',mimeType:'image/png',buffer:png});await pause();
 await dialog.getByLabel('Files').selectOption('insert.png');await act('Open');
 assert.equal(await dialog.getByLabel('Action').inputValue(),'Replace current frame');await act('Cancel');
 assert.equal(await p.evaluate(()=>ImageFile.getFrameCount()),3);
 await menu('Color','Remap Picture');await dialog.getByLabel('Frames').selectOption('All');await act('OK');await pause();
 assert.equal(await p.evaluate(()=>ImageFile.getFrameCount()),3);assert.deepEqual(await pix(80,80,2),red);
 await p.evaluate(()=>ImageFile.setFps(1));await p.mouse.move(600,300);await key('4');await key('ArrowRight');
 assert.ok(await p.evaluate(()=>ImageFile.getFps()>1));await key('Space');
 await menu('Extras','Animation Player');await dialog.locator('canvas').waitFor();
 await p.mouse.click(40,45,{button:'right'});await dialog.locator('.animateMenu').getByText('Quit').click();
 await menu('Prefs','MultiCycle');await p.locator('nav .over [title="AutoTransp"]').click();
 await key('Escape');await p.reload();await p.waitForFunction(()=>document.querySelector('.status')?.dataset.build);
 for(const name of ['MultiCycle','AutoTransp'])assert.equal(await p.locator('nav button.checked[title="'+name+'"]').count(),1);
 await menu('Extras','New');await act('OK');await pause();
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:['KEY-U_før_og_etter']}));if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:["MIX-Pick_venstre", "PREF-MultiCycle"]}));console.log('U, Mixer pick, stencil insert, Alt drawing, Remap, Workbench, preferences passed');
 await p.evaluate(()=>{
  const pal=Palette.get().map(c=>c.slice());pal[4]=pal[2].slice();Palette.set(pal);
  ImageFile.getCurrentFile().colorRange=[{low:2,high:3},{low:4,high:5}];
 });
 await p.getByLabel('Brush 1',{exact:true}).click();await key('s');
 for(const [x,i] of [[10,2],[11,2],[12,4],[13,4]]){await color(i);await hit(x,40)}
 const indices=()=>p.evaluate(()=>Array.from(ImageFile.classicIndices()[40]).slice(10,14));
 assert.deepEqual(await indices(),[2,2,4,4]);
 await color(2);await key('k');await key('5');await hit(12,40);assert.deepEqual(await indices(),[2,2,4,4]);
 await key('F2');await color(5);await key('f');await hit(12,40);await pause();
 assert.deepEqual(await indices(),[2,2,5,5]);
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:['DUP']}));console.log('K 5 and Fill with duplicate palette entries passed');
 await menu('Picture','Page Size');
 for(const [label,v] of [['Width',640],['Height',512]])await dialog.getByLabel(label,{exact:true}).fill(String(v));
 await act('OK');await pause();await p.mouse.move(600,300);
 const canvas=p.locator('.left .maincanvas'),fit=await canvas.boundingBox();
 for(const k of ['Escape','Enter']){
  await key('Shift+s');await pause();
  const rect=p.locator('.ivPageRect'),a=await rect.boundingBox();
  assert.ok(Math.abs(a.width*2-(await canvas.boundingBox()).width)<2);
  await key('Shift+ArrowRight');assert.ok((await rect.boundingBox()).x-a.x>a.width-2);
  await key(k);await pause();assert.ok(Math.abs((await canvas.boundingBox()).width-fit.width*(k==='Escape'?1:2))<4);
 }
 await menu('Extras','Fit');await pause();assert.deepEqual(await canvas.boundingBox(),fit);
 assert.deepEqual(errors,[]);if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:['PAGE-Show_Page_avbryt', 'PAGE-Show_Page_godkjenn']}));if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:["KEY-Shift+S_viser_side", "BR-Rull_stor_side"]}));console.log('Menu coverage, five viewport sizes, Quit, Show Page and Fit passed');
}finally{await b.close();server.close()}
