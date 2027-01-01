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
 if(id===47){
  await key('Shift+r');await drag(30,30,49,49);await key('b');await drag(30,30,49,49);
  await key('Alt+n');await delay();
  check('KEY-Alt+N_kopier','Alt+N tar kopi av aktiv pensel',true,!!(await state()).spareBrush);
  await key('b');await drag(30,30,41,41);await menu('Brush','Spare','Swap');await delay();
  check('BRUSH-Spare_Swap','Reservepensel gjenoppretter bredde 20',[20,20],await crop());
  await menu('Brush','Spare','Copy');await delay();
  await key('b');await drag(30,30,39,39);await key('Alt+b');await delay();
  check('BRUSH-Spare_Copy','Menyvalg Copy beholder pensel etter ny innhenting',[20,20],await crop());
  await key('Alt+z');await drag(90,90,120,84);
  check('BRUSH-Place_utenfor','Plasser håndtak utenfor bildet',{x:30,y:-6},(await state()).brush.handle);
  await key('Alt+m');check('KEY-Alt+M_overgang','Metamorphosis åpner rammevalg',true,await field('Frames').isVisible());
 }else if(id===48){
  await key('k');await key('0');await delay();
  check('BR-Skjul_verktøykasse','K 0 skjuler panelet',true,await p.evaluate(()=>document.body.classList.contains('noBox')));
  await key('k');await key('0');await delay();
  await frames(6);await menu('Anim','Control','Go to frame');await fill('Frame',4);await ok();await delay();
  check('CTRL-Go_to','Velg fjerde ramme',4,await frame());
  await key('1');await delay();const footer=p.locator('footer.iv');
  if(!await footer.isVisible())await key('Alt+a');
  await footer.locator('[aria-label="Go to frame"]').click();
  check('CTRL-Gjenta_Go_to','Gjenta etter forrige ramme',4,await frame());
  await key('Alt+a');await delay();const hidden=!await footer.isVisible();await key('Alt+a');await delay();
  check('KEY-Alt+A_kontrollpanel','Skjul og gjenåpne transportknappene',[true,true],[hidden,await footer.isVisible()]);
  await menu('Anim','Control','Set Range');await choose('Frames','Range');await fill('First',2);await fill('Last',4);await ok();
  await menu('Anim','Control','Set Range');check('CTRL-Set_Range','Gjenåpne området 2–4',['2','4'],await Promise.all(['First','Last'].map(n=>field(n).inputValue())));
 }else if(id===49){
  await click('Color 2');await key('s');await dot(35,35);
  await menu('Effect','Stencil','Make');await cmd('Clear');await dot(35,35);await cmd('Make');
  check('MASK-Klikk_i_bilde','Velg en rød piksel i tegningen',[2],(await state()).stencil.selected);
  await menu('Effect','Stencil','Make');await cmd('Clear');await click('Color 5');await cmd('Make');
  check('MASK-Klikk_i_verktøypalett','Velg indeks 5 fra sidepanelet',[5],(await state()).stencil.selected);
  await menu('Effect','Stencil','Show');await delay(100);
  check('TITLE-s','Liten s ved visning av stensil',true,(await mode()).split(' ').includes('s'));
  await key('Escape');await frames(2);await key('2');await delay();
  check('MASK-Automatisk_ny_maske_ved_rammeskift','Følg aktiv ramme',(await frame())-1,(await state()).stencil.frame);
 }else if(id===50){
  await key('p');await cell(2);await cmd('Delete');await cell(5);
  check('MIX-Delete_intervall','Begge endepunkter og mellomfarger slettet',[black,black,black,black],await Promise.all([2,3,4,5].map(pal)));
  await cmd('Cancel');
  await menu('Color','Ranges');await cmd('Clear');const r=await dialog.locator('.rangeBar').boundingBox();
  await cell(2);await p.mouse.click(r.x+20,r.y+6);const stop=dialog.locator('.rangeBar button').first();
  const x=(await stop.boundingBox()).x;await stop.click();await p.mouse.click(r.x+r.width-20,r.y+6);
  check('RANGE-Flytt_farge','Flytt stopp fra venstre til høyre',true,(await stop.boundingBox()).x-x>r.width/2);
  await cell(5);await p.mouse.click(r.x+15,r.y+6);await fill('Rate',25);await ok();
  const cycling=()=>p.evaluate(()=>!!Palette.isCycling());
  await delay();if(await cycling()){await key('Tab');await delay()}
  await key('Tab');await delay();const on=await cycling();await key('Tab');await delay();
  check('KEY-Tab_sykler','Slå sykling på og av',[true,false],[on,await cycling()]);
 }else if(id===51){
  await frames(3);await p.evaluate(()=>ImageFile.setFps(5));await menu('Extras','Animation Player');
  const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=9;c.height=7;return c.toDataURL().split(',')[1]});
  const chooseFiles=p.waitForEvent('filechooser');await cmd('Load');
  await (await chooseFiles).setFiles([{name:'show.txt',mimeType:'text/plain',buffer:Buffer.from('a.png\nb.png 2\nc.png 3 loops')},...['a','b','c'].map(n=>({name:n+'.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')}))]);
  const list=field('Playlist');
  await list.locator('option').first().waitFor({state:'attached'});
  await p.waitForFunction(()=>document.querySelector('[aria-label=Playlist]')?.options.length===3);
  check('PLAYER-Load','PNG med egne dimensjoner',[9,7],await dialog.locator('canvas').evaluate(c=>[c.width,c.height]));
  check('PLAYER-Vent_på_klikk','Første bilde venter på klikk',['Wait',true],[await field('Advance').inputValue(),await field('Duration').isDisabled()]);
  await dialog.locator('canvas').click();await delay();
  check('PLAYER-Skript_sekunder','Neste fil følger skriptet',['Seconds','2'],[await field('Advance').inputValue(),await field('Duration').inputValue()]);
  await dialog.locator('canvas').click();await delay();
  check('PLAYER-Skript_repetisjoner','Tredje fil følger skriptet',['Loops','3'],[await field('Advance').inputValue(),await field('Duration').inputValue()]);
 }else if(id===52){
  await key('Shift+r');await drag(30,30,49,39);await brush();await frames(5);await key('Shift+1');
  await menu('Anim','Move');
  for(const [n,v] of [['Frames',5],['Start X',100],['Start Y',100],['Move X',40],['X angle',12],['Y angle',16],['Z angle',24],['Ease-In frames',1],['Ease-Out frames',2]])await fill(n,v);
  await choose('Rotate axes','Brush');await choose('Cyclic','On');await cmd('Draw');await delay(650);
  const {motion,move}=await state();
  for(const [k,name] of [['xAngle','X'],['yAngle','Y'],['angle','Z']]){
   check('MOVE-Roter_'+name,'Lagre '+name+'-vinkelen i fullført bevegelse og kontroller sluttransformasjon',[{X:12,Y:16,Z:24}[name],true],[Number(move[k]),!!motion.end.matrix]);
  }
  check('MOVE-Brush-akser','Penselakser i gjennomført bevegelse','Brush',move.rotate);
  check('MOVE-Syklus','Syklisk bevegelse har endepunkt etter siste ramme',['On',140],[move.cyclic,motion.end.x]);
  check('MOVE-Ease_In','Bremselengde i bevegelse',1,+move.decel);
  check('MOVE-Ease_Out','Akselerasjonslengde i bevegelse',2,+move.accel);
  await menu('Anim','Move');check('MOVE-Kjede_bevegelser','Neste Start X er forrige endepunkt',140,+await field('Start X').inputValue());
 }else if(id===53){
  await key('Shift+r');await drag(30,30,49,39);await brush();await key('Enter');await menu('Effect','Perspective','Settings');
  await fill('Pivot X',2);await fill('Pivot Y',3);await fill('Z angle',30);await choose('Tile','On');await ok();
  const t=(await state()).brush.transform;
  check('PER-Rotasjon_rundt_håndtak','Transformasjon med forskjøvet dreiepunkt',[2,3,30],[t.px,t.py,t.angle]);
  check('PER-Tile','Flis gjentas med sidens mål',[320,256],[t.tileWidth,t.tileHeight]);
  await menu('Effect','Perspective','Settings');await fill('Grid X',4);await fill('Grid Y',4);await cmd('From Brush');
  check('PER-From_Brush','Hent rutenett fra pensel',['20','10','10'],await Promise.all(['Grid X','Grid Y','Grid Z'].map(n=>field(n).inputValue())));
 }else if(id===54){
  await menu('Picture','Page Size');await fill('Width',400);await fill('Height',300);await ok();await delay();
  const size=()=>p.evaluate(()=>[ImageFile.getCurrentFile().width,ImageFile.getCurrentFile().height]);
  check('PAGE-Page_Size','Endre til 400 × 300',[400,300],await size());
  await menu('Picture','Screen Format');await choose('Resolution','Med-Res');await choose('Page Size','Keep current');await ok();await delay(500);
  check('PAGE-Keep_Same','Behold sidemål ved ny oppløsning',[400,300],await size());
 }else if(id===55){
  await click('Symmetry','right');await cmd('Place');await dot(100,90);await key('s');await dot(110,90);
  check('DIALOG-Place','Speil rundt nytt sentrum 100,90',red,await rgb(90,90));
  await click('Symmetry');await click('Grid','right');await cmd('Adjust');await drag(20,20,31,33);await click('Grid','right');
  check('DIALOG-Adjust','Dra for å definere rutenett',['11','13'],await Promise.all(['Width','Height'].map(n=>field(n).inputValue())));
 }else if(id===56){
  await key('d');await drag(30,30,80,30);check('SHAPE-Frihånd-Åpen','Åpen strek farger midten',red,await rgb(55,30));
  
  for(const [n,button] of [['Frihånd','Freehand'],['Polygon','Polygon']]){
   const b=p.locator('aside [aria-label="'+button+'"]'),r=await b.boundingBox();
   const draw=async(y,btn='left',cancel=false)=>{
    if(n==='Polygon'){
     for(const [x,dy] of [[60,0],[100,0],[100,30],[60,30]])await p.mouse.click(...await at(x,y+dy),{button:btn});
     if(y===190)await dot(60,y);else await key(cancel?'Escape':'Space');
    }else{
     await p.mouse.move(...await at(60,y));await p.mouse.down({button:btn});
     for(const [x,dy] of [[100,0],[100,30],[60,30],[60,0]])await p.mouse.move(...await at(x,y+dy),{steps:5});
     if(cancel)await key('Escape');await p.mouse.up({button:btn});
    }
   };
   if(n==='Polygon'){
    await b.click({position:{x:3,y:3}});await draw(190);
    check('SHAPE-Polygon-Åpen','Kant og tomt senter',[red,black],[await rgb(80,190),await rgb(80,205)]);
   }
   await b.click({position:{x:r.width-6,y:r.height-6}});
   const y=n==='Polygon'?120:60;
   await draw(y);check('SHAPE-'+n+'-Fylt','Fylt senter',red,await rgb(80,y+15));
   await draw(y,'right');check('SHAPE-'+n+'-Høyre_knapp','Høyre knapp sletter fyll',black,await rgb(80,y+15));
   await draw(y,'left',true);check('SHAPE-'+n+'-Avbryt','Avbrutt fyll',black,await rgb(80,y+15));
  }
 }else if(id===57){
  await dot(90,90);await key('j');await delay();await frames(4);
  await p.evaluate(()=>{
   for(let i=0;i<4;i++){
    ImageFile.activateFrame(i);
    const c=ImageFile.getActiveContext();c.fillStyle='red';c.fillRect(20+20*i,20,2,2);
    ImageFile.getActiveLayer().update();EventBus.trigger(EVENT.layerContentChanged,{commit:true});
   }
   ImageFile.activateFrame(2);
  });
  const lt=async label=>{await menu('Effect','LightTable',label);await delay()};
  const sample=(x,y=20)=>p.locator('.ivLight').first().evaluate((c,[x,y])=>c.getContext('2d').getImageData(x,y,1,1).data[3],[x,y]);
  await lt('On / Off');check('EFFECT-Previous','Forrige ramme er synlig og dempet',true,await sample(40)>0);
  const before=await sample(40);await lt('Dim');check('EFFECT-Dim','Dim av gir full alfa',[true,255],[before<255,await sample(40)]);
  for(const [label,x] of [['Two Back',20],['Next',80],['Spare',90]]){
   const y=x===90?90:20,start=await sample(x,y);await lt(label);
   check('EFFECT-'+(x===20?'LightTable_Two_Back':label),'Vis '+label+' og kontroller piksel før og etter',[0,255],[start,await sample(x,y)]);
  }
 }else if(id===58){
  await key('m');await delay();await key('d');
  const panel=p.locator('.right .maincanvas');
  const width=async()=>Math.round((await panel.boundingBox()).width);
  const w=await width();await click('Zoom');await delay();const enlarged=await width();
  check('DIALOG-Zoom_inn','Venstreklikk øker bredden',true,enlarged>w);
  await click('Zoom','right');await delay();check('DIALOG-Zoom_ut','Høyreklikk returnerer til opprinnelig bredde',w,await width());
  await key('m');await delay();
  await click('Grid','right');await dialog.locator('h2').hover();await delay(100);
  const x=(await dialog.boundingBox()).x;await key('Control+ArrowRight');
  check('KEY-Ctrl+piler_flytter_dialog','Flytt åpen Grid-dialog til høyre',8,(await dialog.boundingBox()).x-x);
  await key('Escape');
  await menu('Prefs','Coords');await key('Escape');await p.mouse.move(...await at(50,60));await delay();
  const read=()=>p.locator('.ivReadout').textContent();
  const a=await read();await menu('Prefs','OriginUL');await key('Escape');await p.mouse.move(...await at(50,60));await delay();
  check('PREF-Coords','Koordinatvisning viser x=50',true,a.includes('50'));
  check('PREF-OriginUL','Bytte origo speiler Y',true,[a,await read()].some(v=>v.includes('195'))&&[a,await read()].some(v=>v.includes('60')));
 }else if(id===59){
  await key('Shift+r');await drag(30,30,49,39);await brush();
  for(const [group,label,k,value] of [['Rotate','Any Angle','angle',45],['Rotate','Shear','skew',8],['Bend','Bend vertical','by',8]]){
   await menu('Brush',group,label);await drag(70,70,78,78);
   check('BRUSH-'+label.replace(' ','_'),'Dra 8 piksler ned og til høyre',value,(await state()).brush.transform[k]);
  }
  await key('s');await click('Brush 1');await dot(65,55);
  await menu('Picture','Flip','Horiz');await delay();const a=await rgb(254,55);
  await key('a');await delay();
  check('KEY-A_gjentar','Gjenta vannrett speiling',[red,red],[a,await rgb(65,55)]);
  await menu('Effect','Background','Fix');await dot(60,60);await menu('Effect','Background','Lock FG');
  check('EFFECT-Lock_FG','Endret forgrunn lagres som maske',true,(await state()).stencil?.foreground);
 }else if(id===60){
  await click('Color 2');await dot(50,50);await click('Color 5','right');
  await menu('Color','Exchange BG/FG');await delay();
  check('SET-Bytt_BG_og_FG','Eksisterende forgrunn blir bakgrunn',await pal(5),await rgb(50,50));
  await menu('Color','BG to FG');await delay();
  check('SET-BG_til_FG','Bakgrunnsfargen endres til forgrunn',red,await rgb(50,50));
  await menu('Effect','Stencil','Make');await cmd('Clear');await cell(2);await cmd('Make');
  await key('b');await drag(48,48,52,52);
  check('MASK-Penselopptak_utelater_masken','Beskyttet rød piksel utelates ved opptak',0,await p.evaluate(()=>Brush.mask().getContext('2d').getImageData(2,2,1,1).data[3]));
 }
 return out;
}