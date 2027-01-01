// Each probe has a separate page. The file under test is never changed on disk.
export async function gestures({p,at,click,key,dialog,delay,menu}){
 const checks=[];
 function add(id,pages,area,steps,expected,actual){
  checks.push({id,pages,area,steps,expected,actual,pass:JSON.stringify(actual)===JSON.stringify(expected)});
 }
 const rgb=async (x,y)=>p.evaluate(([x,y])=>Array.from(ImageFile.getCanvas().getContext('2d').getImageData(x,y,1,1).data.slice(0,3)),[x,y]);
 const paint=async (a,b,c,d,button='left')=>{
  await p.mouse.move(...await at(a,b));await p.mouse.down({button});
  await p.mouse.move(...await at(c,d),{steps:5});await p.mouse.up({button});
 };
 const red=[255,0,0],black=[0,0,0];
 for(const [name,k] of [['Dot','s'],['Freehand','d'],['Line','v']]){
  await key(k);await paint(35,30,110,30);
  add('LEFT-'+name,'186–190',name,'Venstredrag til 110,30. Les RGB i endepunktet.',red,await rgb(110,30));
  await paint(35,30,110,30,'right');
  add('RIGHT-'+name,'186–190',name,'Høyredrag over samme endepunkt.',black,await rgb(110,30));
 }
 for(const [i,name] of ['Rectangle','Circle','Ellipse'].entries()){
  const x=50+100*i;
  for(const filled of [false,true]){
   const b=p.locator('aside [aria-label="'+name+'"]'),r=await b.boundingBox();
   await b.click({position:filled?{x:r.width-5,y:r.height-5}:{x:4,y:4}});
   await paint(x,80,x+25,100);
   add('BODY-'+name+'-'+Number(filled),'196–199',name,
    (filled?'Nedre':'Øvre')+' halvdel. Dra 25 × 20 og les indre piksel.',filled?red:black,await rgb(x+6,86));
  }
 }
 await key('v');await p.keyboard.down('Shift');await paint(30,150,130,158);await p.keyboard.up('Shift');
 add('LINE-axis','188', 'Line','Hold Shift ved svakt skrånende linje. Les horisontalt endepunkt.',red,await rgb(130,150));
 for(const [name,heading] of Object.entries({Line:'Spacing',Fill:'Fill Type',Text:'Choose Font',Grid:'Gridding|Grid',Symmetry:'Symmetry',Freehand:'Spacing',Curve:'Spacing'})){
  const b=p.locator('aside [aria-label="'+name+'"]');
  await b.click({button:'right',position:{x:4,y:4}});await delay(100);
  const title=await dialog.locator('h2').first().textContent({timeout:500}).catch(()=>null);
  add('OPEN-'+name,'186–205',name,'Høyreklikk øvre halvdel. Kontroller dialogtittel.',heading.split('|').includes(title)?title:heading,title);
  await key('Escape');
 }
 for(const pref of ['Coords','Fast FB','MultiCycle','Be Square','ExclBrush','AutoTransp','No Icons','AutoGrid','OriginUL']){
  const button=p.locator('nav .group').filter({has:p.locator('button[title="Prefs"]')}).locator('button[title="'+pref+'"]');
  const marked=()=>button.evaluate(n=>n.classList.contains('checked'));
  const before=await marked();await menu('Prefs',pref);const on=await marked();await button.click();await key('Escape');
  add('CHECK-'+pref.replaceAll(' ','_'),'263–266',pref,'To klikk i åpen Prefs. Kontroller avkrysningen etter hvert klikk.',[!before,before],[on,await marked()]);
 }
 return checks;
}
