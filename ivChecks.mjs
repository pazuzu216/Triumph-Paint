import {rows} from './ivRegister.mjs';
export async function actions({p,at,click,key,dialog,delay,menu,cmd,cell,frames,choose,ok,dot,pixel,format},id){
 const out=[];
 function check(name,steps,expected,actual){
  const ref=rows.find(r=>r.id===name);
  if(!ref)throw Error('Unknown '+name);
  out.push({...ref,steps,expected,actual,pass:JSON.stringify(expected)===JSON.stringify(actual)});
 }
 const drag=async(x,y,a,b,button='left')=>{
  await p.mouse.move(...await at(x,y));await p.mouse.down({button});await p.mouse.move(...await at(a,b),{steps:6});await p.mouse.up({button});
 };
 const red=[255,0,0],black=[0,0,0];
 const rgb=async(x,y)=>(await pixel(x,y)).slice(0,3);
 const field=n=>dialog.getByLabel(n,{exact:true});
 const fill=(n,v)=>field(n).fill(String(v));
 const state=()=>p.evaluate(()=>ImageFile.getCurrentFile().classic);
 const mode=()=>p.locator('header.iv .mode').textContent();
 const brush=async()=>{await key('b');await drag(30,30,49,39);await delay(120)};
 const pal=i=>p.evaluate(i=>Palette.get()[i],i);
 const count=()=>p.evaluate(()=>ImageFile.getFrameCount());
 const crop=()=>p.evaluate(()=>[Brush.mask().width,Brush.mask().height]);
 const frame=()=>p.evaluate(()=>ImageFile.getActiveFrameIndex()+1);
 if(id===61){
  const open=async()=>{
   const f=p.waitForEvent('filechooser');await menu('Color','Color Set','Load');
   const colors=Array(256).fill(null);colors[0]=[17,34,51];colors[1]=[0,255,0];colors[8]=[0,0,255];
   await (await f).setFiles({name:'probe.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:1,base:2,colors}))});
   await dialog.locator('.mixgrid').waitFor();
  };
  await open();
  for(const [label,n] of [['None',0],['Base',2],['All',3]]){
   await cmd(label);check('SET-'+label,'Velg '+label+' blant to basisfarger og én tilleggsfarge',n,await dialog.locator('.mixgrid .selected').count());
  }
  await cmd('Add');await ok();await delay();
  check('SET-Add','Første tillegg havner etter 32 basisfarger',[17,34,51],(await state()).colorSet?.[32]);
  await open();await cmd('Overwrite');await ok();await delay();
  check('SET-Overwrite','Første register erstattet',[17,34,51],await pal(0));
 }else if(id===62){
  const input=p.waitForEvent('filechooser');await menu('Picture','Load');
  await (await input).setFiles(['p1.iff','p2.iff','p3.iff','p4.iff'].map(name=>({name,mimeType:'application/octet-stream',buffer:Buffer.from([1])})));
  await fill('First',2);await fill('Count',2);
  const note=await dialog.innerText();
  check('PAGE-Bildenummer_i_serie','Forhåndsvisning begynner på fil to',true,note.includes('p2.iff'));
  check('PAGE-Antall_bilder','To filer fra andre gir tredje som siste',true,note.includes('p3.iff')&&!note.includes('p4.iff'));
 }else if(id===63){
  await menu('Anim','Move');await fill('Move X',67);await fill('Move Y',-28);
  await cmd('Save Move');const pending=p.waitForEvent('download');
  await p.locator('dialog[open]').last().getByText('OK',{exact:true}).click();
  const file=await (await pending).path();
  const v=JSON.parse(await (await import('node:fs/promises')).readFile(file,'utf8'));
  check('MOVE-Save','Eksportert bevegelse med fortegn',[67,-28,3],[+v.dx,+v.dy,v.version]);
  await cmd('Clear');const input=p.waitForEvent('filechooser');await cmd('Load Move');
  await (await input).setFiles({name:'move.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(v))});await delay();
  check('MOVE-Load','Hent tilbake etter Clear',['67','-28'],await Promise.all(['Move X','Move Y'].map(n=>field(n).inputValue())));
 }else if(id===64){
  await menu('Prefs','ExclBrush');await key('Escape');
  const take=async()=>{await key('b');await drag(32,32,48,48);await delay();return crop()};
  check('PREF-ExclBrush_uten_Grid','Uten rutenett inkluderes sluttpikselen',[17,17],await take());
  await key('g');
  check('PREF-ExclBrush_med_Grid','Med rutenett slutter opptaket før kanten',[16,16],await take());
  await key('g');await click('Brush 7');
  await p.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Help',code:'Help',bubbles:true})));
  check('KEY-Help_punktpensel','Help gir 1 × 1 pensel',[1,1],await crop());
 }else if(id===65){
  await click('Color 2');await dot(40,40);await key('Control+s');await dot(40,40);await dot(45,45);
  await p.mouse.click(...await at(45,45),{button:'right'});await key('Control+s');
  const mask=(await state()).stencil;
  check('MASK-Fjern_område','Høyreklikk fjerner den andre maskepikselen',[1,0],[40,45].map(x=>Buffer.from(mask.bytes,'base64')[x*321]));
  await menu('Effect','Stencil','Show');
  const alpha=await p.locator('.left .ivPreview').last().evaluate(c=>[40,45].map(x=>c.getContext('2d').getImageData(x,x,1,1).data[3]));
  check('MASK-Show','Visning skiller maske fra ubeskyttet felt',true,alpha[0]!==alpha[1]);
 }else if(id===66){
  for(const [j,[name,k]] of [['Rektangel','r'],['Sirkel','c'],['Ellipse','e'],['Frihånd','d'],['Polygon','']].entries()){
   const x=45+56*j,y=65;
   await click('Brush 7');await p.keyboard.down('i');
   if(k)await key(k);else await p.locator('aside [aria-label=Polygon]').click({position:{x:5,y:5}});
   await p.keyboard.up('i');
   if(!k){await dot(x,y);await dot(x+20,y);await dot(x+20,y+20);await dot(x,y+20);await key('Space')}
   else if(k==='d'){await p.mouse.move(...await at(x,y));await p.mouse.down();for(const [a,b] of [[20,0],[20,20],[0,20],[0,0]])await p.mouse.move(...await at(x+a,y+b),{steps:6});await p.mouse.up()}
   else await drag(x,y,x+20,y+(k==='c'?0:20));
   const edge=k==='e'||k==='c'?[x+21,y]:[x+10,y-1];
   check('SHAPE-'+name+'-Fylt_med_kontur','I med bred pensel dekker innside og utside av kanten',[red,red],[await rgb(x+5,y+5),await rgb(...edge)]);
  }
 }else if(id===67){
  await format('Colors','EHB');await click('Color 2');await key('Shift+r');await drag(20,20,120,90);
  await menu('Mode','HBrite');await key('s');await dot(40,40);
  check('PAINT-HBrite','Halv lysstyrke på rød piksel',await pal(34),await rgb(40,40));
  await menu('Mode','Color');await key('Shift+f');await choose('Type','HBrite');await ok();await key('Shift+r');await drag(55,55,80,80);
  check('FILL-HBrite','Halv lysstyrke i markert område',await pal(34),await rgb(70,70));
 }else if(id===68){
  await key('Shift+r');await drag(20,20,70,70);await click('Color 5');await drag(40,20,90,70);await click('Color 1','right');
  await key('f');await p.keyboard.down('i');await dot(30,30);await p.keyboard.up('i');await delay();
  check('FILL-i_stopper_ved_BG','I krysser fargegrense men stopper ved tom bakgrunn',[await pal(5),black],[await rgb(30,30),await rgb(10,10)]);
  await brush();await key('Shift+f');await cmd('From Brush');await delay();
  check('FILL-From_Brush','Lagrer eget mønster fra aktiv pensel',true,!!(await state()).pattern);
 }else if(id===69){
  await key('Shift+r');await drag(20,20,100,100);
  await key('s');await click('Color 12');
  await menu('Effect','Process','Hue');await dot(30,30);
  check('EFFECT-Hue','Bytt rød kulør til blå',[0,0,255],await rgb(30,30));
  await menu('Effect','Process','Tint');await dot(40,40);
  check('EFFECT-Tint','Blå tone over rødt med samme lysstyrke',[0,0,255],await rgb(40,40));
  await menu('Effect','Process','Value');await click('Color 0');await dot(50,50);
  check('EFFECT-Value','Sett lysstyrken til null',black,await rgb(50,50));
  await menu('Effect','Process','None');await click('Color 12');await menu('Effect','Translucency','On/Off');await dot(60,60);
  const [r,g,b]=await rgb(60,60);
  check('EFFECT-Translucency','Halv blå over rød gir lilla i standardpaletten',[223,0,139],[r,g,b]);
 }else if(id===70){
  await menu('Color','Ranges');await cmd('Clear');const bar=await dialog.locator('.rangeBar').boundingBox();
  for(const [i,x] of [[2,2],[5,bar.width-2]]){await cell(i);await p.mouse.click(bar.x+x,bar.y+6)}
  await ok();await click('Color 2');await dot(50,50);await menu('Mode','Shade');await dot(50,50);
  check('PAINT-Shade','Flytt ett steg i tofargeområdet',await pal(5),await rgb(50,50));
  await key('F2');await click('Color 2');await key('Shift+r');await drag(60,80,100,120);await click('Color 12');await drag(101,80,140,120);
  await menu('Mode','Blend');await key('d');await drag(98,100,104,100);
  const mixed=await rgb(101,100);
  check('PAINT-Blend','Overgangen er forskjellig fra både rødt og blått',true,mixed.join()!=='0,0,255'&&mixed.join()!=='255,0,0');
 }else if(id===71){
  await dot(60,60);await key('b');await drag(69,69,60,60);await menu('Brush','Handle','Corner');
  await key('b');await drag(70,70,61,61);
  check('BRUSH-Corner_følger_drageretning','Omvendt opptak flytter håndtaket til øvre venstre',{x:0,y:0},(await state()).brush.handle);
  await key('Enter');await p.mouse.move(...await at(100,100));await delay();
  check('TITLE-Akser','3D-markering ved perspektiv',true,(await mode()).includes('3D'));
  await menu('Effect','Perspective','Center');await dot(145,97);await delay();
  check('PER-Center','Nytt senter ved valgt punkt',{x:145,y:97},(await state()).perspectiveCenter);
 }else if(id===72){
  await frames(3);await p.evaluate(()=>ImageFile.setFps(4));await key('Shift+1');await key('6');
  await p.waitForFunction(()=>ImageFile.getActiveFrameIndex()===2);
  await p.waitForFunction(()=>ImageFile.getActiveFrameIndex()===1);
  await key('Space');check('CTRL-Ping-pong','3 → 2 etter vending',2,await frame());
 }else if(id===73){
  await key('Shift+r');await drag(30,30,39,39);await key('b');await drag(30,30,39,39);
  await menu('Color','Palette','Mixer');await cell(2);await cmd('Delete');await cell(2);await ok();
  const changed=await pal(2);await menu('Color','Palette','Use Brush Palette');await delay();
  check('SET-Use_Brush_Palette','Penselen gjenoppretter rødt register',[black,red],[changed,await pal(2)]);
 }else if(id===74){
  const left=()=>p.locator('.container').first().evaluate(n=>n.getBoundingClientRect().left);
  const a=await left();await key('Control+ArrowRight');
  check('KEY-Ctrl+piler_flytter_skjerm','Flytt hele arbeidsflaten én piksel',1,(await left())-a);
  await key('Control+ArrowLeft');await key('j');await delay();
  const spare=!!(await state()).spare;
  await menu('Picture','Spare','Delete This Page');await cmd('Delete');await delay();
  check('MEM-Frigi_side','Reservesiden frigjøres ved sletting',[true,false],[spare,!!(await state()).spare]);
  await dot(32,32);await brush();const exists=!!(await state()).brush;
  await menu('Extras','Tools','Free');
  check('MEM-Frigi_pensel','Fjern pensel og tilbakestill størrelse',[true,false,[1,1]],[exists,!!(await state()).brush,await crop()]);
 }else if(id===75){
  await key('r');await p.keyboard.down('Shift');await drag(30,30,70,50);await p.keyboard.up('Shift');
  const bounds=()=>p.evaluate(()=>{const c=ImageFile.getCanvas(),d=c.getContext('2d').getImageData(0,0,320,256).data,x=[],y=[];
   for(let i=0;i<d.length;i+=4)if(d[i]){x.push(i/4%320);y.push(Math.floor(i/1280))}
   return [Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y),x.length]});
  const [w,h,n]=await bounds();
  check('TOUR-Lag_et_kvadrat_med_Shift','Ulik dralengde gir like sider',true,w===h&&w>10);
  await click('Airbrush');await drag(80,90,160,90);await delay();
  const [,,m]=await bounds();
  check('TOOLS-Spray','Spray legger flere piksler på lerretet',true,m>n);
  await key('t');await dot(180,150);await p.getByLabel('Canvas text').waitFor();
  await p.keyboard.insertText('Test');await click('Dot');await delay();
  check('TOOLS-Tekst','Avslutt tekst med verktøybytte og mål nye piksler',true,(await bounds())[2]>m);
 }else if(id===76){
  await dot(10,10);await click('Color 5');await menu('Color','Palette','Mixer');
  await cmd('Pick');await p.mouse.click(...await at(10,10),{button:'right'});await ok();
  const pair=()=>p.evaluate(()=>[Palette.getDrawColorIndex(),Palette.getBackColorIndex()]);
  check('MIX-Pick_høyre','Høyreklikk på rødt setter bakgrunn og beholder forgrunn',[5,2],await pair());
  await menu('Extras','Color tools','Swap');check('TOUR-Bytt_forgrunn_og_bakgrunn','Swap veksler fargene',[2,5],await pair());
 }else if(id===77){
  await menu('Color','Ranges');await cmd('Clear');const bar=await dialog.locator('.rangeBar').boundingBox();
  for(const [i,x] of [[2,2],[5,bar.width-2]]){await cell(i);await p.mouse.click(bar.x+x,bar.y+6)}
  const shown=()=>dialog.locator('.rangePreview').first().isVisible();
  await cmd('Show');const hidden=await shown();await cmd('Show');
  check('RANGE-Show','Forhåndsvisning av og på',[false,true],[hidden,await shown()]);
  const slider=field('Range');await slider.click({position:{x:10,y:5}});await slider.fill('2');
  await cmd('Undo');await ok();
  const ranges=()=>p.evaluate(()=>ImageFile.getCurrentFile().colorRange.map(r=>r.stops?.map(s=>s.index)));
  const seq=await ranges();
  check('RANGE-Kopier_via_områdeskifte_og_Undo','Område 2 får begge stoppene fra område 1',[[2,5],[2,5]],seq.slice(0,2));
  await menu('Color','Ranges');await field('Range').fill('2');await cmd('Clear');
  const r=await dialog.locator('.rangeBar').boundingBox();
  for(const [i,x] of [[5,2],[7,r.width-2]]){await cell(i);await p.mouse.click(r.x+x,r.y+6)}await ok();
  check('RANGE-Overlappende_områder','Felles register 5 beholdes i begge områder',[[2,5],[5,7]],(await ranges()).slice(0,2));
 }else if(id===78){
  await dot(40,40);await p.evaluate(()=>{const open=window.open;window.open=(...args)=>{const w=open(...args);w.print=()=>window.printed=w.document.images[0].naturalWidth;return w}});
  await menu('Picture','Print');await cmd('Print');await p.waitForFunction(()=>window.printed>0);
  check('PAGE-Skriv_ut','Utskriftsvindu mottar ferdig raster før systemdialog',true,await p.evaluate(()=>window.printed>0));
 }else if(id===79){
  await frames(3);await p.evaluate(()=>{ImageFile.setFps(5);const raf=window.requestAnimationFrame.bind(window);
   window.requestAnimationFrame=fn=>{if(!window.stepping)return raf(fn);window.nextTick=fn;return -1}});
  await menu('Extras','Animation Player');await cmd('Stop');
  const pos=()=>dialog.locator('span').filter({hasText:/^\d+\/\d+$/}).textContent();
  await p.evaluate(()=>{window.time=performance.now();performance.now=()=>window.time});
  const advance=n=>p.evaluate(n=>{window.stepping=true;window.nextTick(window.time+=n);window.stepping=false},n);
  await dialog.evaluate(d=>{window.stepping=true;d.dispatchEvent(new KeyboardEvent('keydown',{key:'4'}));window.stepping=false});await key('ArrowLeft');await advance(210);const slow=await pos();await advance(45);
  check('PLAYER-Tregere','5 fps ved 80 % skifter etter 250 ms',['1/3','2/3'],[slow,await pos()]);
  await key('ArrowRight');await key('ArrowRight');await advance(165);
  check('PLAYER-Raskere','125 % rekker ny ramme på 165 ms','3/3',await pos());
 }else if(id===80){
  await format('Colors','HAM6');
  const pref=()=>p.evaluate(()=>localStorage['tp.fastAdjust']);
  await menu('Prefs','FastAdjust');await key('Escape');const off=await pref();await menu('Prefs','FastAdjust');await key('Escape');
  check('PREF-FastAdjust','Lagre begge HAM6-innstillingene',['0','1'],[off,await pref()]);
  await click('Color 2');await dot(20,20);await menu('Color','Recompute');await delay();
  check('HAM-Recompute','Registerrødt bevares ved ny HAM-beregning',await pal(2),await rgb(20,20));

 }else if(id===81||id===82){
  await key('Shift+r');await drag(30,30,49,39);await brush();await frames(3);await key('Shift+1');
  await menu('Anim','Move');await fill('Frames',3);await cmd('Draw path');await drag(100,100,180,100);
  await dialog.getByLabel('Start X').waitFor();
  const action=id===81?'Trails':'Fill';await dialog.getByRole('button',{name:action,exact:true}).click();await delay(650);
  const color=async(i,x,y)=>p.evaluate(([i,x,y])=>[...ImageFile.getCanvas(i).getContext('2d').getImageData(x,y,1,1).data.slice(0,3)],[i,x,y]);
  if(id===81){
   check('ANIM-Tegn_langs_bane','Dratt linje gir tre posisjoner med 40 piksler mellom',[red,red,red],await Promise.all([0,1,2].map(i=>color(i,100+40*i,100))));
   check('MOVE-Trails','Siste ramme beholder begge tidligere avtrykk',[red,red],[await color(2,100,100),await color(2,140,100)]);
  }else check('MOVE-Fill','Flislegging når utenfor opprinnelig pensel i to rammer',[red,red],[await color(0,15,20),await color(2,300,190)]);
 }else if(id===83){
  await menu('Color','Ranges');await cmd('Clear');const bar=await dialog.locator('.rangeBar').boundingBox();
  for(const [i,x] of [[2,2],[5,bar.width-2]]){await cell(i);await p.mouse.click(bar.x+x,bar.y+6)}
  await ok();
  const paint=async(x,pattern,n)=>{
   await key('Shift+f');await choose('Type','Horizontal');await dialog.locator('select[aria-label=Pattern]').selectOption({label:pattern});await fill('Dither',n);await ok();
   await key('Shift+r');await drag(x,40,x+60,100);
   return p.evaluate(x=>{const d=ImageFile.getCanvas().getContext('2d').getImageData(x,40,61,61).data;
    return new Set(Array.from({length:61},(_,i)=>d.slice(i*244,(i+1)*244).join())).size},x);
  };
  const a=await paint(20,'Ordered',0),b=await paint(110,'Ordered',90);
  check('FILL-Dither','Ordnet rastrering veksler mellom to radmønstre',[1,2],[a,b]);
  const c=await paint(200,'Random',90);
  check('FILL-Random','Tilfeldig rastrering gir mer enn 20 ulike rader',true,c>20);
 }else if(id===84){
  await click('Color 0');await key('Shift+r');await drag(20,20,160,75);await click('Color 1');await key('v');await menu('Effect','AntiAlias','Low');await drag(30,30,150,60);
  const shades=await p.evaluate(()=>{const d=ImageFile.getCanvas().getContext('2d').getImageData(25,25,130,45).data;
   return new Set(Array.from({length:d.length/4},(_,i)=>d[i*4])).size});
  check('EFFECT-AntiAlias_Low','Skrå hvit linje får mellomtoner på svart',true,shades>2);
  await click('Color 2');await key('s');await dot(30,100);
  await p.evaluate(()=>{const ctx=ImageFile.getActiveContext();ctx.fillStyle='#ff0101';ctx.fillRect(30,100,1,1)});
  await menu('Color','Remap Picture');await delay();
  check('SET-Remap_Picture','Nær rødfarge erstattes av palettens røde register',red,await rgb(30,100));
 }else if(id===85){
  await dot(32,32);await brush();await key('Enter');await p.mouse.move(...await at(150,100));await key('g');await delay();
  check('PER-Legg_perspektivplan','Legg plan ved markør i forhold til skjermsenter',[-10,-28,0],(await state()).gridOrigin);
  await menu('Effect','Perspective','Center');await dot(160,75);await delay();
  check('PER-Flytt_horisont','Endre høyden på perspektivsenteret til 75',75,(await state()).perspectiveCenter?.y);
 }else if(id===86){
  await key('Shift+r');await drag(30,30,50,50);await delay(1800);
  await p.reload();await p.waitForFunction(()=>document.querySelector('.status')?.dataset.build);await delay(850);
  check('START-Åpne_bilde_ved_oppstart','Åpne lokalt lagret motiv ved ny PWA-start',[red,black],[await rgb(35,35),await rgb(60,60)]);

 }else if(id===87){
  await frames(2);await dot(40,40);
  await p.evaluate(()=>{ImageFile.createExportFrameSnapshot=()=>null;window.alert=msg=>window.warned=msg});
  await menu('Picture','Save');await cmd('Numbered IFF');await field('Frames').selectOption('All');await ok();await fill('File prefix','test');await ok();await delay();
  check('MEM-Varsel_ved_minnemangel','Simulert avslag på eksportminne varsler og beholder tegningen',['Not enough memory',red],[await p.evaluate(()=>window.warned),await rgb(40,40)]);
 }else if(id===88){
  await dot(40,40);await click('Color 12');await dot(55,55);
  await menu('Color','Ranges');await cmd('Clear');const bar=await dialog.locator('.rangeBar').boundingBox();
  for(const [i,x] of [[2,2],[5,bar.width-2]]){await cell(i);await p.mouse.click(bar.x+x,bar.y+6)}
  await fill('Rate',40);await ok();await delay();await key('Tab');
  let seen=false;
  for(let j=0;j<25&&!seen;j++){await delay(40);seen=(await rgb(40,40)).join()===(await pal(5)).join()}
  const still=await rgb(55,55);await key('Tab');await delay();
  check('RANGE-Tab_sykler_valgte_farger','Rød sykler til grønt og tilbake mens blå står stille',[true,[0,0,255],red],[seen,still,await rgb(40,40)]);
 }else if(id===89){
  await dot(90,90);await key('j');await delay();await frames(3);await key('Shift+1');
  await menu('Effect','LightTable','On / Off');await menu('Effect','LightTable','Spare');
  const visible=()=>p.locator('.ivLight').first().evaluate(c=>c.getContext('2d').getImageData(90,90,1,1).data[3]>0);
  const a=await visible();await dot(30,30);await key('2');await delay();
  check('ANIM-Legg_bakgrunn_med_LightTable','Reservesiden følger neste ramme uten å tegnes inn',[true,true,black],[a,await visible(),await rgb(90,90)]);
 }else if(id===90){
  await format('Colors','HAM6');
  await menu('Extras','Color tools','HAM6 color');await fill('Red',8);await fill('Green',7);await fill('Blue',3);await ok();
  const preview=async y=>{
   await key('Shift+r');await p.mouse.move(...await at(35,y));await p.mouse.down();await p.mouse.move(...await at(65,y+20));await delay();
   const c=await p.locator('.left .ivPreview').last().evaluate((c,y)=>[...c.getContext('2d').getImageData(35,y+4,1,1).data.slice(0,3)],y);
   await p.mouse.up();await delay();return [c,await rgb(35,y+4),await rgb(40,y+4)];
  };
  const on=await preview(50);await menu('Prefs','FastAdjust');await key('Escape');const off=await preview(100);
  const target=[136,119,51];
  check('HAM-FastAdjust_på','Forhåndsvis direktefarge før HAM-tilpasning',target,on[0]);
  check('HAM-FastAdjust_av','Forhåndsvis den tilpassede startpikselen',[on[1],true],[off[0],off[0].join()!==target.join()]);
  check('HAM-Reduser_fargestriper','Fargeovergangen når målet innen seks piksler',[target,target],[on[2],off[2]]);
 }else if(id===91){
  await frames(2);await p.evaluate(()=>{
   for(let i=0;i<2;i++){
    ImageFile.activateFrame(i);const c=ImageFile.getActiveContext();c.fillStyle=i?'#0101ff':'#ff0101';c.fillRect(30,30,16,16);
    ImageFile.getActiveLayer().update();EventBus.trigger(EVENT.layerContentChanged,{commit:true});
   }ImageFile.activateFrame(0);
  });
  await menu('Anim','AnimBrush','Pick up');await fill('Count',2);await ok();await drag(30,30,45,45);await delay();
  const colors=()=>p.evaluate(()=>Promise.all(ImageFile.getCurrentFile().classic.brush.frames.map(async url=>{
   const im=new Image();im.src=url;await im.decode();const ctx=document.createElement('canvas').getContext('2d');ctx.drawImage(im,0,0);return [...ctx.getImageData(4,4,1,1).data.slice(0,3)];
  })));
  const before=await colors();await menu('Color','Brush','Remap');await delay();
  check('SET-Remap_AnimBrush','Begge penselrammene får nærmeste palettfarge',[[[255,1,1],[1,1,255]],[red,[0,0,255]]],[before,await colors()]);

 }
 return out;
}