import {serve} from './serve.mjs';
import {chromium} from 'playwright';
const s=serve('dist',4404), b=await chromium.launch();
try{
 const p=await b.newPage({viewport:{width:1366,height:768}});
 p.setDefaultTimeout(25000);p.on('pageerror',e=>console.log(e.message,e.stack?.slice(0,230)));
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))});
 await p.goto('http://127.0.0.1:4404/dpaint/');await p.waitForTimeout(1200);
 console.log(await p.locator('.status').allTextContents());
 const shot=async n=>{await p.waitForTimeout(200);await p.screenshot({path:'docs/shots/'+n+'.png'})};
 await shot('main');
 await p.keyboard.press('k');await shot('keyboard');await p.keyboard.press('Escape');
 await p.locator('header strong').click();await p.locator('nav .group>button[title="Extras"]').hover();await p.locator('nav').getByText('New',{exact:true}).click();
 await shot('new');await p.keyboard.press('Escape');
 await p.locator('header strong').click();await shot('menu');await p.keyboard.press('Escape');
 await p.locator('[aria-label="Brush 1"]').click({button:'right'});await shot('brush');await p.keyboard.press('Escape');
 await p.locator('.swatch').click({button:'right'});await shot('palette');await p.keyboard.press('Escape');
 await p.locator('aside [aria-label="Symmetry"]').click({button:'right'});await shot('symmetry');await p.keyboard.press('Escape');
 await p.keyboard.press('Shift+F');await shot('fill');await p.keyboard.press('Escape');
 await p.locator('aside [aria-label="Color 2"]').click();
 await p.keyboard.press('c');await p.mouse.move(640,340);await p.mouse.down();await p.mouse.move(715,370);await p.mouse.up();
 await p.keyboard.press('m');await shot('magnify');await p.keyboard.press('m');
 await p.locator('header strong').click();await p.locator('nav .group>button[title="Extras"]').hover();await p.locator('nav').getByText('New',{exact:true}).click();
 await p.locator('dialog[open] select').selectOption('Amiga PAL');
 await p.locator('dialog[open]').getByText('OK',{exact:true}).click();await shot('pal');
 await p.keyboard.press('Shift+P');await shot('arrange');await p.keyboard.press('Escape');
 const menu=async(group,item)=>{
  await p.locator('header strong').click();
  await p.locator('nav .group>button[title="'+group+'"]').hover();
  await p.locator('nav .over').getByText(item,{exact:true}).click();
 };
 await menu('Color','Ranges');
 const rbar=await p.locator('.rangeBar').boundingBox();
 for(const [i,f] of [[2,.02],[9,.48],[4,.98]]){
  await p.locator('dialog[open] .mixgrid button').nth(i).click();
  await p.mouse.click(rbar.x+rbar.width*f,rbar.y+rbar.height/2);
 }
 await shot('range');await p.keyboard.press('Escape');
 await menu('Picture','Screen Format');await shot('format');await p.keyboard.press('Escape');
 await p.locator('header strong').click();await p.locator('nav .group>button[title="Brush"]').hover();await p.locator('nav .over').getByText('Rotate',{exact:true}).hover();await shot('brushmenu');await p.keyboard.press('Escape');
 await p.locator('aside [aria-label="Color 2"]').click();await p.keyboard.press('Shift+E');
 await p.mouse.move(650,365);await p.mouse.down();await p.mouse.move(790,480);await p.mouse.up();
 await menu('Picture','Print');await shot('print');await p.keyboard.press('Escape');
 await p.keyboard.press('b');
 const area=await p.locator('.left .maincanvas').boundingBox();
 await p.mouse.move(area.x+90,area.y+80);await p.mouse.down();await p.mouse.move(area.x+115,area.y+100);await p.mouse.up();
 await menu('Anim','Move');await shot('move');await p.keyboard.press('Escape');
 await menu('Extras','Transform');await p.locator('nav .over').getByText('IFF Data',{exact:true}).click();
 await shot('dppv');await p.keyboard.press('Escape');
 await p.keyboard.press('Alt+=');await shot('animation');
 await p.keyboard.press('Shift+1');
 await menu('Anim','AnimBrush');await p.locator('nav .over').getByText('Pick up',{exact:true}).click();
 await p.locator('dialog[open]').getByText('OK',{exact:true}).click();
 await p.mouse.move(635,340);await p.mouse.down();await p.mouse.move(686,380);await p.mouse.up();
 await menu('Anim','AnimBrush');await p.locator('nav .over').getByText('Settings',{exact:true}).click();await shot('animbrush');await p.keyboard.press('Escape');
 const pick=p.waitForEvent('filechooser');await menu('Picture','Load');
 const png=await p.locator('.left .maincanvas').screenshot();
 await (await pick).setFiles(['image2.png','image1.png'].map(name=>({name,mimeType:'image/png',buffer:png})));
 await p.getByLabel('Pattern',{exact:true}).waitFor();await shot('series');await p.keyboard.press('Escape');
 await menu('Effect','Stencil');await p.locator('nav .over').getByText('Make',{exact:true}).click();await shot('stencil');await p.keyboard.press('Escape');
 await p.keyboard.press('k');await p.keyboard.press('r');await shot('ranges');await p.keyboard.press('Escape');
 await menu('Prefs','Workbench');await p.getByLabel('Files',{exact:true}).waitFor();await shot('workbench');await p.keyboard.press('Escape');
 await menu('Extras','Animation Player');await shot('player');await p.locator('dialog[open]').getByText('Quit',{exact:true}).click();
}finally{await b.close();s.close()}

