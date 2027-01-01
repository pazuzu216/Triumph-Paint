import {serve} from './serve.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const server=serve('dist',4464),b=await chromium.launch();
try{
 const p=await b.newPage({viewport:{width:1366,height:768}});
 p.setDefaultTimeout(15000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e)});
 await p.goto('http://127.0.0.1:4464/dpaint/');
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
 for(const action of ['Undo','Cancel']){
  await key('p');await dialog.locator('[aria-label="Index 2"]').click();await command('Move');await dialog.locator('[aria-label="Index 12"]').click();
  await command(action);if(action==='Undo')await command('Cancel');
  assert.deepEqual(await pixel(35,35),red);assert.equal(await p.evaluate(()=>ImageFile.classicIndices()[35][35]),2);
 }
 await key('Shift+Backquote');
 await dialog.locator('canvas.stencilPreview').waitFor();
 await command('Make');
 const stencilOn=()=>p.evaluate(()=>ImageFile.getCurrentFile().classic.stencil.on);
 assert.equal(await stencilOn(),true);
 await key('Backquote');
 assert.equal(await dialog.count(),0,'Backquote must toggle the stencil without opening Make');
 assert.equal(await stencilOn(),false);
 await key('p');await dialog.locator('[aria-label="Index 2"]').click();
 const slider=dialog.locator('input[type=range]').first();
 await slider.evaluate(e=>{e.value=0;e.dispatchEvent(new Event('input'))});
 assert.equal(await p.locator('.left .ivPreview').first().evaluate(c=>c.getContext('2d').getImageData(35,35,1,1).data[0]),0);
 await slider.evaluate(e=>e.dispatchEvent(new Event('change')));
 assert.equal((await pixel(35,35))[0],0);await command('Revert');await ok();assert.deepEqual(await pixel(35,35),red);
 await click('Symmetry','right');await pick('Symmetry','Tile');
 assert.equal(await dialog.getByLabel('Repeat').inputValue(),'Full Tile');
 await field('Tile width',32);await field('Tile height',32);await ok();await click('Brush 1');await key('s');
 await p.mouse.move(...at(10,10));await p.mouse.down();await key('Escape');await p.mouse.up();assert.deepEqual(await pixel(35,35),red);
 await dot(10,10);assert.deepEqual(await pixel(35,35),[0,0,0,255]);assert.deepEqual(await pixel(42,42),red);
 await key('Control+z');await settle();assert.deepEqual(await pixel(35,35),red);
 await click('Symmetry','right');await pick('Repeat','Strokes Only');await ok();await dot(10,10);assert.deepEqual(await pixel(35,35),red);
 await click('Symmetry','right');await pick('Repeat','Full Tile');await field('Tile width',64);await field('Tile height',64);await ok();
 await click('Color 5');await key('f');await dot(35,35);await settle();
 assert.equal((await pixel(52,50))[0],0);assert.deepEqual(await pixel(99,35),await pixel(35,35));
 await key('Control+z');await settle();await click('Color 2');await click('Symmetry');
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:['MIX-Revert', 'TILE']}));console.log('Live palette, full tile cancel/undo and strokes passed');
 // Capturing a new brush must preserve the grid with AutoGrid off, and resize it with AutoGrid on.
 const grid=()=>p.evaluate(()=>ImageFile.getCurrentFile().classic.brush.grid);
 const capture=async(x,y)=>{await key('b');await drag(30,30,x,y);await settle()};
 await capture(43,40);
 assert.deepEqual(await grid(),[14,11,11]);
 await menu('Prefs','AutoGrid');await key('Escape');
 await capture(45,38);
 assert.deepEqual(await grid(),[14,11,11]);
 await menu('Prefs','AutoGrid');await key('Escape');
 await capture(49,37);
 assert.deepEqual(await grid(),[20,8,8]);
 await key('Enter');
 await menu('Effect','Perspective','Settings');await field('Grid X',41);await field('Grid Y',31);await field('Grid Z',21);await ok();
 await key('Shift+Numpad0');await menu('Effect','Perspective','Settings');
 for(const [k,n] of [['Grid X',20],['Grid Y',8],['Grid Z',8]])assert.equal(Number(await dialog.getByLabel(k).inputValue()),n);
 await key('Escape');await key('d');assert.ok(!(await p.locator('header.iv .mode').textContent()).includes('3D'));
 await key('Alt+=');await settle();
 await menu('Anim','Frames','Copy Frames');await pick('Copy','Insert Range');await field('First',1);await field('Last',2);await field('Insert Before Frame',2);
 await ok();await settle();assert.equal(await p.evaluate(()=>ImageFile.getFrameCount()),4);
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:['PREF-AutoGrid']}));console.log('Perspective reset and range insert passed');
 // Generate a repeatable PAL raster for comparison with future Amiga samples.
 await menu('Extras','New');await ok();await settle();Object.assign(r,await canvas.boundingBox());
 await click('Color 2');await key('Shift+r');await drag(20,20,70,70);
 await click('Color 1');await key('Shift+r');await drag(71,20,120,70);
 await click('Brush 4');await key('d');
 const signature=()=>p.evaluate(async()=>{
  const ctx=ImageFile.getCanvas().getContext('2d'),data=ctx.getImageData(0,0,160,120).data;
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(x=>x.toString(16).padStart(2,'0')).join('');
 });
 const refs={};
 for(const [mode,y] of [['Smear',26],['Smooth',40],['Mix',56]]){
  await menu('Mode',mode);await drag(58,y,88,y);refs[mode]=await signature();
 }
 await key('F2');await click('Brush 1');await menu('Effect','AntiAlias','High');await key('v');await drag(20,80,120,98);
 refs.AntiAlias=await signature();
 await menu('Effect','AntiAlias','None');await key('b');await drag(65,25,78,48);
 await key('Shift+f');await dialog.locator('.fillBank [title="Wrap"]').click();await ok();await key('Shift+e');await drag(133,45,152,67);
 refs.Wrap=await signature();
 if(process.env.IV_RECORD)console.log(JSON.stringify({ivPassed:["PAINT-Smear", "PAINT-Smooth", "PAINT-Mix", "EFFECT-AntiAlias_High", "FILL-Wrap"]}));console.log('PAL raster signatures',refs);
 assert.deepEqual(refs,{
  Smear:'8d348a37976c38614ad6f3dbc29c88dece3625fc841074cd61f0d4d65b40aedf',
  Smooth:'e4ce7f46e46a525159baaa744c941fc62e36a1bf8df5a93748069b9800cb5d3f',
  Mix:'a16136a32e2c5ce99b1e1294adb3a1832c159efa75e9228fe16a9263756ec9cb',
  AntiAlias:'d0ebff479681d98f17249d22a7d8f73996dd373a84a06a031ee2a69b085cc947',
  Wrap:'2fe878fd1b42b0f71c8353101fb7d0726020c86cd3195049ee902156510f3e7c'
 });
 assert.deepEqual(errors,[]);
}finally{await b.close();server.close()}
