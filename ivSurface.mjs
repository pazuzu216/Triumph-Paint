import {menus} from './ivRegister.mjs';
export async function scan(p,dir){
 const ui=await p.evaluate(()=>{
  const tree={},keys={};
  for(const g of document.querySelectorAll('nav .group')){
   const root=g.firstElementChild.title;
   tree[root]=[];
   for(const n of g.lastElementChild.children){
    const branch=n.classList.contains('branch'),name=branch?n.firstElementChild.title:n.title;
    tree[root].push(name);
    if(branch)tree[root+'/'+name]=Array.from(n.lastElementChild.children,b=>b.title);
   }
   for(const b of g.querySelectorAll('[data-command]'))keys[b.dataset.command]=b.dataset.key;
  }
  return {tree,keys};
 });
 ui.extra=Object.entries(ui.tree).flatMap(([k,items])=>k.startsWith('Extras')?[]:items.filter(x=>!menus[k]?.includes(x)).map(x=>k+'/'+x));
 ui.order=Object.entries(menus).filter(([k,items])=>items.join('|')!==ui.tree[k]?.filter(x=>items.includes(x)).join('|')).map(([k])=>k);
 ui.dialogs={};ui.layout={};ui.mode={};
 const menu=async path=>{
  const [group,...items]=path.split('>');
  await p.locator('header strong').click();
  await p.locator('nav .group>button[title="'+group+'"]').hover();
  const list=p.locator('nav .over .list');
  for(const name of items.slice(0,-1))await list.getByText(name,{exact:true}).hover();
  await list.getByText(items.at(-1),{exact:true}).filter({visible:true}).click();
 };
 const dlg=p.locator('dialog[open]').last();
 await menu('Extras>New');await dlg.getByText('OK',{exact:true}).click();
 await p.waitForFunction(()=>document.querySelector('.maincanvas').width===320);
 for(const [width,height] of [[1366,768],[1920,1080],[390,740],[320,256]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(300);
  ui.mode[width]=await p.locator('header.iv .mode').isVisible();
  ui.layout[width]=await p.evaluate(()=>{
   const rect=s=>{const {left,top,right,bottom}=document.querySelector(s).getBoundingClientRect();return [left,top,right,bottom].map(Math.round)};
   return ['header.iv','aside','.left .maincanvas'].map(rect);
  });
  await p.screenshot({path:dir+'/main-'+width+'.png'});
 }
 await p.setViewportSize({width:1366,height:768});
 await p.waitForTimeout(300);
 const tools='Dot Freehand Line Curve Fill Airbrush Rectangle Circle Ellipse Polygon Brush_pickup Text Grid Symmetry Magnify Zoom Undo Clear'.split(' ');
 ui.tools=await Promise.all(tools.map(async label=>{
  const b=p.locator('aside [aria-label="'+label.replace('_',' ')+'"]');
  return [label,await b.isVisible(),await b.locator('canvas').count()];
 }));
 for(const path of ['Picture>Screen Format','Picture>Page Size','Picture>Print','Picture>Save','Picture>Quit','Color>Ranges','Color>Palette>Mixer','Color>Palette>Arrange','Effect>Stencil>Make','Effect>Translucency>Settings','Anim>Frames>Set Number of Frames','Anim>Control>Set Rate','Extras>Tools>Symmetry','Extras>Tools>Grid','Extras>Tools>Spacing','Extras>Tools>Fill Type','Extras>Keyboard Shortcuts','Extras>Transform>Set size','Anim>Move','Anim>Frames>Add Frames','Picture>About','Effect>Perspective>Settings']){
  if(path==='Effect>Perspective>Settings'){
   await p.keyboard.press('b');const r=await p.locator('.left .maincanvas').boundingBox();
   await p.mouse.move(r.x+100,r.y+100);await p.mouse.down();await p.mouse.move(r.x+150,r.y+150);await p.mouse.up();await p.waitForTimeout(300);
  }
  await menu(path);
  await dlg.waitFor();
  ui.dialogs[path]=await dlg.evaluate(d=>{
   const fields=[];
   for(const e of d.querySelectorAll('button,select,input,textarea')){
    const name=e.getAttribute('aria-label')||e.title||e.textContent.trim()||e.parentElement.firstChild.textContent;
    if(/^Index \d+$/.test(name))continue;
    const box=e.getBoundingClientRect();
    fields.push({name,type:e.type,disabled:e.disabled,value:e.value,options:e.options&&Array.from(e.options,o=>o.label),
     outside:box.width>0&&(box.x<0||box.y<0||box.right>innerWidth||box.bottom>innerHeight)});
   }
   return fields;
  });
  await p.screenshot({path:dir+'/'+path.replaceAll('>','-')+'.png'});
  await p.keyboard.press('Escape');
  if(await dlg.isVisible())await dlg.evaluate(d=>d.close());
 }
 return ui;
}

