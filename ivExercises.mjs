import {rows} from './ivRegister.mjs';

// Synthetic fixtures exercise the editor. They do not reproduce original Amiga frames.
export async function exercise({p,at,key,dialog,delay,menu,cmd,frames,choose,ok,dot},id){
 const results=[];
 function check(name,steps,expected,actual){
  const ref=rows.find(r=>r.id===name);
  if(!ref)throw Error(name);
  results.push({...ref,steps:(name.startsWith('FX-')?'Eget testmotiv · ':'PWA · ')+steps,expected,actual,pass:JSON.stringify(expected)===JSON.stringify(actual)});
 }
 const fill=(label,n)=>dialog.getByLabel(label,{exact:true}).fill(String(n));
 const drag=async(x,y,a,b)=>{
  await p.mouse.move(...await at(x,y));await p.mouse.down();await p.mouse.move(...await at(a,b),{steps:6});await p.mouse.up();
 };
 const take=async(x,y,w,h)=>{await key('b');await drag(x,y,x+w-1,y+h-1);await delay()};
 const box=async()=>{await key('Shift+r');await drag(10,10,29,29);await take(10,10,20,20)};
 const move=async(n,props={},action='Draw',local=false)=>{
  await frames(n);await key('Shift+1');await menu('Anim','Move');
  for(const [k,v] of Object.entries({Frames:n,'Start X':160,'Start Y':128,...props}))await fill(k,v);
  if(local)await choose('Move axes','Brush');
  await dialog.getByRole('button',{name:action,exact:true}).click();
  await p.waitForFunction(()=>ImageFile.getTracks().some(t=>t.name==='Move'));
  await delay();
 };
 // Exclude the upper-left source patch when measuring the animation.
 const measure=()=>p.evaluate(()=>Array.from({length:ImageFile.getFrameCount()},(_,i)=>{
  const ctx=ImageFile.getCanvas(i).getContext('2d'),d=ctx.getImageData(0,0,320,256).data;
  let n=0,l=320,r=0,t=256,b=0,sx=0,sy=0;
  const red=(x,y)=>d[4*(x+y*320)]>200&&d[4*(x+y*320)+2]<50;
  for(let y=0;y<256;y++)for(let x=60;x<320;x++)if(red(x,y)){
   l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);sx+=x;sy+=y;n++;
  }
  return {n,w:r-l+1,h:b-t+1,x:Math.round(sx/n),y:Math.round(sy/n)};
 }));
 if(id===92){
  await box();await move(3,{Depth:60});
  check('FX-Objekt_i_dybde','Projisert bredde ved avstand 60, 90 og 120',[20,Math.round(20*60/90),10],(await measure()).map(a=>a.w));
 }else if(id===93){
  await box();await menu('Brush','Spare','Copy');
  await p.locator('aside [aria-label="Color 12"]').click();await key('Shift+r');await drag(31,10,50,29);await take(31,10,20,20);
  await menu('Brush','Spare','Metamorphosis');await fill('Frames',3);await ok();
  await dialog.getByRole('button',{name:'Add to Timeline',exact:true}).waitFor();
  const c=await p.evaluate(()=>Promise.all(ImageFile.getCurrentFile().classic.brush.frames.map(async src=>{
   const im=new Image();im.src=src;await im.decode();const ctx=document.createElement('canvas').getContext('2d');ctx.drawImage(im,0,0);
   return [...ctx.getImageData(10,10,1,1).data.slice(0,3)];
  })));
  check('FX-Oppløsning_mellom_bilder','Fargeovergang med begge endepunkter og blandet midtramme',[[255,0,0],true,[0,0,255]],[c[0],c[1][0]>0&&c[1][2]>0,c[2]]);
 }else if(id===94){
  await key('Shift+c');await drag(25,25,34,25);await take(15,15,21,21);await move(3,{Depth:-30});
  const a=await measure();
  check('FX-Voksende_sirkler','Tre større diametre med uendret senter',true,a[0].w>12&&a[0].w<a[1].w&&a[1].w<a[2].w&&a.every(c=>Math.abs(c.x-160)<=1&&Math.abs(c.y-128)<=1));
 }else if(id===95){
  await box();await move(5,{'Z angle':360,'Move X':64},'Draw',true);
  const positions=(await measure()).map(({x,y})=>[x,y]);
  check('FX-Spiral','Penselakser dreier én runde mens radius vokser 16 per kvart omdreining',[[160,128],[160,144],[128,128],[160,80],[224,128]],positions);
 }else if(id===96){
  await key('t');await dot(10,35);await p.getByLabel('Canvas text').waitFor();await p.keyboard.insertText('ART');
  await p.locator('aside [aria-label="Dot"]').click();await delay();await take(2,5,56,55);
  await menu('Brush','Bend','Bend vertical');await drag(80,80,80,115);
  await move(3,{'Move X':40});const a=await measure();
  check('FX-Buet_tittel','Bøyd tekst har økt høyde og flytter seg 40 piksler med samme pikselantall',true,a[0].h>18&&a[2].x-a[0].x===40&&a[0].n>15&&a.every(c=>c.n===a[0].n));
 }else if(id===97){
  await box();await key('Alt+z');await drag(100,100,100,100);await move(3,{'Z angle':180});
  check('FX-Flytt_håndtak','Kvadratet dreier rundt øvre venstre hjørne',[[170,138],[150,138],[150,118]],(await measure()).map(c=>[c.x,c.y]));
 }else if(id===98||id===99||id===100){
  await key('Shift+r');await drag(10,10,id===98?19:29,id===98?29:19);await take(10,10,20,20);
  await move(3,id===98?{'Move X':10}:id===99?{'Move Y':-10,'X angle':30}:{'Z angle':90},'Fill');
  const lines=await p.evaluate(()=>Array.from({length:3},(_,i)=>{
   const ctx=ImageFile.getCanvas(i).getContext('2d');
   const isRed=(x,y)=>ctx.getImageData(x,y,1,1).data[0]===255;
   const signature=(x,y,dx,dy)=>Array.from({length:80},(_,j)=>+isRed(x+j*dx,y+j*dy)).join('');
   return [signature(160,128,1,0),signature(160,128,0,1),signature(160,190,0,1).slice(0,64)];
  }));
  const [a,b,c]=lines;
  const solid=s=>new Set(s).size===1;
  if(id===98)check('FX-Rullende_bakgrunn','Flisene ruller fem piksler per ramme',true,!solid(a[0])&&a[0].slice(0,70)===b[0].slice(5,75)&&a[0].slice(0,70)===c[0].slice(10));
  if(id===99)check('FX-Bakke_i_bevegelse','Skrått flisplan flytter tverrstripene i forgrunnen',true,lines.every(l=>solid(l[0])&&!solid(l[2]))&&new Set(lines.map(l=>l[2])).size===3);
  if(id===100)check('FX-Rullende_horisont','Vannrette striper dreier via skrått til loddrett',[[true,false],[false,false],[false,true]],lines.map(l=>l.slice(0,2).map(solid)));
 }else if(id===101||id===102){
  await key('Shift+c');await drag(26,26,40,26);
  await p.locator('aside [aria-label="Color 12"]').click();await key('Shift+r');
  if(id===101)await drag(26,20,35,31);
  else {await drag(16,22,21,32);await drag(28,26,37,29)}
  await take(11,11,31,31);
  await move(3,id===101?{'Z angle':180,'Move X':40}:{'Y angle':180});
  const a=await measure();
  if(id===101)check('FX-Roterende_ball','Farget felt dreier fra høyre til venstre mens ballen ruller',true,a[0].x<160&&a[2].x>200&&a.every(c=>c.w>=27&&c.h>=27));
  else {
   const marks=await p.evaluate(()=>[0,2].map(i=>{
    const ctx=ImageFile.getCanvas(i).getContext('2d');
    return [153,167].map(x=>ctx.getImageData(x,125,1,1).data[2]>200);
   }));
   check('FX-Roterende_globus','Flat globuspensel roterer om Y-aksen, blir kantstilt og speilvendes',true,a[0].n>400&&a[1].n<a[0].n/4&&a[2].n===a[0].n&&JSON.stringify(marks)==='[[true,false],[false,true]]');
  }
 }else if(id===103){
  await frames(3);await key('Shift+1');const counts=[];
  for(const n of [3,5,9]){
   await key('v');await key('Shift+v');await choose('Type','N Total');await fill('N Total',n);await ok();await drag(100,100,180,100);
   counts.push(await p.evaluate(()=>ImageFile.getCanvas().getContext('2d').getImageData(100,100,81,1).data.filter((v,i)=>i%4===0&&v===255).length));
   if(n<9)await key('2');
  }
  check('FX-Varier_penselavstand','Samme linjelengde med tre avstander i hver sin ramme',[3,5,9],counts);
 }else if(id===104){
  await menu('Extras','New');await choose('Format','Custom');await fill('Width',400);await fill('Height',240);await ok();await delay();
  check('START-Velg_skjermformat','Velg egendefinert format på første tomme side',[400,240],await p.evaluate(()=>[ImageFile.getCurrentFile().width,ImageFile.getCurrentFile().height]));
  const estimates=[];
  for(const m of ['Expanded','Compressed']){
   await menu('Anim','Method',m);await delay();await menu('Anim','Frames','Set Number of Frames');
   estimates.push((await dialog.innerText()).includes('Expanded estimate'));await key('Escape');
  }
  check('START-Velg_minnemodell','Velg metode før første animasjon og kontroller minneestimat',[true,false],estimates);
 }else if(id===105){
  await menu('Color','Ranges');await cmd('Clear');await p.locator('dialog[open] [aria-label="Index 2"]').click();
  await dialog.locator('.rangeBar').click({position:{x:15,y:6}});await fill('Rate',23);await ok();
  const read=()=>Promise.all([dialog.locator('.rangeBar button').count(),dialog.getByLabel('Rate',{exact:true}).inputValue()]);
  await menu('Color','Ranges');const start=await read();await cmd('Clear');await fill('Rate',49);const modified=await read();
  await cmd('Cancel');await menu('Color','Ranges');
  check('RANGE-Tilbakestill','Cancel og gjenåpning gjenoppretter stopp og hastighet fra før endringene',[[1,'23'],[0,'49'],[1,'23']],[start,modified,await read()]);
 }
 return results;
}
