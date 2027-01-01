// Exercise related actions in order so that state leaks and interactions are visible.
export async function scenarios({p,at,click,key,dialog,delay,menu,cmd,cell,frames,choose,ok,dot,pixel,format},id){
 const result=[];
 const group=['Mixer','Ranges','Effect','Brush','Anim','Screen Format','Mode','Fill Type','Stencil','HAM','Verktøy','Spare'][id-18];
 const pages=['243–248','240–243','255–258','223–227','237–240','218–222','227–230','191–195','252–255','219–221','185–206','215–216'][id-18];
 const test=(tag,steps,expected,actual)=>result.push({id:'FLOW-'+id+'-'+tag,pages,area:group,steps,expected,actual,pass:JSON.stringify(expected)===JSON.stringify(actual)});
 const field=n=>dialog.getByLabel(n,{exact:true});
 const mode=()=>p.locator('header .mode').textContent();
 const pal=i=>p.evaluate(i=>Palette.get()[i],i);
 const draw=async(x,y,a,b)=>{await p.mouse.move(...await at(x,y));await p.mouse.down();await p.mouse.move(...await at(a,b),{steps:5});await p.mouse.up()};
 const red=[255,0,0],black=[0,0,0];
 const rgb=async(x,y)=>(await pixel(x,y)).slice(0,3);
 if(id===18){
  await dot(30,30);const orig=await pal(5);await key('p');
  await cell(2);await cmd('Copy');await cell(5);
  test('copy','Kopier 2 til 5',red,await pal(5));
  await cmd('Undo');test('undo','Angre kopiering',orig,await pal(5));
  await cell(2);await cmd('Ex');await cell(5);
  test('ex','Bytt 2 og 5, les piksel 30,30',orig,await rgb(30,30));
  await cmd('Revert');test('revert','Revert gjenoppretter pikselen',red,await rgb(30,30));
  await cmd('RGB / HSV');
  test('hsv','HSV øvre grenser',[360,100,100],await dialog.locator('input[type=range]').evaluateAll(xs=>xs.map(x=>+x.max)));
  await cmd('RGB / HSV');await cell(2);await cmd('Copy');await dialog.locator('.pad').click();
  test('pad','Kopier til blandefeltet',red,await dialog.locator('.pad').evaluate(c=>[...c.getContext('2d').getImageData(2,2,1,1).data.slice(0,3)]));
  await cmd('Cancel');test('cancel','Avbryt beholder paletten',orig,await pal(5));
 }else if(id===19){
  await menu('Color','Ranges');
  for(const [label,max] of [['Range',8],['Rate',63]])test(label,'Øvre grense '+label,max,+await field(label).getAttribute('max'));
  await cmd('Clear');const stops=()=>dialog.locator('.rangeBar button').count();
  test('clear','Fjern alle stopp',0,await stops());
  const bar=dialog.locator('.rangeBar');
  for(const i of [2,5]){await cell(i);await bar.click({position:{x:i*15,y:6}})}
  test('place','Plasser to farger',2,await stops());
  await cmd('Undo');test('undo','Angre siste stopp',1,await stops());
  const prior=await field('Dither').isDisabled();await cmd('Random');
  test('random','Random bytter tilgang til Dither',!prior,await field('Dither').isDisabled());
  for(const label of ['Reverse','Show']){
   const checked=()=>dialog.getByText(label,{exact:true}).evaluate(b=>b.closest('button').classList.contains('checked'));
   const old=await checked();await cmd(label);test(label,label+' endrer avkrysning',!old,await checked());
  }
 }else if(id===20){
  for(const [name,item,flag] of [['AntiAlias','Low','a'],['AntiAlias','High','A'],['AntiAlias','None',''],['Process','Tint','P'],['Process','Hue','P'],['Process','Value','P'],['Process','None',''],['Background','Fix','B'],['Background','Free background','B'],['Translucency','On/Off','T']]){
   await menu('Effect',name,item);
   test(name+item,name+' → '+item+' i tittellinjen',item==='Free background'?'':flag,(await mode()).split(' ').slice(1).join(' '));
  }
 }else if(id===21){
  await dot(30,30);await key('b');await draw(30,30,49,39);await delay();
  const size=()=>p.evaluate(()=>[Brush.mask().width,Brush.mask().height]);
  test('pick','Hent 20 × 10 med B',[20,10],await size());
  test('keep','Venstreopptak beholder originalen',red,await rgb(30,30));
  for(const [label,w,h] of [['Halve',10,5],['Double',20,10],['Double Horiz',40,10],['Double Vert',40,20]]){
   await menu('Brush','Size',label);await delay(100);
   test(label,label+' etter forrige transformasjon',[w,h],await size());
  }
  await menu('Brush','Handle','Corner');test('corner','Corner fra sentrum',{x:39,y:19},await p.evaluate(()=>ImageFile.getCurrentFile().classic.brush.handle));
  await key('Alt+x');test('x','Alt+X flytter til nedre venstre',{x:0,y:19},await p.evaluate(()=>ImageFile.getCurrentFile().classic.brush.handle));
  await key('Alt+s');test('center','Alt+S nullstiller håndtaket',null,await p.evaluate(()=>ImageFile.getCurrentFile().classic.brush.handle));
 }else if(id===22){
  await frames(3);
  const pos=()=>p.evaluate(()=>ImageFile.getActiveFrameIndex()+1);
  test('length','Opprett tre rammer',3,await p.evaluate(()=>ImageFile.getFrameCount()));
  for(const [k,n] of [['Shift+Digit1',1],['2',2],['1',1],['Shift+Digit2',3]]){
   await key(k);test(k,k+' velger ramme',n,await pos());
  }
  await menu('Anim','Control','Set Rate');await field('FPS').fill('17');await ok();
  test('fps','Velg 17 fps',17,await p.evaluate(()=>ImageFile.getFps()));
  await menu('Anim','Frames','Add Frames');await field('Frames').fill('2');await ok();await delay();
  test('add','Legg til to rammer',5,await p.evaluate(()=>ImageFile.getFrameCount()));
  await dot(20,20);
  for(const label of ['Compressed','Expanded']){
   await menu('Anim','Method',label);await delay(350);
   test(label,label+' bevarer aktiv prikk',red,await rgb(20,20));
  }
 }else if(id===23){
  for(const [label,w,h] of [['Med-Res',640,256],['Interlace',320,512],['Hi-Res',640,512],['Lo-Res',320,256],['NTSC',320,200],['PAL',320,256],['Std',352,284],['Max',368,290]]){
   await format(['Std','Max'].includes(label)?'Overscan':['NTSC','PAL'].includes(label)?'Standard':'Resolution',label);
   test(label,label+' med Screen',[w,h],await p.evaluate(()=>[ImageFile.getCurrentFile().width,ImageFile.getCurrentFile().height]));
  }
 }else if(id===24){
  await dot(30,30);await key('b');await draw(30,30,49,39);await delay();
  for(const label of ['Matte','Color','Replc','Smear','Shade','Blend','Cycle','Smooth','Mix','HBrite']){
   if(label==='HBrite')await format('Colors','EHB');
   await menu('Mode',label);
   test(label,'Velg '+label+' og les tittellinjen',label,(await mode()).split(' ')[0]);
  }
 }else if(id===25){
  for(const label of ['Brush','Pattern','Perspective','Wrap','Horizontal','Horizontal Line','Vertical','Line','Shape','Circular','Contours','Highlight','Solid']){
   await key('Shift+f');await choose('Type',label);await ok();
   test(label,'Velg '+label+' og les fyllmarkeringen',label==='Solid'?'Color':'Color '+label,(await mode()).replace(/ 0$/,''));
  }
 }else if(id===26){
  await dot(30,30);await menu('Effect','Stencil','Make');await cmd('Clear');await cell(2);await cmd('Make');
  await click('Color 5');const yellow=await pal(5);
  await dot(30,30);test('locked','Indeks 2 er beskyttet',red,await rgb(30,30));
  await click('Color 2');await dot(40,40);await click('Color 5');await dot(40,40);
  test('new','Ny rød piksel er ubeskyttet',yellow,await rgb(40,40));
  await click('Color 2');await dot(40,40);await menu('Effect','Stencil','Remake');await click('Color 5');await dot(40,40);
  test('remake','Remake beskytter ny piksel',red,await rgb(40,40));
  await menu('Effect','Stencil','Invert');await dot(40,40);
  test('invert','Invert åpner rød piksel',yellow,await rgb(40,40));
  await menu('Effect','Stencil','Free stencil');test('free','Free fjerner beskyttelsen',null,await p.evaluate(()=>ImageFile.getCurrentFile().classic.stencil));
 }else if(id===27){
  await format('Colors','HAM6');
  test('bank','HAM har fargebanker A–P','ABCDEFGHIJKLMNOP',await p.getByLabel('HAM page').evaluate(s=>[...s.options].map(o=>o.label).join('')));
  test('base','16 grunnregistre',16,await p.evaluate(()=>Palette.get().length));
  await menu('Effect','Stencil','Make');
  test('tol','Tolerance fra 0 til 48',[0,48],await field('Tolerance').evaluate(e=>[+e.min,+e.max]));
  test('fine','Fine Tune tilgjengelig',true,await dialog.getByText('Fine Tune',{exact:true}).isEnabled());
 }else if(id===28){
  for(const [label,k] of [['Rectangle','r'],['Circle','c'],['Ellipse','e']]){
   await key('Shift+'+k);await draw(40,40,80,65);
   test(label,'Shift+'+k+' gir fylt form',red,await rgb(50,45));
   await key('Shift+k');await delay(100);test('clr'+label,'Shift+K tømmer formen',black,await rgb(50,45));
  }
  await key('v');await p.mouse.move(...await at(10,10));await p.mouse.down();await p.mouse.move(...await at(100,10));await key('Space');await p.mouse.up();
  test('cancel','Space avbryter pågående linje',black,await rgb(50,10));
 }else if(id===29){
  await dot(20,20);await key('j');await delay();
  test('blank','J til tom side',black,await rgb(20,20));
  await click('Color 5');await dot(40,40);const other=await rgb(40,40);
  await key('j');await delay();
  test('return','J tilbake på hovedsiden',red,await rgb(20,20));
  await menu('Picture','Spare','Merge front');await delay();
  test('front','Gjennomsiktig forside beholder rødt og legger til gul prikk',[red,other],[await rgb(20,20),await rgb(40,40)]);
 }
 return result;
}

