import {backgroundColors} from './classicBackground.js';
import {classicFiles} from './classicFiles.js';
import Bus from './util/eventbus.js';
import {cells,sample} from './ranges.js';
import {screenFormat} from './classicFormat.js';
import {effects} from './classicEffects.js';
import File from './image.js';
import {EVENT as E} from './enum.js';
import P from './ui/palette.js';
import History from './services/historyservice.js';
import Layer from './ui/layer.js';
import {brushTools,pixels,decode,surface} from './classicBrush.js';
import {animation} from './classicAnimation.js';
import {raster} from './classicRaster.js';

function snapshot(c,data){
 let str='';
 for(let i=0;i<data.length;i+=16384)str+=String.fromCharCode(...data.subarray(i,i+16384));
 return {width:c.width,height:c.height,bytes:btoa(str)};
}
export function studio(options,menus){
 const {s,view,update,el,button,dialog,dlg,form}=options;
 const doc=()=>File.getCurrentFile(),state=()=>doc().classic??={version:2};
 function save(){File.dirty=true;File.autoSave();update()}
 async function apply(after){
  const before=File.clone();
  await File.restore(after,true);History.add(E.imageHistory,before,after);save();
 }
 const brush=brushTools({...options,state,save});
 s.screenSize=screenSize;s.sharedPage=sharedPage;
 const anim=animation({...options,brush,state,save,apply,scope});
 function modify(key,value){
  const change=v=>()=>{state()[key]=v;save()};
  const undo=change(state()[key]),redo=change(value);redo();History.add(E.paletteHistory,undo,redo);
 }
 function make(){
  dialog('Stencil - protect colors');
  const grid=el(dlg,'div','mixgrid'),selected=new Set(state().stencil?.selected??[P.getDrawColorIndex()]);
  P.get().forEach((color,i)=>{
   const b=button(grid,'Index '+i,()=>{
    if(selected.has(i))selected.delete(i);else selected.add(i);
    b.classList.toggle('selected',selected.has(i));
   });
   b.replaceChildren();b.style.background='rgb('+color.slice(0,3)+')';b.classList.toggle('selected',selected.has(i));
  });
  const ham=state().format?.colors==='HAM6';
  const preview=el(dlg,'canvas','stencilPreview');preview.width=doc().width;preview.height=doc().height;
  const ctx=preview.getContext('2d'),im=pixels(File.getCanvas());
  let fine=false,tolerance;
  if(ham){
   const label=el(dlg,'label','field','Tolerance');tolerance=el(label,'input','');
   Object.assign(tolerance,{type:'number',min:0,max:48,value:4});
   const tune=button(dlg,'Fine Tune',()=>{fine=!fine;tune.classList.toggle('checked',fine)});
  }
  function display(){
   ctx.putImageData(im,0,0);ctx.fillStyle='#ff00ff88';
   const bits=atob(makeMask([...selected]).bytes);
   for(let i=0;i<bits.length;i++)if(bits.charCodeAt(i))ctx.fillRect(i%preview.width,Math.floor(i/preview.width),1,1);
  }
  grid.addEventListener('click',display);button(dlg,'Show',()=>show(makeMask([...selected]),true));display();
  preview.oncontextmenu=e=>e.preventDefault();
  dlg.close();dlg.show();
  function choosePoint(x,y,right){

   const hint=File.classicIndices()?.[y]?.[x];
   const rgb=[...im.data.slice(4*(x+y*preview.width),4*(x+y*preview.width)+3)];
   function choose(c){
    const i=P.get()[hint]?.slice(0,3).join()===c.join()?hint:P.get().findIndex(p=>p.slice(0,3).join()===c.join()),key=i<0?c.join():i;
    if(right)selected.delete(key);else selected.add(key);
    grid.children[i]?.classList.toggle('selected',selected.has(key));
   }
   choose(rgb);
   const seen=new Set();
   if(ham&&!fine)for(let j=0;j<im.data.length;j+=4){
    const k=im.data[j]*65536+im.data[j+1]*256+im.data[j+2];
    if(seen.has(k))continue;seen.add(k);
    if(rgb.reduce((sum,v,k)=>sum+Math.abs(v-im.data[j+k]),0)<=17*Math.min(48,+tolerance.value))choose([...im.data.slice(j,j+3)]);
   }
   display();
  };
  button(dlg,'Clear',()=>{selected.clear();display();for(const b of grid.children)b.classList.remove('selected')});
  button(dlg,'Invert',()=>{
   if(ham){
    const extra=new Set(),base=new Set(P.get().map(c=>c.slice(0,3).join()));
    for(let j=0;j<im.data.length;j+=4)if(im.data[j+3]){
     const rgb=im.data.subarray(j,j+3).join();
     if(!base.has(rgb))extra.add(rgb);
    }
    for(const rgb of extra)if(!selected.delete(rgb))selected.add(rgb);
   }
   [...grid.children].forEach((b,i)=>{if(!selected.delete(i))selected.add(i);b.classList.toggle('selected',selected.has(i))});display();
  });
  preview.onpointerdown=e=>choosePoint(Math.floor(e.offsetX*preview.width/preview.clientWidth),Math.floor(e.offsetY*preview.height/preview.clientHeight),e.button===2);
  s.maskPick=(p,right)=>{
   if(typeof p==='number'){
    if(selected.has(p)===!!right)grid.children[p]?.click();
   }else choosePoint(p.x,p.y,right);
  };
  const cleanup=()=>{if(!dlg.open||!preview.isConnected){s.maskPick=null;dlg.removeEventListener('close',cleanup)}};
  dlg.addEventListener('close',cleanup);
  button(dlg,'Make',()=>{
   modify('stencil',makeMask([...selected]));dlg.close();
  });
  button(dlg,'Cancel',()=>dlg.close());
 }
 function show(m=state().stencil,restore=false){
  const data=atob(m.bytes),overlays=[];
  if(restore)dlg.style.visibility='hidden';
  for(const target of document.querySelectorAll('.maincanvas')){
   const c=surface(m.width,m.height);c.className='ivPreview';target.parentElement.append(c);overlays.push(c);
   const ctx=c.getContext('2d');ctx.fillStyle='#000a';ctx.fillRect(0,0,c.width,c.height);
   ctx.fillStyle='#ffffff80';
   for(let i=0;i<data.length;i++)if(!!data.charCodeAt(i)!==!!m.invert){
    ctx.clearRect(i%m.width,Math.floor(i/m.width),1,1);
    ctx.fillRect(i%m.width,Math.floor(i/m.width),1,1);
   }
  }
  s.showingStencil=true;update();
  const dismiss=e=>{
   if(e.type==='keydown'&&e.key!=='Escape')return;
   e.stopImmediatePropagation();e.preventDefault();
   for(const c of overlays)c.remove();
   s.showingStencil=false;if(restore)dlg.style.visibility='';
   window.removeEventListener('pointerdown',dismiss,true);window.removeEventListener('keydown',dismiss,true);update();
  };
  window.addEventListener('pointerdown',dismiss,true);window.addEventListener('keydown',dismiss,true);
 }
 const noStencil=()=>!s.pageStencil();
 const stencil=[['Make',make],['On / Off',()=>modify('stencil',{...state().stencil,on:!state().stencil.on}),()=>s.pageStencil()?.on,noStencil],
  ['Invert',()=>modify('stencil',{...state().stencil,invert:!state().stencil.invert}),()=>s.pageStencil()?.invert,noStencil],['Show',()=>show(s.pageStencil()),null,noStencil],['Free stencil',()=>modify('stencil',null),null,noStencil]];
 const background=[['Fix',()=>{const c=File.getActiveLayerDocCanvas();modify('background',{...snapshot(c,pixels(c).data),rows:structuredClone(File.classicIndices()),layer:File.getActiveLayer().id})},()=>!!state().background],['Free background',()=>modify('background',null),null,()=>!state().background]];
 function page(){
  const copy=File.clone(),image=copy.image;const indices=image.classic?.indices,maps=image.classic?.maps;delete image.classic;
  const local={};
  for(const key of ['format','colorSet','previousPalette','background','stencil','dppv','perspectiveCenter','gridOrigin'])local[key]=structuredClone(state()[key]);
  return {image,indices,maps,local,view:view.viewport(),palette:copy.palette,bg:P.getBackColorIndex(),fg:P.getDrawColorIndex(),
   rows:structuredClone(File.classicIndices()),background:P.get()[P.getBackColorIndex()],preview:File.getCanvas().toDataURL()};
 }
 function paletteMode(){
  const m=state();
  return m.paletteMode??(m.spare?.palette&&JSON.stringify(m.spare.palette)!==JSON.stringify(P.get())?'separate':'shared');
 }
 // The inactive page is serialized. Resolve its indexed colors on demand,
 // so Undo can restore the original palette without editing the snapshot.
 async function sharedPage(page,previewOnly=false){
  const pal=P.get();
  if(!page||paletteMode()==='separate'||JSON.stringify(page.palette)===JSON.stringify(pal))return page;
  const out=structuredClone(page),lookup=new Map();
  page.palette?.forEach((c,i)=>{const k=c.slice(0,3).join();if(!lookup.has(k))lookup.set(k,i)});
  async function remap(url,rows,dx=0,dy=0){
   const c=await decode(url),im=pixels(c),d=im.data;
   for(let i=0;i<d.length;i+=4)if(d[i+3]){
    const key=d.subarray(i,i+3).join(),hint=rows?.[Math.floor(i/4/c.width)+dy]?.[i/4%c.width+dx];
    const index=page.palette?.[hint]?.slice(0,3).join()===key?hint:lookup.get(key);
    if(pal[index])d.set(pal[index].slice(0,3),i);
   }
   c.getContext('2d').putImageData(im,0,0);return c.toDataURL();
  }
  async function walk(layer,x=0,y=0){
   if(layer.locked||layer.vector)return;
   x+=Math.round(layer.x||0);y+=Math.round(layer.y||0);
   if(layer.layers){for(const l of layer.layers)await walk(l,x,y)}
   else if(layer.canvas)layer.canvas=await remap(layer.canvas,out.maps?.[layer.id]||out.indices,x,y);
  }
  if(!previewOnly)for(const t of out.image.timeline.tracks)if(!t.locked&&!t.mask)
   for(const k of t.keys)for(const l of k.cel?.layers||[])await walk(l);
  if(out.local?.background)out.local.background=backgroundColors(out.local.background,page.palette,pal);
  out.preview=await remap(out.preview,out.rows);out.palette=structuredClone(pal);
  return out;
 }
 function screenSize(){
  const f=state().format||{},pal=f.standard!=='NTSC',max=f.overscan==='Max',over=f.overscan&&f.overscan!=='Off';
  return {width:(max?368:over?352:320)*(f.mode==='High Res'?2:1),
   height:(pal?(max?290:over?284:256):(max?242:over?240:200))*(f.lace==='On'?2:1)};
 }
 async function swap(discard=false){
  anim.stop();
  const owner=doc(),after=File.clone(),spare=page(),mode=paletteMode(),other=await sharedPage(state().spare);
  if(owner!==doc())return;
  if(other){
   if(other.palette)after.palette=structuredClone(other.palette);
   after.image=structuredClone(other.image);
  }else{
   const {width,height}=screenSize();Object.assign(after.image,{width,height});
   after.image.timeline.tracks=[{name:'Spare',keys:[{frame:0,type:'content',cel:{layers:[Layer(width,height,'Spare').clone(true)]}}]}];
   after.image.activeTrackIndex=after.image.activeFrameIndex=after.image.activeLayerIndex=0;after.image.activeLayerPath=[0];
  }
  const local=other?.local||{format:state().format,stencil:null,background:null,dppv:null,perspectiveCenter:null,gridOrigin:null};
  if(!other)delete after.image.timeline.frameTicks;
  after.image.classic={...structuredClone(state()),...local,scratch:!discard&&!state().scratch&&File.getFrameCount()>1,paletteMode:mode,indices:other?.indices,maps:other?.maps,spare:discard?null:spare};
  return apply(after).then(()=>{
   view.restoreViewport(other?.view);
   if(other?.bg!=null&&P.get()[other.bg])P.setBackIndex(other.bg);
   if(other?.fg!=null&&P.get()[other.fg])P.setColorIndex(other.fg);
  });
 }
 function scope(title,fn){
  const n=File.getFrameCount(),i=File.getActiveFrameIndex();
  if(n===1)return fn(0,0);
  const f=form(title,{scope:['Frames','Current',['Current','Range','All']],first:['First',i+1],last:['Last',n]},v=>{
   if(v.scope==='Current')return fn(i,i);
   return v.scope==='All'?fn(0,n-1):fn(Math.min(v.first,v.last)-1,Math.max(v.first,v.last)-1);
  });
  f.first.max=f.last.max=n;
  f.scope.onchange=()=>f.first.disabled=f.last.disabled=f.scope.value!=='Range';f.scope.onchange();
 }
 async function merge(front,first,last){
  const spare=await sharedPage(state().spare,true),c=await decode(spare.preview),after=File.clone();
  const {width,height}=doc(),keys=[];
  for(let frame=first;frame<=last;frame++){
   const layer=Layer(width,height,'Spare'),ctx=layer.getContext();
   ctx.drawImage(c,0,0);
   const image=pixels(ctx.canvas),d=image.data,base=pixels(File.getCanvas(frame)).data;
   const bg=P.getBackColorIndex(),pal=P.get();
   const rows=File.withPreviewFrame(frame,()=>File.classicIndices());
   function empty(a,j,table,idx,hint){
    if(!a[j+3])return true;
    const matches=n=>table[n]?.every((v,k)=>k>2||v===a[j+k]);
    return matches(hint)?hint===idx:matches(idx);
   }
   for(let j=0;j<d.length;j+=4){
    const x=j/4%width,y=Math.floor(j/4/width);
    if(front&&empty(d,j,spare.palette||pal,spare.bg??bg,spare.rows?.[y]?.[x])||
     !front&&!empty(base,j,pal,bg,rows?.[y]?.[x]))d[j+3]=0;
   }
   ctx.putImageData(image,0,0);
   keys.push({frame,type:'content',cel:{layers:[layer.clone(true)]}});
  }
  if(last+1<File.getFrameCount())keys.push({frame:last+1,type:'content',cel:{layers:[Layer(width,height,'Blank').clone(true)]}});
  after.image.timeline.tracks.push({name:'Spare',keys});
  await apply(after);
 }
 async function copyPage(){
  const src=page(),v=src.view,owner=doc(),after=File.clone(),m=after.image.classic??={version:2};
  const dest=await sharedPage(state().spare);
  m.paletteMode=paletteMode();
  const {width,height}=dest?.image||screenSize(),x=dest?.view?.x||0,y=dest?.view?.y||0;
  const w=Math.min(v.w,width-x),h=Math.min(v.h,height-y);
  if(w<=0||h<=0)return;
  const layer=Layer(width,height,'Copy to Spare'),ctx=layer.getContext();
  ctx.fillStyle='rgb('+src.background.slice(0,3)+')';ctx.fillRect(x,y,w,h);
  ctx.drawImage(await decode(src.preview),v.x,v.y,w,h,x,y,w,h);
  const out=dest||src;
  if(!dest){
   Object.assign(out.image,{width,height});out.local={format:state().format};
   out.image.timeline.tracks=[];delete out.image.timeline.frameTicks;
   out.image.activeFrameIndex=0;out.maps=out.indices=undefined;
   out.view=null;
  }
  const frame=out.image.activeFrameIndex||0,tracks=out.image.timeline.tracks;
  const keys=[{frame,type:'content',cel:{layers:[layer.clone(true)]}}];
  if(tracks.some(t=>t.keys.some(k=>k.frame>frame)))keys.push({frame:frame+1,type:'content',cel:{layers:[Layer(width,height,'End').clone(true)]}});
  out.image.activeTrackIndex=tracks.length;out.image.activeLayerIndex=0;out.image.activeLayerPath=[0];
  tracks.push({name:'Copy to Spare',keys});
  const c=dest?await decode(dest.preview):surface(width,height);
  c.getContext('2d').drawImage(ctx.canvas,0,0);
  out.preview=c.toDataURL();const rows=structuredClone(dest?.rows||[]);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)(rows[y+j]??=[])[x+i]=src.rows?.[j+v.y]?.[i+v.x]??-1;
  out.rows=rows;(out.maps??={})[keys[0].cel.layers[0].id]=structuredClone(rows);m.spare=out;
  if(doc()===owner)await apply(after);
 }
 const spare=[['Swap page',swap],['Delete This Page',()=>{
  dialog('Delete This Page?');
  button(dlg,'Delete',async()=>{dlg.close();await swap(true)});
  button(dlg,'Cancel',()=>dlg.close());
 },null,()=>!state().spare],['Copy page',copyPage],...['Merge front','Merge back'].map((name,i)=>[name,()=>scope(name,(a,b)=>merge(!i,a,b)),null,()=>!state().spare])];
 function ranges(){
  if(P.isCycling())P.cycle();
  const owner=doc(),list=structuredClone(P.getColorRanges()||[]),pal=P.get();
  let n=Math.min(7,s.range||0),stops,selected;
  dialog('Range');
  const row=el(dlg,'div','mixgrid'),bar=el(dlg,'div','rangeBar'),preview=el(dlg,'div','rangePreview');
  let index=P.getDrawColorIndex();
  pal.forEach((rgb,i)=>{
   const b=button(row,'Index '+i,()=>{index=i;selected=lifted=null;draw()});b.replaceChildren();b.style.background='rgb('+rgb+')';
  });
  function slider(name,min,max){
   const label=el(dlg,'label','field',name),f=el(label,'input','');f.type='range';f.min=min;f.max=max;f.setAttribute('aria-label',name);
   const out=el(label,'output','');f.oninput=()=>{out.value=f.value};return f;
  }
  const number=slider('Range',1,8),rate=slider('Rate',0,63),dither=slider('Dither',0,100);
  // Approximate the non-uniform IV slider. Retain exact imported rates until edited.
  const fpsAt=n=>n?Math.round(16384*2**((n-63)/8))*60/16384:0;
  const rateAt=fps=>Array.from({length:64},(_,i)=>i).reduce((a,b)=>Math.abs(fpsAt(a)-fps)<=Math.abs(fpsAt(b)-fps)?a:b);
  let reverse,random,speed,rateChanged=false,lifted;
  const bead=el(dlg,'span','rangeBead');bead.style.cssText='display:inline-block;width:1em;height:1em;border:2px solid;vertical-align:middle';
  bar.before(bead);
  rate.addEventListener('input',()=>{rateChanged=true;speed=fpsAt(+rate.value)});
  const dispose=new AbortController();
  dlg.addEventListener('close',()=>dispose.abort(),{once:true});
  dlg.addEventListener('pointerdown',e=>{
   if(!bead.isConnected||!lifted||bar.contains(e.target)||e.target.closest('button,input'))return;
   stops=stops.filter(p=>p!==lifted);lifted=selected=null;draw();
  },{signal:dispose.signal});
  const actual=el(dlg,'div','rangePreview');actual.title='Palette';preview.title='Ideal';
  const frame=pixels(File.getCanvas()),rows=File.classicIndices();
  const layers=Array.from(document.querySelectorAll('.maincanvas'),c=>{
   const overlay=el(c.parentNode,'canvas','ivPreview');
   overlay.width=c.width;overlay.height=c.height;return overlay;
  });
  dlg.addEventListener('close',()=>layers.forEach(l=>l.remove()),{once:true});
  const indexByRGB=new Map(pal.map((color,i)=>[color.slice(0,3).join(),i]));
  const offsets=pal.map(()=>[]);
  for(let j=0;j<frame.data.length;j+=4){
   if(!frame.data[j+3])continue;
   const rgb=frame.data.subarray(j,j+3).join(),hint=rows?.[Math.floor(j/4/frame.width)]?.[j/4%frame.width];
   offsets[pal[hint]?.slice(0,3).join()===rgb?hint:indexByRGB.get(rgb)]?.push(j);
  }
  const sampleFrame=new ImageData(frame.width,frame.height);
  let phase=0;
  function cycle(){
   const ids=stops.map(p=>p.index),seq=stops.map(p=>p.rgb||pal[p.index]||pal[0]);
   const shift=reverse?phase:-phase;
   ids.forEach((id,i)=>row.children[id]&&(row.children[id].style.background='rgb('+seq[((i+shift)%seq.length+seq.length)%seq.length]+')'));
   sampleFrame.data.fill(0);
   ids.forEach((id,i)=>{
    const color=seq[((i+shift)%seq.length+seq.length)%seq.length];
    for(const j of offsets[id]||[]){
     sampleFrame.data.set(color,j);sampleFrame.data[j+3]=255;
    }
   });
   for(const layer of layers)layer.getContext('2d').putImageData(sampleFrame,0,0);
   if(!phase){
    actual.replaceChildren();
    if(stops.length){
     const canvas=el(actual,'canvas','');canvas.width=240;canvas.height=12;canvas.style.cssText='width:100%;height:100%;image-rendering:pixelated';
     const range={stops,reverse,low:Math.min(...ids.filter(Number.isInteger)),high:Math.max(...ids.filter(Number.isInteger))};
     const test=raster({...s,fill:'Horizontal',rangePreview:range,sym:false,wrap:false,process:'Off',translucency:0,random,dither:random?+dither.value:0},false);
     if(test){
      const ctx=canvas.getContext('2d');
      for(let x=0;x<240;x++)for(let y=0;y<12;y++){
       const rgb=test.previewColor(x/239,x,y);
       ctx.fillStyle='rgb('+rgb+')';ctx.fillRect(x,y,1,1);
      }
     }
    }
   }
  }
  rate.addEventListener('input',()=>{if(!+rate.value){phase=0;cycle()}});
  let last=0;
  function tick(now){
   if(!actual.isConnected||!dlg.open)return;
   if(speed&&now-last>=1000/speed){last=now;phase++;cycle()}
   requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  dither.addEventListener('input',()=>draw());
  const rev=button(dlg,'Reverse',()=>{reverse=!reverse;draw()}),rand=button(dlg,'Random',()=>{random=!random;draw()});
  function draw(){
   dither.disabled=!random;
   const color=lifted?.rgb||pal[index]||pal[0];
   bead.style.background='rgb('+color+')';
   bar.style.cursor='url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15"><circle cx="7" cy="7" r="6" fill="rgb('+color+')" stroke="white"/></svg>')+'") 7 7, pointer';
   phase=0;pal.forEach((c,i)=>row.children[i].style.background='rgb('+c+')');
   cycle();rev.classList.toggle('checked',reverse);rand.classList.toggle('checked',random);
   [...row.children].forEach((b,i)=>b.classList.toggle('selected',i===index));
   bar.replaceChildren();
   for(const p of stops){
    const b=button(bar,(p.index??'RGB')+' @ '+Math.round(p.at)+'%',()=>{selected=p;index=p.index??index});
    b.replaceChildren();b.style.left=p.at+'%';b.style.background='rgb('+(p.rgb||pal[p.index])+')';
    b.onpointerdown=e=>{selected=lifted=p;index=p.index??index;e.stopPropagation();bar.setPointerCapture(e.pointerId);draw()};
   }
   preview.style.background=stops.length?'linear-gradient(to '+(reverse?'left':'right')+','+Array.from({length:101},(_,i)=>'rgb('+sample(stops,pal,i)+')').join(',')+')':'black';
  }
  function pointer(e){
   const r=bar.getBoundingClientRect();
   if(e.type==='pointerdown'){
    if(lifted){selected=lifted;lifted=null}
    else{if(stops.length>=32)return;selected={index};stops.push(selected)}
    bar.setPointerCapture(e.pointerId);
   }
   if(!selected||!bar.hasPointerCapture(e.pointerId))return;
   if(e.type==='pointermove')lifted=null;
   selected.at=Math.min(100,Math.max(0,100*(e.clientX-r.left)/r.width));
   stops.sort((a,b)=>a.at-b.at);draw();
  }
  bar.onpointerdown=bar.onpointermove=pointer;
  function load(){
   const r=list[n];selected=null;stops=(r?.stops||cells(r)).map(c=>({...c}));reverse=!!r?.reverse;random=!!r?.random;
   lifted=null;rateChanged=false;speed=r?.fps??10;
   number.value=n+1;rate.value=rateAt(speed);dither.value=r?.dither||0;
   for(const f of [number,rate,dither])f.nextSibling.value=f.value;
   draw();
  }
  function store(){
   const seq=stops.map(p=>p.index).filter(Number.isInteger);
   while(list.length<=n)list.push({low:0,high:0,active:false,stops:[],fps:10});
   list[n]={low:seq.length?Math.min(...seq):0,high:seq.length?Math.max(...seq):0,active:!!seq.length&&speed>0&&(rateChanged||!list[n].stops?.length&&list[n].low===list[n].high||!!list[n].active),stops,reverse,random,dither:+dither.value,fps:speed};
  }
  let undoRange;
  const remember=()=>{store();undoRange=structuredClone(list[n])};
  dlg.addEventListener('pointerdown',function checkpoint(e){
   if(!number.isConnected){dlg.removeEventListener('pointerdown',checkpoint,true);return}
   if(e.target.textContent!=='Undo')remember();
  },true);
  button(dlg,'Undo',()=>{if(undoRange){const old=undoRange;remember();list[n]=old;load()}});
  number.oninput=()=>{store();n=+number.value-1;load()};
  button(dlg,'Remove',()=>{stops=stops.filter(p=>p!==selected);lifted=null;draw()});
  button(dlg,'Clear',()=>{stops=[];lifted=null;draw()});
  const show=button(dlg,'Show',()=>{
   actual.hidden=preview.hidden=!preview.hidden;show.classList.toggle('checked',!preview.hidden);
  });
  show.classList.add('checked');
  button(dlg,'OK',()=>{
   store();dlg.close();if(owner!==doc())return;
   const set=data=>()=>{doc().colorRange=structuredClone(data);Bus.trigger(E.colorRangesChanged);save()};
   const undo=set(owner.colorRange||[]),redo=set(list);
   s.range=n;s.dither=random?+dither.value:0;s.random=random;redo();History.add(E.paletteHistory,undo,redo);
  });
  button(dlg,'Cancel',()=>dlg.close());load();
 }
 function fill(){
  const choices=['Solid','Brush','Pattern','Perspective','Wrap','Horizontal','Horizontal Line',...(P.isEHB()?['HBrite']:[]),'Vertical','Radial','Line','Shape','Circular','Contours','Highlight'];
  const ranges=P.getColorRanges()||[],names=['Auto',...ranges.map((r,i)=>String(i+1))];
  const read=v=>({...v,range:v.range==='Auto'?undefined:+v.range-1,random:v.random==='Random',wrap:v.wrap==='On'});
  const f=form('Fill Type',{fill:['Type',s.fill,choices],angle:['Line angle',s.angle||0,-360],range:['Range',names[s.range+1]||'Auto',names],dither:['Dither',s.dither,0],random:['Pattern',s.random?'Random':'Ordered',['Random','Ordered']],wrap:['Wrap',s.wrap?'On':'Off',['Off','On']]},
   v=>Object.assign(s,read(v),{center:null}),['Place center',v=>view.place(p=>Object.assign(s,read(v),{center:p}))]);
  f.dither.max=100;f.dither.type='range';
  button(dlg,'From Brush',()=>{dlg.close();s.fromBrush()});
  button(dlg,'Direction',()=>{
   const v=read(Object.fromEntries(Object.entries(f).map(([k,n])=>[k,['number','range'].includes(n.type)?+n.value:n.value])));
   dlg.close();brush.drag((a,b,ctx)=>{
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    return ()=>Object.assign(s,v,{fill:v.fill==='Shape'?'Shape':'Line',angle:Math.round(Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI)});
   });
  });
  const c=el(dlg,'canvas','sizePad');c.width=98;c.height=38;
  const draw=()=>{
   const values=Object.fromEntries(Object.entries(f).map(([k,n])=>[k,['number','range'].includes(n.type)?+n.value:n.value]));
   const p=raster({...s,...read(values),sym:false,center:null},false);
   if(p){p.shape(6,[{x:0,y:0},{x:97,y:37}],true);c.getContext('2d').putImageData(p.image,0,0)}
  };
  Object.values(f).forEach(n=>n.oninput=draw);draw();
 }
 menus.Picture.push(['Spare',spare],['Show Page',view.showPage]);
 menus.Brush.splice(0,0,...brush.items);
 menus.Anim.push(...anim.items);
 menus.Color.splice(4,0,['MultiCycle',()=>s.multi=!s.multi,()=>s.multi]);
 menus.Effect.unshift(['Stencil',stencil],['Background',background],['Process',()=>form('Process',{process:['Process',s.process||'Off',['Off','Tint','Hue','Value']],translucency:['Translucency %',s.translucency||0,0]},v=>Object.assign(s,v)).translucency.max=100]);
 const makeMask=effects({...options,scope,apply,menus,state,modify,snapshot,brush,save,stencil,background});
 const savePicture=classicFiles({...options,brush,state,apply,scope},menus);
 function changeRange(step){
  const ranges=P.getColorRanges()||[];if(!ranges.length)return;
  s.range=((s.range||0)+step+ranges.length)%ranges.length;
  s.random=!!ranges[s.range].random;s.dither=s.random?ranges[s.range].dither||0:0;
  if(!step){ranges[s.range].reverse=!ranges[s.range].reverse;Bus.trigger(E.colorRangesChanged);save()}
 }
 return {stencil,changeRange,savePicture,brush,anim,copyPage,swap,fill,ranges,paint:s.paintStencil,screenFormat:()=>screenFormat({...options,apply,state})};
}

