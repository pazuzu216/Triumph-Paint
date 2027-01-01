import {pixelAspect} from './classicScreen.js';
import {classicKeys} from './classicKeys.js';
import {download} from './classicEffects.js';
import {player} from './classicPlayer.js';
import {sample as rampColor,registers} from './ranges.js';
import {diskFont} from './diskFont.js';
import {studio} from './classicStudio.js';
import {bitmapHeader} from './classicType.js';
import {classicView} from './classicView.js';
import {raster,modes} from './classicRaster.js';
import {colorMixer} from './classicMixer.js';
import History from './services/historyservice.js';
import Text from './paintTools/text.js';
import Bus from './util/eventbus.js';
import {COMMAND as C,EVENT as E} from './enum.js';
import ImageFile from './image.js';
import P from './ui/palette.js';
import B from './ui/brush.js';
import Editor from './ui/editor.js';
import Panels from './ui/panelManager.js';
import Options from './ui/components/toolOptions.js';
import Modal from './ui/modal.js';
import {offline,install} from './offline.js';

export function classic(){
 const body=document.body, root=document.querySelector('.container');
 const emit=k=>Bus.trigger(C[k]);
 let compareNext=false;
 const resetCompare=()=>{if(compareNext)compareNext=null};
 Bus.on(E.historyChanged,()=>{compareNext=false});
 window.addEventListener('pointerdown',e=>{if(!e.target.closest('aside [aria-label="Undo"]'))resetCompare()},true);
 function compareLast(){
  if(compareNext===null)return;
  const redo=compareNext;
  emit(redo?'REDO':'UNDO');
  compareNext=!redo;
 }
 const el=(parent,tag,cls,label='')=>{
   const n=document.createElement(tag);n.className=cls;n.textContent=label;parent.append(n);return n;
 };
 const button=(parent,label,fn,alt)=>{
   const b=el(parent,'button','',label);
   b.title=label;b.setAttribute('aria-label',label);
   let held=false,timer;
   b.onclick=()=>{if(!held)fn();held=false};
   b.onpointerdown=e=>{
     held=false;
     if(e.button===2&&alt){e.preventDefault();alt(e)}
     if(e.pointerType==='touch'&&alt)timer=setTimeout(()=>{held=true;alt()},500);
   };
   b.onpointercancel=b.onpointerup=()=>clearTimeout(timer);
   return b;
 };
 const cfg=key=>localStorage['tp.'+key]==='1'||(['autoGrid','fastAdjust'].includes(key)&&localStorage['tp.'+key]==null);
 const toggle=key=>{localStorage['tp.'+key]=cfg(key)?'0':'1';layout()};
 const bar=el(root,'header','iv'),title=el(bar,'strong','', 'Triumph Paint');
 const mode=el(bar,'span','mode'),status=el(bar,'button','status');
 const sample=el(bar,'canvas','ivFillSample');sample.width=24;sample.height=8;bar.insertBefore(sample,status);
 const menu=el(bar,'nav',''),box=el(root,'aside','iv');
 const brushes=el(box,'div','brushes'),tools=el(box,'div','tools');
 const dlg=el(body,'dialog','iv');
 document.addEventListener('pointerdown',e=>{
  const h=e.target.closest('dialog.iv h2');if(!h)return;
  const d=h.closest('dialog'),r=d.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  h.setPointerCapture(e.pointerId);
  h.onpointermove=m=>{
   if(!h.hasPointerCapture(m.pointerId))return;
   const at=(v,size)=>Math.max(0,Math.min(size,v))+'px';
   Object.assign(d.style,{margin:'0',position:'fixed',right:'auto',bottom:'auto',left:at(m.clientX-x,innerWidth-r.width),top:at(m.clientY-y,innerHeight-r.height)});
  };
 });
 document.addEventListener('close',e=>{if(e.target.matches?.('dialog.iv'))e.target.removeAttribute('style')},true);
 // Chromium can leave :hover false on a modal even when a child is hit.
 let dialogPointer;
 const trackPointer=e=>{dialogPointer={x:e.clientX,y:e.clientY}};
 window.addEventListener('pointermove',trackPointer,true);
 window.addEventListener('pointerdown',trackPointer,true);
 document.addEventListener('pointerleave',()=>{dialogPointer=null});
 window.addEventListener('keydown',e=>{
  const d=Array.from(document.querySelectorAll('dialog.iv[open]')).at(-1);
  if(!d||d.classList.contains('keyboard')||e.isComposing||e.target.closest('textarea,[contenteditable]'))return;
  if(e.ctrlKey&&e.key.startsWith('Arrow')&&(dialogPointer?d.contains(document.elementFromPoint(dialogPointer.x,dialogPointer.y)):d.matches(':hover'))){
   const r=d.getBoundingClientRect();
   const pos=(v,l)=>Math.max(0,Math.min(v,l))+'px';
   Object.assign(d.style,{margin:'0',position:'fixed',right:'auto',bottom:'auto',
    left:pos(r.left+8*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),innerWidth-r.width),
    top:pos(r.top+8*((e.key==='ArrowDown')-(e.key==='ArrowUp')),innerHeight-r.height)});
  }else if(e.key==='Enter'&&!e.target.closest('button,select')&&d.querySelector('[title="OK"],[title="Draw"]'))d.querySelector('[title="OK"],[title="Draw"]').click();
  else if(e.key==='Escape'&&d.classList.contains('mixer'))d.querySelector('[title="Cancel"]').click();
  else return;
  e.preventDefault();e.stopImmediatePropagation();
 },true);
 function dialog(label){
  dlg.classList.remove("sizing");dlg.replaceChildren();el(dlg,'h2','',label);dlg.showModal();
  return dlg;
 }
 const kib=n=>Math.ceil(n/1024)+' KiB';
 let titleTimer;
 function showMemory(){
   clearTimeout(titleTimer);
   title.textContent='Raster '+kib(extra.anim.memory.usage());
   titleTimer=setTimeout(()=>{titleTimer=null;update()},4000);
 }
 function about(){
   dialog('Triumph Paint 1.0 RC2');
   el(dlg,'p','','Build '+(status.dataset.build||'local')+' · DPaint.js by Steffest (MIT)');
   el(dlg,'p','',status.textContent);
   const frames=extra.brush.frames();
   const brushBytes=frames.length>1?frames.reduce((n,c)=>n+c.width*c.height*4,0):0;
   el(dlg,'p','','Raster '+extra.anim.memory.usage()+' B · AnimBrush '+brushBytes+' B');
   const usage=el(dlg,'p','');
   navigator.storage?.estimate?.().then(({usage:bytes,quota})=>{usage.textContent='Storage '+Math.round(bytes/1048576)+' / '+Math.round(quota/1048576)+' MiB'}).catch(()=>{});
   const doc=ImageFile.getCurrentFile(),brush=B.get();
   el(dlg,'p','',doc.width+' × '+doc.height+' · '+P.get().length+' colors · '+ImageFile.getFrameCount()+' frames · Brush '+brush.width+' × '+brush.height);
   el(dlg,'p','','Offline stores the app. Save your picture separately.');
   if(!window.paintInstall)el(dlg,'p','','Use your browser menu or Add to Home Screen to install.');
   button(dlg,'OK',()=>dlg.close());
   button(dlg,'Retry',()=>{dlg.close();offline(status)});
 }
 status.onclick=about;
 const s={multi:cfg('multi'),autoTransp:cfg('autoTransp'),mode:1,spacing:'Continuous',count:3,fill:'Solid',dither:0,radius:6,grid:false,gx:8,gy:8,ox:0,oy:0,
  sym:false,kind:'Mirror',order:1,cx:160,cy:128,tw:32,th:32,coords:cfg('coords')};
 let repeat,previousBrush,extra;
 const switches=[['Fast FB','fast'],['FastAdjust','fastAdjust'],['ExclBrush','excl'],['AutoGrid','autoGrid'],['Be Square','squarePixels'],['OriginUL','originUL']];
 for(const [,key] of switches)s[key]=cfg(key);
 s.ratio=()=>s.squarePixels&&cfg('aspect')?pixelAspect(ImageFile.getCurrentFile()?.classic?.format):1;
 s.layout=layout;
 let panelsHidden;
 function togglePanels(){
  if(!panelsHidden){
   panelsHidden=['noBar','noBox','showPanels'].map(k=>body.classList.contains(k));
   body.classList.add('noBar','noBox','allHidden');body.classList.remove('showPanels');
  }else{
   ['noBar','noBox','showPanels'].forEach((k,i)=>body.classList.toggle(k,panelsHidden[i]));
   panelsHidden=null;body.classList.remove('allHidden');
  }
  layout();
 }
 const view=classicView(s,current,update,el,close);
 Text.follow=view.follow;
 const mixer=colorMixer({el,button,emit,view,ranges:()=>extra.ranges()});
 function form(name,values,ok,extra){
  dialog(name);
  const fields={};
  for(const [key,[label,value,options]] of Object.entries(values)){
   const row=el(dlg,'label','field',label);
   const select=Array.isArray(options),input=fields[key]=el(row,select?'select':'input','');
   input.setAttribute('aria-label',label);
   if(select)options.forEach(n=>el(input,'option','',n));
   else{input.type='number';input.min=options??1;input.max=8192;input.required=true}
   input.value=value;
   if(select&&name==='Choose Font'&&key==='name'){input.size=4;input.style.height='5.5em';continue}
   if(select){
    // Keep the keyboard select as the single source of truth for compact gadgets.
    if(name==='Screen Format'&&key==='resolution'||name==='AnimBrush Settings'&&key==='direction'||(options.length===2&&options.join('').length<=13)||name==='Fill Type'&&key==='fill'){
     const bank=el(row,'span',key==='fill'?'ivChoices fillBank':'ivChoices');
     const buttons=options.map((text,i)=>{
      const b=button(bank,text,()=>{
       if(input.disabled||input.options[i].disabled)return;
       input.selectedIndex=i;
       input.dispatchEvent(new Event('input',{bubbles:true}));
       input.dispatchEvent(new Event('change',{bubbles:true}));
      });
      b.type='button';b.tabIndex=-1;return b;
     });
     input.classList.add('ivChoiceSource');
     const sync=()=>buttons.forEach((b,i)=>{
      b.disabled=input.disabled||input.options[i].disabled;
      b.setAttribute('aria-pressed',String(i===input.selectedIndex));
     });
     input.addEventListener('input',sync);input.addEventListener('change',sync);
     input.addEventListener('refresh',sync);sync();
     continue;
    }
    input.classList.add('ivCycle');
    input.addEventListener('mousedown',e=>{
     if(e.button!==0&&e.button!==2)return;
     e.preventDefault();input.focus();
     const n=input.options.length;
     for(let i=1;i<=n;i++){
      const j=(input.selectedIndex+(e.button===2?-i:i)+n)%n;
      if(!input.options[j].disabled){input.selectedIndex=j;break}
     }
     input.dispatchEvent(new Event('input',{bubbles:true}));
     input.dispatchEvent(new Event('change',{bubbles:true}));
    });
    input.oncontextmenu=e=>e.preventDefault();
   }
  }
  const apply=fn=>()=>{
   if(Object.values(fields).some(f=>!f.reportValidity()))return;
   dlg.close();
   fn(Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,['number','range'].includes(f.type)?+f.value:f.value])));update();
  };
  button(dlg,'OK',apply(ok));
  if(extra)button(dlg,extra[0],apply(extra[1]));
  button(dlg,'Cancel',()=>dlg.close());
  return fields;
 }
 const assign=values=>Object.assign(s,values);
 function size(air=false,start){
  const f=form(air?'Airbrush Size':'Brush Size',{size:['Size',air?s.radius:B.get().width]},v=>{
   if(air)s.radius=v.size;else B.setSize(v.size);
  }).size;
  f.max=512;f.select();
  const onImage=button(dlg,'On image',()=>{dlg.close();extra.brush.drag((a,b,ctx)=>{
   const n=Math.max(1,Math.min(512,Math.round(Math.hypot(b.x-a.x,b.y-a.y))));
   ctx.beginPath();ctx.arc(a.x,a.y,air?n:n/2,0,2*Math.PI);ctx.stroke();
   return ()=>{if(air)s.radius=n;else B.setSize(n)};
  })});
  const readout=el(dlg,'output','sizeReadout');
  const pad=el(dlg,'canvas','sizePad');pad.width=128;pad.height=44;
  const paint=()=>{
   readout.textContent='SIZE '+f.value+' px';
   const ctx=pad.getContext('2d');ctx.clearRect(0,0,128,44);ctx.beginPath();const r=Math.max(0,Math.min(22,+f.value/(air?1:2)));
   if(!air&&B.get().type==='square')ctx.fillRect(64-r,22-r,2*r,2*r);
   else{ctx.arc(64,22,r,0,2*Math.PI);air?ctx.stroke():ctx.fill()}
  };
  f.oninput=paint;paint();
  if(start){
   // Drag from the icon or release to size on the picture.
   let dragged=false;
   dlg.classList.add('sizing');
   const ring=el(dlg,'div','ivSizeRing');
   ring.style.borderRadius=air||B.get().type!=='square'?'50%':'0';
   const move=e=>{
    const distance=Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY);
    if(distance<5&&!dragged)return;
    dragged=true;
    const scale=Editor.getActivePanel().getZoom();
    const diameter=Math.min(512*scale,distance)*(air?2:1);
    Object.assign(ring.style,{width:diameter+'px',height:diameter+'px',left:e.clientX+'px',top:e.clientY+'px'});
    f.value=Math.max(1,Math.min(512,Math.round(distance/Editor.getActivePanel().getZoom())));paint();
   };
   const end=e=>{
    dlg.classList.remove('sizing');ring.remove();
    window.removeEventListener('pointermove',move,true);
    for(const event of ['pointerup','pointercancel','blur'])window.removeEventListener(event,end,true);
    if(!dlg.open)return;
    if(e.type!=='pointerup')dlg.close();
    else if(dragged)dlg.querySelector('button').click();
    else onImage.click();
   };
   window.addEventListener('pointermove',move,true);
   for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,end,true);
  }
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pad.onpointermove(e)};
  pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId)){f.value=Math.max(1,Math.round(Math.abs(e.offsetX/pad.clientWidth-.5)*128*(air?1:2)));paint()}};
 }
 function spacing(){
  const f=form('Spacing',{spacing:['Type',s.spacing,['Continuous','Every Nth Dot','N Total','Airbrush']],
   total:['N Total',s.total??20],nth:['Every Nth Dot',s.nth??8],spray:['Airbrush',s.spray??16]},v=>{
   assign({...v,count:v.spacing==='N Total'?v.total:v.spacing==='Airbrush'?v.spray:v.nth});
  });
  f.total.max=f.nth.max=f.spray.max=512;
 }
 function fillType(){extra.fill()}
 function grid(){form('Grid',{gx:['Width',s.gx],gy:['Height',s.gy],ox:['Origin X',s.ox,0],oy:['Origin Y',s.oy,0]},v=>assign({...v,grid:true}),['Adjust',()=>extra.brush.drag((a,b,ctx)=>{
   const gx=Math.max(1,Math.abs(a.x-b.x)),gy=Math.max(1,Math.abs(a.y-b.y));
   ctx.beginPath();
   for(let x=a.x%gx;x<ctx.canvas.width;x+=gx){ctx.moveTo(x,0);ctx.lineTo(x,ctx.canvas.height)}
   for(let y=a.y%gy;y<ctx.canvas.height;y+=gy){ctx.moveTo(0,y);ctx.lineTo(ctx.canvas.width,y)}
   ctx.stroke();return ()=>assign({grid:true,gx,gy,ox:a.x,oy:a.y});
  })])}
 function symmetry(){
  const enable=v=>assign({...v,sym:true,kind:v.type==='Tile'?'Tile':v.kind});
  const f=form('Symmetry',{type:['Symmetry',s.kind==='Tile'?'Tile':'Point',['Point','Tile']],kind:['Point',s.kind==='Tile'?'Mirror':s.kind,['Mirror','Cyclic']],order:['Order',s.order],cx:['Center X',s.cx,0],cy:['Center Y',s.cy,0],tileMode:['Repeat',s.tileMode||'Full Tile',['Full Tile','Strokes Only']],tw:['Tile width',s.tw],th:['Tile height',s.th]},enable,
  ['Place',v=>view.place(({x,y})=>enable({...v,cx:x,cy:y}))]);f.order.max=32;
  const show=()=>{for(const key of ['kind','order','cx','cy','tileMode','tw','th'])f[key].parentElement.style.display=(f.type.value==='Tile')===['tileMode','tw','th'].includes(key)?'flex':'none'};
  f.type.onchange=show;show();
 }
 Text.snap=({layerX:x,layerY:y})=>s.grid?{x:s.ox+Math.round((x-s.ox)/s.gx)*s.gx,y:s.oy+Math.round((y-s.oy)/s.gy)*s.gy}:null;
 function font(){
  const style=Text.style||{};
  const field=k=>[k,style[k]||'Off',['Off','On']];
  const f=form('Choose Font',{name:['Font',Options.getFont()||Text.getFonts()[0],Text.getFonts()],size:['Pixels',Options.getFontSize()||12],Bold:field('Bold'),Italic:field('Italic'),Underline:field('Underline')},v=>{tool(11);Text.style=v;Options.setFont(v.name,v.size)});
  f.size.max=256;
  const lists=el(dlg,'div','field');
  f.name.parentElement.before(lists);
  lists.append(f.name.parentElement);
  const sizes=el(el(lists,'label','field','Size'),'select','');
  sizes.size=4;sizes.style.cssText='width:5em;height:5.5em';sizes.setAttribute('aria-label','Font sizes');
  function listSizes(){
   sizes.replaceChildren();
   const native=Text.nativeSize(f.name.value);
   for(const n of native?Text.fontSizes(f.name.value):Array.from({length:256},(_,i)=>i+1))el(sizes,'option','',String(n));
   sizes.value=f.size.value;f.size.readOnly=!!native;
  }
  listSizes();
  const c=el(dlg,'canvas','sizePad');c.width=240;c.height=62;
  const preview=()=>{const ctx=c.getContext('2d');ctx.clearRect(0,0,240,62);
   Text.render(ctx,'Triumph Paint',4,48,Object.fromEntries(Object.entries(f).map(([k,v])=>[k,v.value])))};
  Object.values(f).forEach(n=>n.oninput=preview);
  f.name.oninput=()=>{f.size.value=Text.nativeSize(f.name.value)||f.size.value;listSizes();preview()};
  sizes.onchange=()=>{f.size.value=sizes.value;preview()};
  f.size.oninput=()=>{sizes.value=f.size.value;preview()};preview();
  function loadFonts(folder){
   const input=document.createElement('input');input.type='file';input.multiple=true;input.webkitdirectory=folder;
   input.onchange=async()=>{
    const files=[...input.files],indices=new Map(),seen=new Map(),existing=new Set(Text.getFonts());
    for(const file of files.filter(f=>/\.font$/i.test(f.name))){
     const buffer=await file.arrayBuffer();if(buffer.byteLength<4)continue;
     const data=new DataView(buffer),decoder=new TextDecoder('latin1');
     for(let i=0;i<data.getUint16(2)&&4+260*(i+1)<=buffer.byteLength;i++){
      const path=decoder.decode(new Uint8Array(buffer,4+260*i,256)).split('\0')[0];
      indices.set(path.split('/').pop(),file.name.slice(0,-5));
     }
    }
    let last;
    for(const file of files.filter(f=>!/\.font$/i.test(f.name))){
     try{
      const data=diskFont(await file.arrayBuffer());
      const family=file.webkitRelativePath.split('/').at(-2)||indices.get(file.name)||file.name;
      let name=seen.get(family);
      if(!name||Text.fontSizes(name).includes(data.height)){
       name='Amiga '+family;let n=1;
       while(existing.has(name))name='Amiga '+family+' '+(++n);
       seen.set(family,name);existing.add(name);el(f.name,'option','',name);
      }
      Text.addDiskFont(name,data);last=name;
     }catch{/* A font drawer may contain unrelated files. */}
    }
    if(!last)return alert('Select an Amiga font folder or size files. A .font index alone has no glyphs.');
    f.name.value=last;f.name.oninput();
   };
   input.click();
  }
  button(dlg,'Load Amiga Font',()=>loadFonts(false));
  button(dlg,'Font Folder',()=>loadFonts(true));
 }
 function newPicture(){
  const initial={width:320,height:256};
  const fields=form('New Picture',{
   format:['Format','Amiga PAL',['Amiga PAL','Custom']],
   width:['Width',initial.width],height:['Height',initial.height]
  },({width,height,format})=>{s.mode=1;Bus.trigger(C.NEW,{width,height,custom:format==='Custom'})});
  const sync=()=>{
   const format=fields.format.value;
   fields.width.readOnly=fields.height.readOnly=format!=='Custom';
   if(format==='Custom')return;
   const size=initial;
   fields.width.value=size.width;fields.height.value=size.height;
  };
  fields.format.onchange=sync;sync();
  if(ImageFile.dirty)el(dlg,'p','','OK replaces the current picture.');
 }
 function page(){
  const {width,height}=ImageFile.getCurrentFile();
  const f=form('Page Size',{width:['Width',width],height:['Height',height],anchor:['Anchor','topleft',['topleft','center','bottomright']]},v=>ImageFile.resize({...v,classicPage:true}));
  const fmt=ImageFile.getCurrentFile().classic?.format||{},pal=fmt.standard!=='NTSC';
  for(const [label,w,h] of [['Standard',320,pal?256:200],['Full Page',320,414],['Overscan',368,pal?290:242]]){
   button(dlg,label,()=>{f.width.value=w*(fmt.mode==='High Res'?2:1);f.height.value=h*(fmt.lace==='On'?2:1)});
  }
 }
 function clear(){
  const apply=(all,first=0,last=ImageFile.getFrameCount()-1,rewind=false)=>{
   const start=ImageFile.getActiveFrameIndex(),count=all?last-first+1:1;
   if(all)History.start(E.imageHistory);
   for(let i=0;i<count;i++){
    if(all)ImageFile.activateFrame(first+i);
    const r=raster(s,true);r?.clear();r?.commit(!all);
   }
   if(all){ImageFile.activateFrame(rewind?0:start);History.end()}
  };
  if(ImageFile.getFrameCount()>1){
   const f=form('Clear to background?',{scope:['Frames','Current',['Current','Range','All']],a:['First',ImageFile.getActiveFrameIndex()+1],b:['Last',ImageFile.getFrameCount()]},v=>{
    if(v.scope==='Range')apply(true,Math.min(v.a,v.b)-1,Math.max(v.a,v.b)-1);else apply(v.scope==='All',0,ImageFile.getFrameCount()-1,v.scope==='All');
   });
   f.a.max=f.b.max=ImageFile.getFrameCount();return;
  }
  apply(false);
 }
 function paintMode(i){s.mode=i;update()}
 function layout(preserveView=false){
   root.style.translate='none';
   body.classList.toggle('classic',!cfg('modern'));
   body.classList.toggle('aspect',cfg('aspect'));
   const d=devicePixelRatio;
   let s=Math.max(1,Math.floor(Math.min(innerHeight/256,innerWidth/220)*d))/d;
   if(innerWidth<640&&innerHeight>=512)s=Math.floor(innerHeight*d/256)/d;
   if(innerHeight<256||innerWidth<320)s=Math.min(innerHeight/256,innerWidth/320);
   // Keep the image, title and toolbox together. Only the surround absorbs spare space.
   const file=ImageFile.getCurrentFile();
   body.style.setProperty('--iv-aspect',pixelAspect(file?.classic?.format));
   const width=(file?.width||320)*(cfg('aspect')?pixelAspect(ImageFile.getCurrentFile()?.classic?.format):1),height=file?.height||256;
   // Keep the palette reachable when the picture is limited by window width.
   if(!body.classList.contains('noBox'))s=Math.min(s,Math.max(1,innerWidth/(25+190*width/height)));
   const top=body.classList.contains('noBar')?0:11*s;
   const side=body.classList.contains('noBox')?0:25*s;
   const bottom=extra?.anim.visible()&&!body.classList.contains("allHidden")?19*s:0;
   body.style.setProperty('--transport',bottom+'px');
   const fit=Math.min((innerWidth-side)/width,(innerHeight-top-bottom)/height);
   const frameW=width*fit+side,frameH=height*fit+top+bottom;
   body.style.setProperty('--frame-w',frameW+'px');
   body.style.setProperty('--frame-h',frameH+'px');
   body.style.setProperty('--frame-y',(innerHeight-frameH)/2+'px');
   body.style.setProperty('--bar-h',top+'px');
   body.style.setProperty('--box-w',side+'px');
   body.style.setProperty('--u',s+'px');

   update();
   Bus.trigger(E.UIresize);
   if(preserveView!==true)requestAnimationFrame(()=>{if(body.classList.contains('classic')&&!view.split()) view.display('fit')});
 }
 function modern(){
   extra.anim.memory.set(false);
   extra.anim.stop();
   view.cancel();mixer.dismiss();if(view.split())view.magnify();Options.polygon=false;toggle('modern');extra.anim.overlay();
   close();
 }
 const back=button(root,'Classic',modern);back.className='returnClassic';
 const hide=()=>{body.classList.toggle('noBox');layout()};
 button(bar,'▣',hide).className='fold';
 const opt=(name,key)=>[name,()=>toggle(key),()=>cfg(key)];
 const menus={
 Picture:[['New',newPicture],['Load','OPEN'],['Save','SAVE'],['Page Size',page],['Screen Format',()=>extra.screenFormat()],['Flip horizontal','FLIPHORIZONTAL'],['Flip vertical','FLIPVERTICAL'],['Undo','UNDO'],['Redo','REDO']],
 Brush:[['Use selection','STAMP'],['Size',size],['Load','LOADBRUSH'],['Save','SAVEBRUSH'],['Rotate','BRUSHROTATERIGHT'],['Flip X','BRUSHFLIPHORIZONTAL'],['Flip Y','BRUSHFLIPVERTICAL']],
 Mode:modes.map((name,i)=>[name,()=>paintMode(i),()=>s.mode===i]),
 Anim:[['Timeline',()=>panels('timeline')],['Duplicate frame',()=>extra.anim.resizeFrames(ImageFile.getFrameCount()+1,true),null,()=>ImageFile.getFrameCount()>=512],['Delete frame',()=>extra.anim.resizeFrames(ImageFile.getFrameCount()-1)]],
 Color:[['Mixer',mixer],['Arrange',()=>mixer(true)],['12 bit','COLORDEPTH12'],['24 bit','COLORDEPTH24'],['Ranges',()=>extra.ranges()],['Pick','COLORPICKER'],['Swap','SWAPCOLORS'],['Cycle','CYCLEPALETTE'],['Lock','LOCKPALETTE'],['Load','LOADPALETTE'],['Save','SAVEPALETTE']],
 Effect:[['Effects','EFFECTS'],['Grid',grid],['Symmetry',symmetry],['Spacing',spacing],['Fill Type',fillType],['Magnify',()=>view.magnify()],['Fit',()=>view.display('fit')],['Actual Pixels',()=>view.display('actual')]],
 Prefs:[...switches.map(([label,key])=>[label,()=>{s[key]=!s[key];localStorage['tp.'+key]=+s[key]},()=>s[key]]),['Coords',()=>{s.coords=!s.coords;localStorage['tp.coords']=+s.coords;update()},()=>s.coords],opt('PAL aspect','aspect'),opt('Palette UI','ink'),['Interface: Modern',modern],['Settings','PREFERENCES'],['Full screen','FULLSCREEN']],
 Extras:[['Animation Player',()=>{extra.anim.stop();mixer.dismiss();player({dialog,el,button})}],['Layers',()=>panels('layers')],['Panels',()=>body.classList.toggle('showPanels')],['Install',install],['About',about]]
 };
 extra=studio({s,mixer,el,button,form,dialog,dlg,view,layout,tool,emit,update,root},menus);
 function take(group,...labels){
  const result=menus[group].filter(([name])=>labels.includes(name));
  menus[group]=menus[group].filter(([name])=>!labels.includes(name));return result;
 }
 menus.Picture.push(...take('Extras','About'));
 menus.Extras.push(...take('Prefs','Interface: Modern','Settings','Full screen','PAL aspect','Palette UI'),
  ...take('Anim','Timeline','Frames to sheet'),...take('Picture','Flip horizontal (layer)','Flip vertical (layer)','More Formats'),
  ...take('Effect','Effects','Actual Pixels','Fit'),...take('Brush','Use selection'),...take('Color','12 bit','24 bit'));
 take('Color','MultiCycle');take('Brush','AutoTransp');
 menus.Prefs.push(...[['MultiCycle','multi'],['AutoTransp','autoTransp']].map(([label,k])=>[label,()=>{s[k]=!s[k];localStorage['tp.'+k]=+s[k]},()=>s[k]]));
 menus.Prefs.find(a=>a[0]==='FastAdjust')[3]=()=>ImageFile.getCurrentFile().classic?.format?.colors!=='HAM6';
 menus.Effect.push(...take('Anim','LightTable'),['Perspective',extra.brush.projection]);
 menus.Brush.push(...take('Anim','Metamorphosis'));
 const restoreEntry=menus.Brush.find(v=>v[0]==='Restore');
 const restorePrevious=restoreEntry[1];
 restoreEntry[1]=restore;
 const transforms=menus.Brush.find(a=>a[0]==='Transform')[1];
 for(const [label,items] of [['Size',['Halve','Double','Double Horiz','Double Vert','Stretch']],['Rotate',['Rotate angle','Any Angle','Shear']],['Bend',['Bend horizontal','Bend vertical']]]){
  const entries=transforms.filter(a=>items.includes(a[0]));
  if(label==='Size')entries.unshift(['Set size',size]);
  if(label==='Rotate')entries.unshift(['90 degrees','BRUSHROTATERIGHT']);
  take('Brush',label);menus.Brush.push([label,entries]);
 }
 const flips=take('Brush','Flip X','Flip Y');
 menus.Brush.push(['Flip',flips]);
 const pictureFlips=take('Picture','Flip horizontal','Flip vertical');
 menus.Picture.push(['Flip',pictureFlips.map((v,i)=>[i?'Vert':'Horiz',...v.slice(1)])]);
 const paletteMenu=menus.Color.find(v=>v[0]==='Palette')[1];
 paletteMenu.unshift(...take('Brush','Use Brush Palette'),...take('Color','Load','Save'));
 menus.Extras.push(...take('Picture','Undo','Redo'),...take('Color','Lock'),...take('Anim','Edit Frames','AnimPainting'));
 menus.Brush.find(a=>a[0]==='Transform')[1]=transforms.filter(a=>['Original','Perspective'].includes(a[0]));
 function reorder(group,names){
  const list=typeof group==='string'?menus[group]:group;
  const rank=a=>names.includes(a[0])?names.indexOf(a[0]):names.length;
  list.sort((a,b)=>rank(a)-rank(b));
 }
 reorder('Picture',['New','Load','Save','Delete','Print','Flip','Spare','Page Size','Show Page','Screen Format']);
 reorder('Brush',['Load','Save','Restore','Spare Brush','Metamorphosis','Size','Flip','Rotate','Bend','Handle','Edge']);
 reorder('Color',['Ranges','Cycle','Mixer','Arrange','Palette','Color Set','Brush']);
 reorder('Effect',['Stencil','Background','LightTable','Process','Translucency','AntiAlias','Perspective']);
 menus.Anim.find(v=>v[0]==='Delete frame')[1]=extra.anim.deleteFrames;
 const frameItems=take('Anim','Duplicate frame','Delete frame','Copy Frames','Set Number of Frames','Add Frames','Insert Blank','Frame Timing','Clear Frame Range');menus.Anim.push(['Frames',frameItems]);
 const control=take('Anim','Control Panel','Playback','Go to frame');
 control.push(...extra.anim.playItems);menus.Anim.push(['Control',control]);reorder('Anim',['AnimBrush','Load','Save','Move','Frames','Control']);
 const toggleProcess=()=>{if(s.process&&s.process!=='Off'){s.savedProcess=s.process;s.process='Off'}else s.process=s.savedProcess||'Tint'};
 const toggleAlpha=()=>{if(s.translucency){s.savedAlpha=s.translucency;s.translucency=0}else s.translucency=s.savedAlpha??50};
 const trans=menus.Effect.find(a=>a[0]==='Translucency'),transSettings=trans[1];
 trans[1]=[['On/Off',toggleAlpha,()=>!!s.translucency],['Settings',transSettings,null]];
 menus.Effect.find(a=>a[0]==='Process')[1]=[['On/Off',toggleProcess,()=>!!s.process&&s.process!=='Off'],...['None','Tint','Hue','Value'].map((name,i)=>[name,()=>s.process=i?name:'Off',()=>i?s.process===name:!s.process||s.process==='Off'])];
 const edge=menus.Brush.find(a=>a[0]==='Edge')[1];
 const transparency=take('Brush','Transparency')[0];transparency[0]='Change Transparency';
 menus.Color.find(a=>a[0]==='Brush')[1].push(...edge.splice(edge.findIndex(a=>a[0]==='Remap'),1),transparency);
 const moved=paletteMenu.filter(a=>['Recompute','Remap Picture','BG to FG','Exchange BG/FG'].includes(a[0]));
 for(const item of moved)paletteMenu.splice(paletteMenu.indexOf(item),1);
 paletteMenu.unshift(...take('Color','Mixer','Arrange'));
 menus.Color.push(...moved);reorder('Color',['Ranges','Cycle','Palette','Color Set','BG to FG','Exchange BG/FG','Remap Picture','Recompute','Brush']);
 const spare=menus.Picture.find(a=>a[0]==='Spare')[1];spare.push(...spare.splice(1,1));
 function quit(){
  extra.anim.stop();view.cancel();mixer.dismiss();dialog('Quit Triumph Paint?');
  el(dlg,'p','','Save your project before leaving?');
  const finish=()=>{
   dlg.close();dialog('Triumph Paint 1.0 RC2');
   el(dlg,'p','','You can close this window or resume editing.');
   button(dlg,'Resume',()=>dlg.close());
   if(window.opener)window.close();
  };
  button(dlg,'Save',()=>{download((ImageFile.getCurrentFile().name||'picture').replace(/\.[^.]+$/,'')+'.json',ImageFile.clone());finish()});
  button(dlg,'Quit',finish);button(dlg,'Cancel',()=>dlg.close());
 }
 menus.Extras.unshift(...take('Picture','New'));menus.Picture.push(['Quit',quit,null]);
 const sub=(g,n)=>menus[g].find(v=>v[0]===n)[1];
 const pull=(list,...names)=>list.filter(a=>names.includes(a[0])).map(a=>list.splice(list.indexOf(a),1)[0]);
 const bank=take('Brush','Spare Brush')[0];bank[0]='Spare';bank[1].push(...take('Brush','Metamorphosis'));menus.Brush.push(bank);
 const animBrush=sub('Anim','AnimBrush');animBrush.find(a=>a[0]==='Capture frames')[0]='Pick up';
 const additions=[
  ['Tools',[...take('Effect','Grid','Symmetry','Spacing','Fill Type','Magnify'),...take('Brush','Pick up','Polygon pickup','Free'),...take('Extras','Use selection')]],
  ['Color tools',[...take('Color','Pick','Swap'),...take('Extras','12 bit','24 bit','Lock')]],
  ['Animation',[...pull(animBrush,'Add to Timeline','Preview','Load brush','Save brush'),...pull(sub('Anim','Frames'),'Duplicate frame','Insert Blank','Frame Timing','Clear Frame Range'),...pull(sub('Anim','Control'),'Playback'),...take('Extras','AnimPainting','Timeline')]],
  ['Image',take('Extras','Effects','Flip horizontal (layer)','Flip vertical (layer)','More Formats')],
  ['Display',take('Extras','Settings','Full screen','PAL aspect','Palette UI','Panels')]
 ];
 const transform=sub('Brush','Transform');
 transform.push(...pull(sub('Brush','Size'),'Set size'),...pull(sub('Brush','Rotate'),'Rotate angle'),
  ...pull(sub('Brush','Handle'),'Top left','Top right','Bottom left','Bottom right'),
  ...pull(sub('Effect','Perspective'),'IFF Data'));
 const handle=sub('Brush','Handle');
 handle.unshift(...pull(handle,'Center'));
 const extension=name=>additions.find(a=>a[0]===name)[1];
 extension('Color tools').push(...pull(sub('Color','Palette'),'HAM6 color'),...pull(sub('Color','Color Set'),'Save SET','Save IFF'));
 extension('Image').push(...pull(sub('Effect','Stencil'),'Save MSK','Save stencil IFF'));
 extension('Animation').push(...pull(sub('Effect','LightTable'),'Opacity'));
 // Original submenu order, verified in docs/IV-video.md.
 reorder(sub('Brush','Size'),['Stretch','Halve','Double','Double Horiz','Double Vert']);
 reorder(sub('Anim','Frames'),['Set Number of Frames','Add Frames','Copy Frames','Delete frame']);
 reorder(sub('Anim','Method'),['Compressed','Expanded']);
 reorder(paletteMenu,['Mixer','Arrange','Use Brush Palette','Restore Palette','Default Palette','Load','Save']);
 reorder(sub('Effect','Stencil'),['Show','Make','Remake','Paint','Invert','On / Off','Free stencil','Load stencil','Save stencil']);
 reorder(sub('Effect','LightTable'),['On / Off','Merge','Dim','Two Back','Previous','Next','Spare']);
 reorder(sub('Effect','Perspective'),['On/Off','Fill Screen','Reset','Center','Settings']);
 const keyboard=classicKeys({el,button,modes,update,close,showMemory,togglePanels,
  hideBar:()=>{resetCompare();body.classList.toggle('noBar');layout()},
  hideBoth:()=>{resetCompare();body.classList.toggle('noBar',!body.classList.contains('noBox'));hide()}
 });
 menus.Extras.push(...take('Brush','Transform'),...additions,['Keyboard Shortcuts',keyboard.open]);
 reorder('Brush',['Load','Save','Restore','Spare','Size','Flip','Edge','Rotate','Bend','Handle']);
 reorder('Effect',['Stencil','LightTable','Background','AntiAlias','Process','Translucency','Perspective']);
 reorder('Prefs',['Coords','Fast FB','MultiCycle','Be Square','Workbench','ExclBrush','AutoTransp','No Icons','AutoGrid','OriginUL','FastAdjust']);
 function panels(name){body.classList.add('showPanels');Panels.reveal(name,true)}
 let dragging=false;
 function close(){bar.classList.remove('open');menu.querySelectorAll('.over').forEach(n=>n.classList.remove('over'));dragging=false}
 function open(group){
   update();bar.classList.add('open');
   for(const g of menu.children)g.classList.toggle('over',g===group);
   if(group){
    const list=group.lastChild;
    list.style.left='0px';
    list.style.fontSize='';
    if(list.offsetHeight>innerHeight-bar.offsetHeight)list.style.fontSize=Math.max(8,parseFloat(getComputedStyle(list).fontSize)*(innerHeight-bar.offsetHeight-6)/list.offsetHeight)+'px';
    list.classList.toggle('scrollMenu',list.scrollHeight>innerHeight-bar.offsetHeight);
    const x=list.getBoundingClientRect().right-innerWidth;
    if(x>0)list.style.left=-x+'px';
   }
 }
 for(const [label,items] of Object.entries(menus)){
  const group=el(menu,'div','group');
  button(group,label,()=>open(group));
  group.onpointerenter=()=>{if(bar.classList.contains('open'))open(group)};
  const list=el(group,'div','list');
  function populate(list,entries,path=label){
   for(const [name,fn,checked,disabled] of entries){
    if(Array.isArray(fn)){
     const parent=el(list,'div','branch');
     const b=button(parent,name,()=>parent.classList.toggle('expanded'));
     b.setAttribute('aria-haspopup','menu');
     const sub=el(parent,'div','sub');populate(sub,fn,path+'>'+name);
     parent.onpointerenter=()=>{
      sub.style.left='100%';sub.style.top='0px';
      if(list.classList.contains('scrollMenu')){
       const r=parent.getBoundingClientRect();
       sub.style.position='fixed';
       sub.style.left=Math.max(0,r.right+sub.offsetWidth<=innerWidth?r.right:r.left-sub.offsetWidth)+'px';
       sub.style.top=Math.max(0,Math.min(r.top,innerHeight-sub.offsetHeight))+'px';
       return;
      }
      sub.style.position='absolute';
      const r=sub.getBoundingClientRect();
      if(r.right>innerWidth)sub.style.left=-r.width+'px';
      if(r.bottom>innerHeight)sub.style.top=(innerHeight-r.bottom)+'px';
     };
     parent.onpointerleave=()=>parent.classList.remove('expanded');
     continue;
    }
    const run=()=>typeof fn==='string'?emit(fn):fn();
    let b=button(list,name,()=>{if(label!=='Prefs'||!checked)close();if(name!=='Paint')view.cancel();repeat=run;repeat();update()});
    b.disable=disabled;
    keyboard.bind(path+'>'+name,b,run,disabled);
    if(checked)b.check=checked;
    if(name==='Install'){b.hidden=!window.paintInstall;window.addEventListener('paintinstall',()=>b.hidden=!window.paintInstall)}
   }
  }
  populate(list,items);
 }
 title.onclick=()=>open(menu.firstChild);title.tabIndex=0;title.onkeydown=e=>{if(e.key==='Enter')title.click()};
 bar.onpointerdown=e=>{if(e.button===2){
   dragging=true;open(null);open(document.elementFromPoint(e.clientX,e.clientY)?.closest('.group'));
 }};
 window.addEventListener('pointerdown',e=>{if(!bar.contains(e.target))close()},true);
 window.addEventListener('pointerup',e=>{
   if(!dragging)return;
   const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.list button');
   if(!target?.check)close();target?.click();
 });
 window.addEventListener('blur',close);window.addEventListener('pointercancel',close);
 function preset(i){
   s.perspective=false;view.cancel();
   const n=presetSizes.get(i);
   B.set('preset',i);
   const meta=ImageFile.getCurrentFile().classic;if(meta?.brush)meta.preset=i;
   if(i===2||n){
    const brush={...B.get()};
    if(i===2)brush.type='canvas';
    if(n)brush.width=brush.height=n;
    B.set('brush',brush);
   }
   update();
 }
 const presetSizes=new Map();
 const presets=[0,1,3,4,5,6,7,8,2,9];
 for(const i of presets){
   const b=button(brushes,'Brush '+(i+1),()=>preset(i),e=>{preset(i);size(false,e)});
   b.replaceChildren();
   const sample=el(b,'canvas','');
   const render=n=>{
    sample.width=sample.height=Math.max(9,n);
    sample.style.width='calc(5 * var(--u))';
    B.drawPreset(i,n,sample.getContext('2d'));
    b.title='Brush '+(i+1)+' / '+n+' px';
   };
   render(B.presetWidth(i));
   Bus.on(E.brushOptionsChanged,()=>{
    const brush=B.get();
    if(body.classList.contains('classic')&&brush.element?.index===i&&presetSizes.get(i)!==brush.width){
     presetSizes.set(i,brush.width);render(brush.width);
    }
   });
 }
 const cmds=['DRAW','DRAW','LINE','ARC','FLOOD','SPRAY','SQUARE','CIRCLE','CIRCLE','DRAW','SELECT','TEXT','TOGGLEGRID','COLORPICKER','SPLITSCREEN','ZOOMIN','UNDO','CLEAR'];
 const names=['Dot','Freehand','Line','Curve','Fill','Airbrush','Rectangle','Circle','Ellipse','Polygon','Brush pickup','Text','Grid','Symmetry','Magnify','Zoom','Undo','Clear'];
 const paths=['11 33 54 76 87','1278 7838 3855 5584 8481','1881','1824 2442 4272 7285 8588','1542 4275 7548 4815 2331 3142 4254 3543 7385 8587 7888','14 24 42 45 48 61 63 66 68 82 85 87','1118 1888 8881 8111 1881','3161 6183 8386 8668 6838 3816 1613 1331 1881','1352 5283 8386 8657 5716 1613 1881','1831 3185 8518 1881','1113 1538 3818 7888 8868 8183 8151 3111','1832 3262 6288 2676','3138 6168 1383 1686 1181 8188 8818 1811','4148 2123 2315 1527 2737 6163 6385 8577 7767','1863 2873 4161 6183 8385 8567 6747 4725 2523 2341','1118 1888 8881 8111 3336 3666 6663 6333','1522 2241 4172 7284 8486 8668 6838 1511 1545','3111 1118 1838 4148 4858 6168 6181 8184 8464 6488'];
 function current(){
  const c=Editor.getCurrentTool();
  if(c===C.DRAW)return Options.polygon?9:Options.dotted?0:1;
  if(c===C.CIRCLE)return Options.round?7:8;
  return cmds.findIndex(k=>C[k]===c&&k!=='COLORPICKER');
 }
 function restore(){if(extra.brush.frames().length>1&&ImageFile.getCurrentFile().classic?.lastStill)return extra.brush.recall(false);if(ImageFile.getCurrentFile().classic?.lastAnim&&B.get().studio)return extra.brush.recall(true);if(extra.brush.active()){restorePrevious();return}if(previousBrush&&!previousBrush.studio){B.set('brush',{...previousBrush});tool(1)}}
 function tool(i,right=false,filled=false,start,internal=false){
   if(!internal&&!s.resizing&&i!==12)s.perspective=false;
   if(i===10&&!right&&!internal)return extra.brush.capture();
   if(i===14)return view.magnify();
   if(i===15)return view.scale(right?-1:1);
   if(i===12||i===13){
    if(right)return i===12?s.perspective?extra.brush.perspective():grid():symmetry();
    if(i===12){s.grid=!s.grid;if(s.grid&&s.perspective)s.anchorPlane()}else s.sym=!s.sym;
    update();return;
   }
   view.cancel();
   if(i===16)return right?emit('REDO'):compareLast();
   if(i===17)return clear();
   if(right){
     if(i===10)return restore();
     if(i===11)return font();
     if(i===5)return size(true,start);
     if(i===4||filled)return fillType();
     return spacing();
   }
   emit(cmds[i]);
   Options.dotted=i===0;Options.round=i===7;Options.polygon=i===9;
   s.outline=!!(s.iHeld&&[1,6,7,8,9].includes(i));
   if(i===1||i>=6&&i<=9)Options.setFill(filled||s.outline);
   update();
 }
 paths.forEach((path,i)=>{
   let half=false;
   const divided=i===1||i>=6&&i<=9;
   const b=button(tools,names[i],()=>tool(i,false,half),e=>tool(i,true,half,e));b.replaceChildren();
   b.addEventListener('pointerdown',e=>{const r=b.getBoundingClientRect();half=divided&&(e.clientX-r.left)/r.width+(e.clientY-r.top)/r.height>1.001},true);
   b.classList.toggle('divided',divided);
   const icon=el(b,'canvas','');icon.width=icon.height=10;
   const ctx=icon.getContext('2d');
   for(const line of path.split(' ')){
     const [x,y,u=x,v=y]=[...line].map(Number);
     for(let t=0;t<=12;t++)ctx.fillRect(Math.round(x+(u-x)*t/12),Math.round(y+(v-y)*t/12),1,1);
   }
   if(divided){
    ctx.clearRect(0,0,10,10);
    const shapes={
     1:['.........#','.###....#.','.#..#..#..','..##..#.##','.#...#.###','.##.#.###.','...#.###..','..#.###.#.','.#...###..','#.........'],
     6:['.........#','.######.#.','.#.....#..','.#....#.#.','.#...#.##.','.#..#.###.','.#.#.####.','..#.#####.','.#.######.','#.........'],
     7:['.........#','...####.#.','..#....#..','.#....#.#.','.#...#.##.','.#..#.###.','.#.#.####.','..#.####..','.#.####...','#.........'],
     8:['.........#','........#.','...####...','..#...#...','.#...#.##.','.#..#.###.','..##.###..','..#.###...','.#........','#.........'],
     9:['.........#','...#....#.','...##..#..','..#..##...','..#..#..#.','.#..#..##.','.#.#.####.','..#.####..','.#.####...','#.........']
    };
    shapes[i].forEach((row,y)=>[...row].forEach((c,x)=>{if(c==='#')ctx.fillRect(x,y,1,1)}));
   }
   // Pixel-aligned glyphs for fill, type, mirror and magnifier.
   const glyphs={
    4:[32,80,136,260,514,260,136,80,36,4],
    11:[0,120,204,390,390,510,390,390,390,0],
    13:[32,48,120,180,306,306,180,120,48,32],
    14:[60,66,129,129,129,66,188,384,768,512]
   };
   if(glyphs[i]){
    ctx.clearRect(0,0,10,10);
    glyphs[i].forEach((row,y)=>{for(let x=0;x<10;x++)if(row&(512>>x))ctx.fillRect(x,y,1,1)});
   }
   if(i===17){
    ctx.clearRect(0,0,10,10);
    [0b1110100110,0b1000100101,0b1000100101,0b1000100110,0b1000100101,0b1110111101].forEach((row,y)=>{for(let x=0;x<10;x++)if(row&(512>>x))ctx.fillRect(x,y+2,1,1)});
   }
   if(i===16){
    ctx.clearRect(0,0,10,10);
    const letters={U:[5,5,5,7],N:[5,7,7,5],D:[6,5,5,6],O:[7,5,5,7],C:[7,4,4,7],L:[4,4,4,7],R:[6,7,6,5]};
    [...(i===16?'UNDO':'CLR')].forEach((l,k)=>letters[l].forEach((row,y)=>{
     for(let x=0;x<3;x++)if(row&(4>>x))ctx.fillRect((k%2)*5+x+1,Math.floor(k/2)*5+y+1,1,1);
    }));
   }
 });
 const swatch=button(box,'Current colors',()=>emit('COLORPICKER'),()=>mixer(false));
 swatch.className='swatch';swatch.replaceChildren();const fg=el(swatch,'i','');
 const lamp=el(bar,'canvas','ivLamp');lamp.width=8;lamp.height=9;
 const readout=el(bar,'span','ivReadout');
 el(bar,'span','ivVersion','1.0 RC2');
 ['00111000','01000100','10000010','10010010','01010100','00111000','00111000','00000000','00111000'].forEach((row,y)=>[...row].forEach((c,x)=>{if(+c)lamp.getContext('2d').fillRect(x,y,1,1)}));
 const pages=el(box,'select','');pages.setAttribute('aria-label','HAM page');
 for(const letter of 'ABCDEFGHIJKLMNOP')el(pages,'option','',letter);
 pages.onchange=()=>{pages.blur();update()};
 const colors=el(box,'div','colors');
 const pager=el(box,'div','ivPager');
 for(const d of [-1,1]){
  if(d===1)pager.append(pages);
  const arrow=button(pager,d<0?'<':'>',()=>{});
  arrow.onclick=e=>{pages.selectedIndex=e.shiftKey?(d<0?0:15):Math.max(0,Math.min(15,pages.selectedIndex+d));update()};
 }
 function update(onlyPosition=false){
   const data=ImageFile.getCurrentFile()?.classic;
   const flags=[s.rotation!=null&&s.rotation+'°',s.perspective&&'3D',s.picking,s.grid&&'Grid',s.sym&&s.kind,s.commitStencil||s.showingStencil?'s':s.pageStencil?.()?.on&&'S',data?.background&&'B',s.process&&s.process!=='Off'&&'P',s.translucency&&'T',s.fill!=='Solid'&&s.fill,s.fill==='Line'&&String(s.angle),B.get()?.studio?.transform?.angle&&'Z'+B.get().studio.transform.angle].filter(Boolean);
   const pose=B.get()?.studio?.transform||{};
   const axis=pose&&s.perspective?(s.position&&s.xyz?s.xyz:[pose.xAngle||0,pose.yAngle||0,pose.angle||0]).join(','):'';
   if(s.aa)flags.push(s.aa===2?'A':'a');
   lamp.hidden=!s.light;
   const frame=ImageFile.getFrameCount()>1?' '+((s.previewFrame??ImageFile.getActiveFrameIndex())+1)+'/'+ImageFile.getFrameCount():'';
   const coords=s.coords&&s.pointer?' '+(s.pointer.x-(s.origin?.x??0))+','+(s.origin?(s.pointer.y-s.origin.y)*(s.originUL?1:-1):s.originUL?s.pointer.y:ImageFile.getCurrentFile().height-1-s.pointer.y):axis;
   if(readout.textContent!==coords)readout.textContent=coords;
   const caption=frame.trim()||'Triumph Paint';
   if(!titleTimer&&title.textContent!==caption)title.textContent=caption;
   title.style.marginRight=frame&&!titleTimer?'min(calc('+Math.max(0,78-frame.trim().length*6)+' * var(--u)),14vw)':'';
   const info=modes[s.mode]+(data?.scratch?' Scratch':'')+(flags.length?' '+flags.join(' '):'');
   if(info!==mode.textContent)mode.textContent=info;
   if(onlyPosition===true)return;
   const pal=P.get();if(!pal)return;
   sample.hidden=s.fill==='Solid';
   if(!sample.hidden){
    const d=sample.getContext('2d');d.imageSmoothingEnabled=false;d.clearRect(0,0,24,8);
    if(['Brush','Wrap','Pattern','Perspective'].includes(s.fill))d.drawImage(s.fill==='Perspective'&&s.project?.()||s.fill==='Pattern'&&s.pattern||B.mask(),0,0,24,8);
    else{
     const bands=P.getColorRanges(),fg=P.getDrawColorIndex();
     const band=bands?.[s.range]??bands?.find(b=>registers(b).includes(fg)&&b.high>b.low)??bands?.[0];
     const a=band?.low??fg,z=band?.high??P.getBackColorIndex();
     for(let y=0;y<8;y++)for(let x=0;x<24;x++){
      const u=x/23,v=y/7,r=Math.hypot(u-.5,v-.5)*2,angle=(s.angle||0)*Math.PI/180;
      let t=({Vertical:v,Radial:r,Circular:r,Shape:2*Math.min(u,v,1-u,1-v),Contours:r,Highlight:Math.sqrt(r),Line:.5+(u-.5)*Math.cos(angle)+(v-.5)*Math.sin(angle)})[s.fill]??u;
      t=Math.max(0,Math.min(1,t));if(s.wrap)t=t*2%1;if(band?.reverse)t=1-t;
      const color=band?.stops?.length?rampColor(band.stops,pal,t*100):pal[Math.round(a+(z-a)*t)];
      d.fillStyle='rgb('+(color||pal[0])+')';d.fillRect(x,y,1,1);
     }
    }
   }
   const rgb=c=>Array.isArray(c)?'rgb('+c.slice(0,3).join(',')+')':c;
   body.style.setProperty('--paper',cfg('ink')?rgb(pal[1]||'#bbb'):'#b9bdc1');
   body.style.setProperty('--pen',cfg('ink')?rgb(pal[0]):'#080b13');
   body.dataset.ivTool=Editor.getCurrentTool()===C.COLORPICKER?'picker':current()===4?'fill':'draw';
   for(const b of menu.querySelectorAll('button')){if(b.check)b.classList.toggle('checked',!!b.check());if(b.disable)b.disabled=b.disable()}
   [...tools.children].forEach((b,i)=>{
    if(i===10){
     const polygon=s.picking==='Polygon';
     if(b.dataset.polygon!==String(polygon)){
      b.dataset.polygon=String(polygon);
      const ctx=b.querySelector('canvas').getContext('2d');ctx.clearRect(0,0,10,10);
      const pts=polygon?[[1,7],[3,1],[8,4],[7,8],[1,7]]:[[1,1],[8,1],[8,8],[1,8],[1,1]];
      for(let k=1;k<pts.length;k++)for(let j=0;j<7;j+=2){
       const pos=n=>Math.round(pts[k-1][n]+(pts[k][n]-pts[k-1][n])*j/7);ctx.fillRect(pos(0),pos(1),1,1);
      }
     }
    }
    const on=i===12?s.grid:i===13?s.sym:i===14?view.split()||s.place==='lens':current()===i;
    b.classList.toggle('chosen',on);b.classList.toggle('filled',Options.isFill());b.setAttribute('aria-pressed',on);
   });
   [...brushes.children].forEach((b,j)=>b.classList.toggle('activeBrush',B.get().element?.index===presets[j]));
   fg.style.background=P.getDrawColor();swatch.style.background=P.getBackgroundColor();
   colors.style.gridTemplateColumns='repeat('+(pal.length>32?8:4)+',1fr)';
   const ham=data?.format?.colors==='HAM6';pager.hidden=pages.hidden=!ham;
   const start=ham?16*pages.selectedIndex:0;
   const shown=ham?Array.from({length:16},(_,i)=>start?data.colorSet?.[start+i]:pal[i]):pal;
   if(colors.children.length!==shown.length||Number(colors.dataset.start)!==start){
    colors.dataset.start=start;
    colors.replaceChildren();
    shown.forEach((c,i)=>{
     const choose=back=>{
      if(start){const color=ImageFile.getCurrentFile().classic.colorSet?.[start+i];if(color)P.setColor(color,back,true)}
      else if(s.maskPick)s.maskPick(i,back);
      else if(back)P.setBackIndex(i);else P.setColorIndex(i);
     };
     const b=button(colors,'Color '+(start+i),()=>choose(false),()=>choose(true));
     b.replaceChildren();
    });
   }
   shown.forEach((c,i)=>{const b=colors.children[i];b.disabled=!c;b.style.background=c?rgb(c):'repeating-linear-gradient(45deg,#999 0 2px,#bbb 2px 4px)';b.classList.toggle('selected',!start&&i===P.getDrawColorIndex())});
 }
 for(const key of ['framesChanged','timelineChanged','toolChanged','drawColorChanged','backgroundColorChanged','paletteChanged','imageSizeChanged','brushOptionsChanged'])Bus.on(E[key],()=>queueMicrotask(update));
 Bus.on(E.brushOptionsChanged,()=>{if(B.get().type==='brush')previousBrush={...B.get()}});
 Bus.on(E.toolChanged,()=>{Options.polygon=false;view.cancel()});
 Bus.on(E.imageSizeChanged,()=>{
  view.cancel();mixer.dismiss();
  extra.brush.sync();
  if(!body.classList.contains('classic'))return;
  if(view.split())view.magnify();
  view.resetPointer();layout();
  if(!s.sym){
   const {width,height}=ImageFile.getCurrentFile();
   s.lastStamp=null;s.cx=Math.floor(width/2);s.cy=Math.floor(height/2);
  }
 });
 window.addEventListener('pointerdown',e=>{
  if(!body.classList.contains('classic')||!body.classList.contains('noBar')||e.button!==2)return;
  const top=root.getBoundingClientRect().top;
  if(e.clientX>=root.getBoundingClientRect().left&&e.clientX<root.getBoundingClientRect().right&&e.clientY>=top&&e.clientY<top+1){e.stopImmediatePropagation();dragging=true;open(null)}
 },{capture:true});
 window.addEventListener('keydown',e=>{
   if(!body.classList.contains('classic')||e.isComposing||e.key==='Process'||e.key==='Unidentified')return;
   if(s.showingStencil)return;
   if(s.maskPick&&e.key==='Escape'){e.stopImmediatePropagation();dlg.close();return}
   if(Modal.isVisible()||dlg.open||Text.isEditing()||document.querySelector('dialog:modal'))return;
   const key=e.key.toLowerCase(),shift=e.shiftKey;
   if(key===','&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&!e.target.closest('input,textarea,[contenteditable]')){
    const mix=document.querySelector('dialog.mixer[open]:not(.arrange)');
    if(mix){e.preventDefault();e.stopImmediatePropagation();mix.pickColor();return}
   }
   if(e.target.closest('input,textarea,select,[contenteditable],.free-panel,.modalwindow')&&!e.target.closest('dialog:not([open])')&&key!=='escape')return;
   if(e.target.closest('dialog[open]')&&!(e.target.closest('.mixer')&&['p','escape'].includes(key)))return;
   if(e.target.closest('button')&&['Enter',' '].includes(e.key)&&e.target.matches(':focus-visible')&&e.target.closest('dialog,nav'))return;
   if(e.key==='Tab'&&e.target.closest('nav,dialog'))return;
   if(e.key===' '&&view.abortStroke()){e.preventDefault();e.stopImmediatePropagation();return}
   const altGr=e.getModifierState?.('AltGraph')||e.ctrlKey&&e.altKey;
   const brackets=['[',']','{','}'].includes(key);
   if(altGr&&!brackets)return;
   if(view.inPage()){
    if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&(/^(Arrow|Enter|Escape)/.test(e.key))){
     e.preventDefault();e.stopImmediatePropagation();view.pageKey(e.key,shift);
    }
    return;
   }
   if(!altGr&&keyboard.handle(e))return;
   if(e.key==='Dead'&&!e.altKey)return;
   if(!altGr&&(e.ctrlKey||e.metaKey)){
    if(e.ctrlKey&&!e.metaKey&&!shift&&!e.altKey&&e.key.startsWith('Arrow')){
     const r=root.getBoundingClientRect(),dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
     root.style.translate='none';const a=root.getBoundingClientRect();
     const clampOffset=(p,d,n,max)=>Math.max(0,Math.min(max-n,p+d));
     root.style.translate=(clampOffset(r.left,dx,a.width,innerWidth)-a.left)+'px '+(clampOffset(r.top,dy,a.height,innerHeight)-a.top)+'px';
     e.stopImmediatePropagation();e.preventDefault();return;
    }
    return;
   }
   if(!e.altKey&&(e.code==='Delete'||e.code==='Help')){
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat){if(e.code==='Delete')body.classList.toggle('ivNoArrow');else{tool(1);preset(0)}}
    return;
   }
   if(key==='escape'&&s.gesture?.onEscape){e.preventDefault();e.stopImmediatePropagation();const resume=s.gesture.onEscape;view.cancel();resume();return}
   if(key==='escape'){s.perspective=false;extra.anim.stop();view.cancel();mixer.dismiss();close();body.classList.remove('showPanels');update();return}
   if(brackets&&(!e.altKey||altGr)){
    const delta=key==='['||key==='{'?-1:1,n=P.get().length;
    if(key==='['||key===']')P.setColorIndex((P.getDrawColorIndex()+delta+n)%n);
    else P.setBackIndex((P.getBackColorIndex()+delta+n)%n);
    e.preventDefault();e.stopImmediatePropagation();return;
   }
   if(e.altKey&&(e.key.startsWith('Arrow')||shift))return;
   const shortcutsIV=e.altKey?{Slash:()=>s.aa=((s.aa||0)+1)%3,
    KeyR:()=>extra.changeRange(0),BracketLeft:()=>extra.changeRange(-1),BracketRight:()=>extra.changeRange(1)}:
    {Backquote:()=>{const item=extra.stencil.find(([name])=>name===(shift?'Make':'On / Off'));if(!item[3]?.())item[1]()},Backslash:()=>{if(shift){s.coords=!s.coords;localStorage['tp.coords']=+s.coords}else s.position=!s.position}};
   if(shortcutsIV[e.code]){e.preventDefault();e.stopImmediatePropagation();shortcutsIV[e.code]();update();return}
   if(!e.altKey&&key==='/'){e.preventDefault();e.stopImmediatePropagation();tool(13);return}
   if(extra.anim.hotkey?.(e)||extra.brush.hotkey(e)){e.preventDefault();e.stopImmediatePropagation();update();return}
   if(e.altKey)return;
   if(shift&&key.startsWith('arrow')){
    e.preventDefault();e.stopImmediatePropagation();
    view.scrollPage(Number(key==='arrowright')-Number(key==='arrowleft'),Number(key==='arrowdown')-Number(key==='arrowup'));return;
   }
   if(key==='i')s.iHeld=true;
   const shortcuts={s:0,d:1,v:2,q:3,f:4,r:6,c:7,e:8,b:10,t:11,g:12};
   if(key===' '&&view.finishPolygon()){}
   else if(key==='g'&&shift&&s.pointer){assign({ox:s.pointer.x,oy:s.pointer.y,grid:true});update()}
   else if(key in shortcuts)tool(shortcuts[key],shift&&'vfbt'.includes(key),shift&&'drce'.includes(key));
   else if(key==='a')repeat?.();
   else if(key==='k'&&shift)clear();
   else if(key==='u')tool(16,shift);
   else if(key==='m')view.magnify(true);
   else if(key==='n')view.center();
   else if(key==='>'||key==='<')view.scale(key==='>'?1:-1);
   else if(key.startsWith('arrow'))view.scroll(key==='arrowleft'?-4:key==='arrowright'?4:0,key==='arrowup'?-4:key==='arrowdown'?4:0);
   else if(['=','+','-','_'].includes(key)){
    const b=B.get(),delta={'=':1,'+':2,'-':-1,'_':-2}[key];
    const w=Math.max(1,Math.min(512,b.width+delta));
    if(b.studio){
     const ratio=b.studio.transform?.keyRatio||b.height/b.width;
     B.studioTransform({width:w,height:Math.max(1,Math.round(w*ratio)),keyRatio:ratio});
    }else B.setSize(w);
   }
   else if(key==='.')preset(0);
   else if(key===',')emit('COLORPICKER');
   else return;
   e.preventDefault();e.stopImmediatePropagation();
 },true);
 window.addEventListener('keyup',e=>{if(e.code==='KeyI')s.iHeld=false},true);
 window.addEventListener('blur',()=>s.iHeld=false);
 window.addEventListener('resize',layout);
 layout();offline(status);bitmapHeader(bar);

}
