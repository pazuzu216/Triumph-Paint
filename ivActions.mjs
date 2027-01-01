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
 if(id===30){
  await click('Brush 7');await dot(50,50);
  check('TOUR-Velg_pensel_og_tegn','Pensel 7 dekker også nabopikselen',red,await rgb(51,50));
  await click('Brush 1');await key('v');await drag(40,70,80,70);
  check('SPACING-Continuous','Sammenhengende linje har 41 røde piksler',41,await p.evaluate(()=>ImageFile.getCanvas().getContext('2d').getImageData(40,70,41,1).data.filter((v,i)=>i%4===0&&v===255).length));
  await key('Shift+v');await choose('Type','N Total');await fill('N Total',5);await ok();await drag(40,90,80,90);
  check('SPACING-N_Total','Fem avtrykk langs linjen',5,await p.evaluate(()=>ImageFile.getCanvas().getContext('2d').getImageData(40,90,41,1).data.filter((v,i)=>i%4===0&&v===255).length));
  await key('s');await dot(30,30);await brush();
  check('TOOLS-Penselopptak','B fra 30,30 til 49,39',[20,10],await crop());
  await key('Alt+y');check('KEY-Alt+Y_håndtak','Handle i øvre høyre etter Alt+Y fra sentrum',{x:19,y:0},(await state()).brush.handle);
  await key('Alt+z');await drag(60,60,65,67);
  check('KEY-Alt+Z_plasser','Plasser håndtak ved klikk',{x:5,y:7},(await state()).brush.handle);
 }else if(id===31){
  await key('p');await cell(2);
  const before=await pal(2);await cmd('Delete');await cell(2);
  check('MIX-Delete_enkelt','Slett fra og til 2',[red,black],[before,await pal(2)]);
  await cmd('Undo');await cmd('Spread');await cell(6);
  const c=await pal(6),mid=await pal(4);
  check('MIX-Spread','Midtpunkt mellom 2 og 6 innen ett 12-bits nivå',true,mid.every((v,i)=>Math.abs(v-(red[i]+c[i])/2)<=9));
  await cmd('Cancel');
  await menu('Effect','Background','Fix');
  check('TITLE-B','B ved låst bakgrunn',true,/\bB\b/.test(await mode()));
  await menu('Effect','Background','Free background');
  check('EFFECT-Free','Fjern låst bakgrunn',null,(await state()).background);
  await key('Shift+Backquote');await cmd('Clear');await cell(2);await cmd('Make');
  check('MASK-Klikk_i_dialog','Valgte indeks 2 etter Clear',[2],(await state()).stencil.selected);
  check('TITLE-S','S med aktiv maske',true,/\bS\b/.test(await mode()));
  await menu('Effect','Stencil','Free stencil');
  check('MEM-Frigi_stensil','Masken er frigitt',null,(await state()).stencil);
  await key('Shift+Backquote');await cmd('Clear');await cmd('Make');
  check('MASK-Clear','Ingen valgte farger',[],(await state()).stencil.selected);
 }else if(id===32){
  await dot(30,30);await brush();await key('Enter');
  const settings=()=>menu('Effect','Perspective','Settings');
  await settings();
  const inputs=[['X angle',17,'xAngle','Roter_X'],['Y angle',23,'yAngle','Roter_Y'],['Z angle',31,'angle','Roter_Z'],['Depth',12,'z','Flytt_i_dybden'],['Observer',200,'distance','Observer'],['Angle Step',15,'step','Angle_Step']];
  for(const [label,v] of inputs)await fill(label,v);
  await choose('Axes','Brush');await choose('Display','Pos');await ok();
  const pose=(await state()).brush.transform;
  for(const [label,v,k,name] of inputs)check('PER-'+name,'Bruk '+label+' og les aktiv transformasjon',v,pose[k]);
  check('PER-Brush-akser','Penselakser er aktive',true,pose.local);
  await settings();check('PER-Pos','Åpne innstillinger på nytt med Pos','Pos',await field('Display').inputValue());
  await choose('Axes','Screen');await choose('Display','Angle');await ok();
  check('PER-Screen-akser','Bytt til skjermakser',false,(await state()).brush.transform.local);
  await settings();check('PER-Angle','Åpne på nytt med Angle','Angle',await field('Display').inputValue());
  await key('Escape');await key('Shift+Numpad0');await settings();
  check('PER-Reset','Nullstill tre vinkler',[0,0,0],await Promise.all(inputs.slice(0,3).map(async([n])=>Number(await field(n).inputValue()))));
 }else if(id===33){
  await click('Grid','right');await fill('Width',13);await fill('Height',17);await ok();await dot(40,52);
  check('DIALOG-Grid_X','40,52 festes til x=39',red,await rgb(39,51));
  await dot(66,69);check('DIALOG-Grid_Y','66,69 festes til y=68',red,await rgb(65,68));
  await key('g');await click('Symmetry','right');await dialog.locator('select[aria-label=Point]').selectOption('Cyclic');await fill('Order',4);await ok();await dot(180,128);
  check('DIALOG-Cyclic','Kvart omdreining rundt 160,128',red,await rgb(160,148));
  check('DIALOG-Order','Fire avtrykk ved orden 4',[red,red,red,red],await Promise.all([[180,128],[140,128],[160,108],[160,148]].map(a=>rgb(...a))));
  await click('Symmetry','right');await dialog.locator('select[aria-label=Point]').selectOption('Mirror');await fill('Order',1);await ok();await dot(70,30);
  check('DIALOG-Mirror','Speil om x=160',red,await rgb(250,30));
  await click('Symmetry','right');await choose('Symmetry','Tile');await choose('Repeat','Strokes Only');await fill('Tile width',19);await fill('Tile height',23);await ok();await dot(90,60);
  check('DIALOG-Tile_Width','Kopi 19 piksler til høyre',red,await rgb(109,60));
  check('DIALOG-Tile_Height','Kopi 23 piksler ned',red,await rgb(90,83));
 }else if(id===34){
  await frames(3);await p.evaluate(()=>ImageFile.setFps(5));
  await menu('Extras','Animation Player');await cmd('Stop');
  const pos=()=>dialog.locator('span').filter({hasText:/^\d+\/\d+$/}).textContent();
  await p.mouse.click(30,80,{button:'right'});
  check('PLAYER-Meny_øverst_til_venstre','Høyreklikk åpner Animate',true,await dialog.locator('strong').filter({hasText:'Animate'}).isVisible());
  await cmd('Stop');await key('2');check('PLAYER-Neste','2 går frem én ramme','2/3',await pos());
  await key('1');check('PLAYER-Forrige','1 går tilbake','1/3',await pos());
  let about='';p.once('dialog',async d=>{about=d.message();await d.accept()});await cmd('About');
  check('PLAYER-About','About viser spillernavn',true,about.includes('Animation Player'));
  await cmd('Play');await dialog.getByText('2/3',{exact:true}).waitFor();await cmd('Stop');
  check('PLAYER-Play','Avspilling når ramme 2','2/3',await pos());
  await delay(350);check('PLAYER-Stopp','Stopp holder posisjonen','2/3',await pos());
  await key('r');await key('4');await dialog.getByText('1/3',{exact:true}).waitFor();await cmd('Stop');
  check('PLAYER-Reverser','R går fra 2 til 1','1/3',await pos());
  await key('r');await key('6');await dialog.getByText('3/3',{exact:true}).waitFor();await dialog.getByText('2/3',{exact:true}).waitFor();await cmd('Stop');
  check('PLAYER-Ping-pong','Tilbake til 2 etter siste ramme','2/3',await pos());
  await cmd('Quit');check('PLAYER-Quit','Quit lukker avspilleren',0,await dialog.count());
 }else if(id===35){
  for(const [name,k] of [['Rektangel','r'],['Sirkel','c'],['Ellipse','e']]){
   const y={r:40,c:110,e:190}[k];
   await key('Shift+'+k);await drag(60,y,80,y+15);
   const a=await rgb(65,y+4);
   await drag(60,y,80,y+15,'right');
   check('SHAPE-'+name+'-Høyre_knapp','Fyll, visk ut med høyre tast',[red,black],[a,await rgb(65,y+4)]);
   await p.mouse.move(...await at(60,y));await p.mouse.down();await p.mouse.move(...await at(80,y+15));await key('Escape');await p.mouse.up();
   check('SHAPE-'+name+'-Avbryt','Esc under draoperasjon',black,await rgb(65,y+4));
  }
  await key('v');await p.mouse.move(...await at(40,230));await p.mouse.down();await p.mouse.move(...await at(100,230));await key('Escape');await p.mouse.up();
  check('KEY-Esc_avbryter','Avbrutt linje etterlater ingen piksel',black,await rgb(70,230));
  await key('r');await drag(120,50,170,100);check('TOOLS-Rektangel','Rød kant, åpent senter',[red,black],[await rgb(140,50),await rgb(140,70)]);
  await key('f');await dot(140,70);
  check('FILL-Solid','Solid når helt ut til kanten uten å lekke',[red,red,black],[await rgb(121,51),await rgb(169,99),await rgb(171,100)]);
  await click('Undo');await delay();check('TOOLS-Angre','Undo fjerner fyll, beholder kant',[black,red],[await rgb(140,70),await rgb(140,50)]);
 }else if(id===36){
  for(const [effect,label,flag] of [['AntiAlias','Low','a'],['AntiAlias','High','A'],['Process','Tint','P'],['Translucency','On/Off','T']]){
   await menu('Effect',effect,label);
   check('TITLE-'+flag,'Aktiver '+effect+' '+label,true,(await mode()).split(' ').includes(flag));
  }
  await key('Delete');const cursor=()=>p.evaluate(()=>document.body.classList.contains('ivNoArrow'));
  const hidden=await cursor();await key('Delete');
  check('KEY-Delete_peker','Delete to ganger skjuler og viser pekeren',[true,false],[hidden,await cursor()]);
  const bar=p.locator('header.iv');await p.mouse.move(600,400);
  await key('F9');const off=(await bar.boundingBox())?.y>=0&&!await p.locator('body.noBar').count();await key('F9');
  check('KEY-F9_tittellinje','F9 to ganger',[false,true],[off,await bar.isVisible()]);
  await key('Shift+q');await cmd('Quit');await cmd('Resume');
  check('KEY-Shift+Q_avslutter','Shift+Q, Quit og Resume',0,await dialog.count());
 }else if(id===37){
  await dot(30,30);await brush();
  await key('Shift+m');
  check('KEY-Shift+M_Move','Shift+M åpner Move med antall bilder',true,await field('Frames').isVisible());
  for(const [n,v] of [['Frames',3],['Start X',80],['Start Y',90],['Move X',30],['Move Y',12],['Depth',8]])await fill(n,v);
  await cmd('Draw');await delay(500);
  const m=await state();
  check('MOVE-Start_fra_enkeltbilde','Move bevarer dokument på én ramme',1,await count());
  check('MOVE-X','Start 80 pluss 30',110,m.motion?.end.x);
  check('MOVE-Y','Positiv Y går 12 opp fra 90',78,m.motion?.end.y);
  check('MOVE-Z','Dybde pluss 8',8,m.motion?.end.z);
  await menu('Anim','Move');await cmd('Go Back');
  check('MOVE-Go_Back','Go Back gjenoppretter begge koordinater',['80','90'],await Promise.all(['Start X','Start Y'].map(n=>field(n).inputValue())));
  await fill('Move X',46);await cmd('Exit');
  check('MOVE-Exit','Exit lagrer innstilling uten ny ramme',[46,1],[Number((await state()).move.dx),await count()]);
 }else if(id===38){
  await frames(4);await key('Shift+1');await menu('Anim','AnimBrush','Pick up');await fill('Count',4);await ok();await drag(30,30,45,45);await delay();
  const settings=()=>menu('Anim','AnimBrush','Settings');
  await settings();await fill('Duration',9);await fill('Current',3);await ok();
  await settings();check('ANIM-Sett_varighet','Varighet etter ny åpning','9',await field('Duration').inputValue());
  check('ANIM-Velg_startcelle','Aktiv celle etter ny åpning','3',await field('Current').inputValue());
  await cmd('Cancel');await key('7');await settings();
  check('ANIM-Forrige_celle','7 går fra 3 til 2','2',await field('Current').inputValue());
  await cmd('Cancel');await key('8');await settings();
  check('ANIM-Neste_celle','8 går fra 2 til 3','3',await field('Current').inputValue());
  check('ANIM-Velg_antall','Fire innhentede celler','4',await field('Current').getAttribute('max'));
  for(const [label,name] of [['Reverse','tilbake'],['Forward','frem']]){
   await choose('Direction',label);await ok();await settings();
   check('ANIM-Retning_'+name,'Lagre og åpne retning på nytt',label,await field('Direction').inputValue());
  }
 }else if(id===39){
  await dot(30,30);await brush();
  const sample=(x,y)=>p.evaluate(([x,y])=>[...Brush.mask().getContext('2d').getImageData(x,y,1,1).data.slice(0,3)],[x,y]);
  await menu('Brush','Flip','Flip X');check('BRUSH-Flip_X','Rød piksel til høyre topp',red,await sample(19,0));
  await menu('Brush','Flip','Flip Y');check('BRUSH-Flip_Y','Rød piksel til høyre bunn',red,await sample(19,9));
  await menu('Brush','Rotate','90 degrees');await delay();
  check('BRUSH-90_degrees','90 grader bytter mål',[10,20],await crop());
  await menu('Brush','Edge','Outline');await delay();
  check('BRUSH-Outline','Kontur utvider penselen i begge retninger',[12,22],await crop());
  const opaque=()=>p.evaluate(()=>{const c=Brush.mask();return c.getContext('2d').getImageData(0,0,c.width,c.height).data.filter((v,i)=>i%4===3&&v>0).length});
  const outlined=await opaque();
  await menu('Brush','Edge','Trim');await delay();
  check('BRUSH-Trim','Trim eroderer konturen rundt ett punkt',[5,1],[outlined,await opaque()]);
 }else if(id===40){
  await key('Shift+r');await drag(25,25,40,40);
  await menu('Picture','Flip','Horiz');await delay();
  check('PAGE-Snu_vannrett','Speil ved bredden 320',[red,black],[await rgb(289,30),await rgb(30,30)]);
  await menu('Picture','Flip','Vert');await delay();
  check('PAGE-Snu_loddrett','Speil ved høyden 256',[red,black],[await rgb(289,225),await rgb(289,30)]);
  await menu('Picture','Spare','Copy page');await delay();
  await key('j');await delay();
  check('PAGE-Kopier_synlig_del_til_reserve','Kopiert motiv på reservesiden',red,await rgb(289,225));
  await dot(90,90);await menu('Picture','Spare','Delete This Page');await cmd('Delete');await delay();
  check('PAGE-Slett_side','Slett den endrede siden og behold originalen',[black,red],[await rgb(90,90),await rgb(289,225)]);
 }else if(id===41){
  await key('p');
  const scroll=()=>dialog.locator('.mixgrid').evaluate(g=>[g.scrollTop,g.children[32].offsetTop-g.children[0].offsetTop,g.scrollHeight-g.clientHeight]);
  await cmd('Down');await delay();let [top,step,limit]=await scroll();
  check('MIX-Rull_én_rad','Down flytter én rad',step,top);
  await cmd('Cancel');await menu('Color','Palette','Arrange');[,step,limit]=await scroll();await dialog.getByText('Down',{exact:true}).click({modifiers:['Shift']});await delay();
  check('MIX-Shift_ruller_fire_rader','Arrange · Shift+Down flytter fire rader, begrenset av slutten',Math.min(limit,step*4),(await scroll())[0]);
  await cmd('Cancel');await menu('Color','Ranges');await cmd('Clear');
  const r=await dialog.locator('.rangeBar').boundingBox();
  for(const [i,x] of [[2,.1],[5,.9]]){await cell(i);await p.mouse.click(r.x+x*r.width,r.y+5)}
  await cmd('Reverse');await cmd('Random');await fill('Dither',30);await fill('Rate',20);await ok();
  const range=()=>p.evaluate(()=>ImageFile.getCurrentFile().colorRange[0]);
  const v=await range();
  check('RANGE-Reverse','Lagre omvendt retning',true,v.reverse);
  check('RANGE-Dither','Lagre ditherstyrke',30,v.dither);
  await menu('Color','Ranges');check('RANGE-Rate','Lagre og åpne Rate 20','20',await field('Rate').inputValue());await ok();
  await key('Alt+r');check('KEY-Alt+R_reverserer','Alt+R snur aktivt område',false,(await range()).reverse);
 }else if(id===42){
  await format('Colors','HAM6');
  const bank=p.getByLabel('HAM page');
  for(const b of ['P','A']){
   await bank.selectOption({label:b});await delay(100);
   check('HAM-Velg_bank_'+b,'Aktiv HAM-bank etter valg',b,await bank.evaluate(s=>s.selectedOptions[0].label));
  }
  await click('Color 2');await dot(60,60);
  check('HAM-Mal_registerfarge','Punkt i HAM6 har valgt registerfarge',await pal(2),await rgb(60,60));
  await menu('Extras','Color tools','HAM6 color');await fill('Red',8);await fill('Green',0);await fill('Blue',0);await ok();await dot(65,60);
  check('HAM-Mal_direktefarge','4-bit rødverdi 8 er 136',[136,0,0],await rgb(65,60));
  for(const t of [48,0]){
   await menu('Effect','Stencil','Make');await cmd('Clear');await fill('Tolerance',t);
   await dialog.locator('.stencilPreview').evaluate(c=>{const b=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent('pointerdown',{clientX:b.x+1,clientY:b.y+1,bubbles:true}))});await cmd('Make');
   check('MASK-HAM_Tolerance_'+t,'Antall valgte farger ved toleranse '+t,t===48?'flere':1,((await state()).stencil.selected.length>1?'flere':(await state()).stencil.selected.length));
  }
 }else if(id===43){
  await key('Shift+r');await drag(30,30,49,39);await brush();await click('Color 5');
  for(const [label,x,expected] of [['Matte',80,red],['Color',130,await pal(5)],['Replc',180,red]]){
   await menu('Mode',label);await dot(x,60);
   check('PAINT-'+label,label+' med rød pensel og gul forgrunn',expected,await rgb(x,60));
  }
  await menu('Mode','Matte');
  await menu('Color','Brush','Change Transparency');await fill('Color (-1 opaque)',2);await ok();
  check('SET-Change_Transparency','Rødt som gjennomsiktig penselfarge',red,(await state()).brush.background);
  await dot(240,60);check('BR-Bytt_gjennomsiktighet','Rød pensel gir ingen røde piksler',black,await rgb(240,60));
 }else if(id===44){
  await click('Text','right');await fill('Pixels',22);
  for(const n of ['Bold','Italic','Underline'])await choose(n,'On');
  await ok();await click('Text','right');
  for(const n of ['Bold','Italic','Underline'])check('DIALOG-'+n,'Lagre og åpne skriftstil '+n,'On',await field(n).inputValue());
  check('DIALOG-Size','Lagre skriftgrad','22',await field('Pixels').inputValue());
 }else if(id===45){
  await menu('Color','Ranges');await cmd('Clear');
  const bar=await dialog.locator('.rangeBar').boundingBox();
  for(const [i,x] of [[2,1],[5,bar.width-2]]){await cell(i);await p.mouse.click(bar.x+x,bar.y+4)}
  await ok();
  for(const [j,type] of ['Horizontal','Vertical','Horizontal Line','Line','Shape','Circular','Contours','Highlight'].entries()){
   await key('Shift+f');await choose('Type',type);await ok();
   const x=15+70*(j%4),y=15+95*Math.floor(j/4);
   await key('Shift+r');await drag(x,y,x+50,y+50);
   if(await p.locator('.left .ivPreview').first().isVisible())await dot(x+25,y+25);
   await delay(120);
   const line=await p.evaluate(([x,y])=>{
    const c=ImageFile.getCanvas().getContext('2d');
    const at=(u,v)=>Array.from(c.getImageData(x+u,y+v,1,1).data.slice(0,3)).join();
    const sample=fn=>new Set(Array.from({length:47},(_,i)=>fn(i+2))).size;
    return [sample(i=>at(i,25)),sample(i=>at(25,i))];
   },[x,y]);
   const expected=type.startsWith('Horizontal')?[true,false]:type==='Vertical'?[false,true]:true;
   check('FILL-'+type.replaceAll(' ','_'),'Mål fargevariasjon langs to akser i fylt rektangel',expected,Array.isArray(expected)?line.map(n=>n>1):Math.max(...line)>1);
  }
 }else if(id===46){
  await key('Shift+r');await drag(25,25,49,49);await click('Color 5');await drag(38,25,49,49);await key('b');await drag(25,25,49,49);
  for(const [j,type] of ['Brush','Pattern','Perspective'].entries()){
   await key('Shift+f');await choose('Type',type);await ok();await key('Shift+r');const x=80+j*65;await drag(x,60,x+49,109);await delay();
   const row=await p.evaluate(x=>{const c=ImageFile.getCanvas().getContext('2d');return Array.from({length:50},(_,i)=>Array.from(c.getImageData(x+i,85,1,1).data.slice(0,3)))},x);
   check('FILL-'+type,'Begge penselfargene overføres til rektangelet',true,[red,await pal(5)].every(col=>row.some(v=>v.join()===col.join())));
  }
 }
 return out;
}
