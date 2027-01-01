import {readILBM,colorFile,stencilFile,maskFile,setFile} from './classicILBM.js';
import Color from './util/color.js';
import {resolveHAM} from './classicHAM.js';
import File from './image.js';
import P from './ui/palette.js';
import B from './ui/brush.js';
import History from './services/historyservice.js';
import Bus from './util/eventbus.js';
import {EVENT as E} from './enum.js';
import {surface,pixels,decode} from './classicBrush.js';

export function download(name,data){
 const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([JSON.stringify(data)],{type:'application/json'}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
export function upload(callback,binary=false){
 const input=document.createElement('input');input.type='file';
 input.onchange=async()=>{
  try{
   const file=input.files[0];if(file)await callback(binary?await file.arrayBuffer():JSON.parse(await file.text()));
  }catch(error){alert('Cannot read this file. '+(error.message||'Check the format and dimensions.'))}
 };
 input.click();
}
export function effects({scope,apply,s,mixer,el,dialog,menus,form,button,dlg,state,modify,snapshot,brush,save,stencil,background,update,view}){
 const doc=()=>File.getCurrentFile();
 s.frameMask=mask;
 s.pageStencil=(frame=File.getActiveFrameIndex(),m=doc()?.classic?.stencil)=>{
  if(!m||m.width!==doc().width||m.height!==doc().height)return null;
  return m.selected||m.frame==null||m.frame===frame?m:null;
 };
 function mask(selected,frame=File.getActiveFrameIndex()){
  const canvas=File.getCanvas(frame),data=pixels(canvas).data,bits=new Uint8Array(data.length/4),pal=P.get();
  const base=File.getActiveTrackIndex()===0&&File.getActiveLayerIndex()===0;
  const colors=new Set(selected.map(i=>typeof i==="string"?i:pal[i]?.slice(0,3).join()));
  const rows=File.withPreviewFrame(frame,()=>File.classicIndices());
  for(let i=0;i<bits.length;i++){
   const hint=rows?.[Math.floor(i/canvas.width)]?.[i%canvas.width];
   const rgb=data.subarray(i*4,i*4+3).join();
   bits[i]=+(data[4*i+3]?(pal[hint]?.slice(0,3).join()===rgb?selected.includes(hint)||selected.includes(rgb):colors.has(rgb)):base&&selected.includes(P.getBackColorIndex()));
  }
  return {...snapshot(canvas,bits),on:true,invert:false,selected,frame:File.getActiveFrameIndex()};
 }
 function refresh(){
  const meta=doc()?.classic,bg=meta?.background;
  if(bg?.lock&&!meta.stencil){
   meta.stencil={width:bg.width,height:bg.height,frame:File.getActiveFrameIndex(),on:true,invert:false,foreground:true,bytes:bg.lock};
   delete bg.lock;
  }
  const m=meta?.stencil;
  if(m?.selected&&m.frame!==File.getActiveFrameIndex())state().stencil={...mask(m.selected),on:m.on,invert:m.invert};
 }
 Bus.on(E.framesChanged,refresh);
 Bus.on(E.imageSizeChanged,()=>queueMicrotask(refresh));
 s.paintStencil=paint;
 function paint(){
  if(s.commitStencil){s.commitStencil();return}
  const {width:w,height:h}=doc(),old=state().stencil;
  const bits=new Uint8Array(w*h);
  if(old?.width===w&&old.height===h&&(old.selected||old.frame==null||old.frame===File.getActiveFrameIndex())){
   const str=atob(old.bytes);bits.forEach((_,i)=>bits[i]=str.charCodeAt(i)^Number(old.invert));
  }
  let value,last;
  view.cancel();s.picking='Paint stencil';
  s.commitStencil=()=>{
   view.cancel();modify('stencil',{...snapshot(doc(),bits),on:true,invert:false,frame:File.getActiveFrameIndex()});
  };update();
  s.gesture=(p,ctx,e)=>{
   if(e.type==='pointerdown'){value=+(e.button!==2);last=p}
   if(last){
    const steps=Math.max(Math.abs(last.x-p.x),Math.abs(last.y-p.y),1);
    const b=B.mask(),d=pixels(b).data,{background,handle}=B.get();
    for(let k=0;k<=steps;k++){
     const x=Math.round(last.x+(p.x-last.x)*k/steps)-(handle?.x??Math.floor(b.width/2)),y=Math.round(last.y+(p.y-last.y)*k/steps)-(handle?.y??Math.floor(b.height/2));
     for(let v=0;v<b.height;v++)for(let u=0;u<b.width;u++)if(d[(v*b.width+u)*4+3]&&!background?.slice(0,3).every((n,k)=>d[(v*b.width+u)*4+k]===n)&&x+u>=0&&x+u<w&&y+v>=0&&y+v<h)bits[x+u+(y+v)*w]=value;
    }
    last=p;
   }
   ctx.fillStyle='#8888';ctx.fillRect(0,0,w,h);ctx.fillStyle='#ff00ff99';bits.forEach((b,i)=>{if(b)ctx.fillRect(i%w,Math.floor(i/w),1,1)});
   if(e.type==='pointerup')last=null;
  };
 }
 stencil.push(['Paint',paint],['Remake',()=>modify('stencil',mask(state().stencil.selected)),null,()=>!state().stencil?.selected],
 ['Load stencil',()=>upload(buffer=>{
  let m;
  if(new DataView(buffer).getUint32(0)===0x464f524d){
   const image=readILBM(buffer,false,true);
   m={...snapshot(image,image.data),on:true,invert:false};
  }else m=JSON.parse(new TextDecoder().decode(buffer));
  if(m.width!==doc().width||m.height!==doc().height||atob(m.bytes).length!==m.width*m.height)throw Error();
  modify('stencil',{...m,selected:null,frame:File.getActiveFrameIndex()});
 },true)],['Save MSK',()=>s.namedSave('stencil.msk',new Blob([maskFile(state().stencil,screenMode())])),null,()=>!state().stencil],
 ['Save stencil IFF',()=>s.namedSave('stencil.iff',new Blob([stencilFile(state().stencil)])),null,()=>!state().stencil],
 ['Save stencil',()=>s.namedSave('stencil.json',{...state().stencil,selected:undefined,frame:undefined},null,download),null,()=>!state().stencil]);
 background.push(['Lock FG',()=>{
  const bg=state().background,ctx=File.getActiveLayerDocCanvas(),d=pixels(ctx).data,old=atob(bg.bytes);
  const bits=new Uint8Array(d.length/4);
  bits.forEach((_,i)=>bits[i]=+[0,1,2,3].some(j=>d[i*4+j]!==old.charCodeAt(i*4+j)));
  modify('stencil',{...snapshot(ctx,bits),frame:File.getActiveFrameIndex(),on:true,invert:false,foreground:true});
 },()=>!!state().stencil?.foreground,()=>!state().background]);
 function palette(colors){mixer.applyPalette(colors)}
 // Materialise held frames before remapping so neighbouring exposures stay intact.
 async function remapFrames(first,last){
  if(File.getFrameCount()===1)return replace('Remap');
  const owner=doc(),frame=File.getActiveFrameIndex(),n=last-first+1;
  const result=await File.spliceClassicFrames(first,n,n,first);
  const im=result.image,pal=P.get(),previous=state().previousPalette,cache=new Map();
  async function remap(layer,x=0,y=0){
   if(layer.locked||layer.vector)return;
   x+=Math.round(layer.x||0);y+=Math.round(layer.y||0);
   if(layer.layers){for(const child of layer.layers)await remap(child,x,y);return}
   if(!layer.canvas)return;
   const c=await decode(layer.canvas),image=pixels(c),d=image.data;
   const maps=(im.classic??={version:2}).maps??={};
   const rows=maps[layer.id]??=[];
   for(let i=0;i<d.length;i+=4){
    if(!d[i+3])continue;
    const u=x+i/4%c.width,v=y+Math.floor(i/4/c.width);
    if(u<0||v<0||u>=im.width||v>=im.height)continue;
    const matches=p=>p&&p[0]===d[i]&&p[1]===d[i+1]&&p[2]===d[i+2];
    const hint=rows[v]?.[u],old=matches(pal[hint])?hint:pal.findIndex(matches);
    const rgb=previous?.[old]||d.subarray(i,i+3),key=rgb.join();
    if(!cache.has(key)){
     let best=Infinity;
     pal.forEach((p,j)=>{const distance=(p[0]-rgb[0])**2+(p[1]-rgb[1])**2+(p[2]-rgb[2])**2;
      if(distance<best){best=distance;cache.set(key,j)}});
    }
    const dest=cache.get(key);d.set(pal[dest].slice(0,3),i);(rows[v]??=[])[u]=dest;
   }
   c.getContext('2d').putImageData(image,0,0);layer.canvas=c.toDataURL();
  }
  for(const track of im.timeline.tracks)if(!track.locked&&!track.mask)
   for(const key of track.keys)if(key.frame>=first&&key.frame<=last)
    for(const layer of key.cel?.layers||[])await remap(layer);
  im.activeFrameIndex=frame;if(doc()===owner)await apply(result);
 }
 function replace(op){
  if(File.isActiveLayerLocked())return;
  const ctx=File.getActiveContext(),im=pixels(ctx.canvas),d=im.data,pal=P.get(),prev=state().previousPalette;
  const fg=P.getDrawColorIndex(),bg=P.getBackColorIndex(),rows=structuredClone(File.classicIndices()||[]);
  const map=new Map(),base=File.getActiveTrackIndex()===0&&File.getActiveLayerIndex()===0;
  for(let i=0;i<d.length;i+=4){
   if(!d[i+3]&&(!base||op==='Remap'))continue;
   const pos=File.layerToDoc({x:i/4%im.width,y:Math.floor(i/4/im.width)}),x=Math.round(pos.x),y=Math.round(pos.y);
   if(x<0||x>=doc().width||y<0||y>=doc().height)continue;
   const key=d.subarray(i,i+3).join(),hint=rows[y]?.[x];
   const n=!d[i+3]?bg:pal[hint]?.slice(0,3).join()===key?hint:pal.findIndex(p=>p.slice(0,3).join()===key);
   const matches=(index,color)=>index>=0?n===index:key===Color.fromString(color).slice(0,3).join();
   const destFG=!d[i+3]||matches(bg,P.getBackgroundColor());
   let dest=destFG?fg:op==='Swap'&&matches(fg,P.getDrawColor())?bg:null;
   if(dest===-1&&op!=='Remap'){
    d.set(Color.fromString(destFG?P.getDrawColor():P.getBackgroundColor()).slice(0,3),i);d[i+3]=255;(rows[y]??=[])[x]=-1;
   }
   if(op==='Remap'){
    const rgb=prev?.[n]||d.subarray(i,i+3);
    if(!map.has(rgb.join())){
     let best=Infinity;
     pal.forEach((p,k)=>{const dist=(p[0]-rgb[0])**2+(p[1]-rgb[1])**2+(p[2]-rgb[2])**2;if(dist<best){best=dist;map.set(rgb.join(),k)}});
    }
    dest=map.get(rgb.join());
   }
   if(dest>=0&&pal[dest]){d[i+3]=255;d.set(pal[dest].slice(0,3),i);(rows[y]??=[])[x]=dest}
  }
  if(state().format?.colors==='HAM6')resolveHAM(im,pal);
  History.start(E.layerContentHistory,File.getActiveLayerPath());File.setClassicIndices(rows);ctx.putImageData(im,0,0);History.end();Bus.trigger(E.layerContentChanged,{commit:true});
 }
 function ham(){
  const f=form('HAM6 color',{r:['Red',0,0],g:['Green',0,0],b:['Blue',0,0]},v=>P.setColor([v.r*17,v.g*17,v.b*17],false,true));
  Object.values(f).forEach(n=>n.max=15);
 }
 function recompute(){
  if(File.isActiveLayerLocked())return;
  const ctx=File.getActiveContext(),im=pixels(ctx.canvas);
  History.start(E.layerContentHistory,File.getActiveLayerPath());
  resolveHAM(im,P.get());ctx.putImageData(im,0,0);File.setClassicIndices([]);
  History.end();Bus.trigger(E.layerContentChanged,{commit:true});save();
 }
 function screenMode(){
  const f=state().format||{};
  return (f.standard==='NTSC'?0x11000:0x4000)|(f.mode==='High Res'?0x8000:0)|(f.lace==='On'?4:0);
 }
 const baseCount=()=>P.isEHB()?32:state().format?.colors==='HAM6'?16:P.get().length;
 menus.Color.find(v=>v[0]==='Load')[1]=()=>{
  const owner=doc(),input=document.createElement('input');
  input.type='file';input.accept='.pal,.iff,.ilbm,.set,.json,.txt,.png';
  input.onchange=async()=>{
   const file=input.files[0];if(!file)return;
   try{
    const bytes=await file.arrayBuffer();
    const colors=new DataView(bytes).getUint32(0)===0x464f524d?readILBM(bytes,true):P.parsePaletteFile(file.name,bytes);
    if(owner!==doc())return;
    if(!Array.isArray(colors)||!colors.length||colors.length>256||colors.some(c=>!Array.isArray(c)||c.length<3||!c.slice(0,3).every(n=>Number.isInteger(n)&&n>=0&&n<=255)))throw Error();
    const pal=P.get().slice(0,baseCount()).map((c,i)=>(colors[i]||c).slice(0,3));
    if(P.isEHB())pal.push(...pal.map(c=>c.map(x=>x>>1)));
    mixer.dismiss();palette(pal);
   }catch{alert('Cannot read this palette.')}
  };
  input.click();
 };
 menus.Color.find(v=>v[0]==='Save')[1]=()=>{
  dialog('Save Palette');
  const colors=P.get().slice(0,baseCount());
  button(dlg,'Amiga IFF',()=>{s.namedSave('palette.pal',new Blob([setFile(colors,screenMode())]));dlg.close()});
  button(dlg,'JSON',()=>{s.namedSave('palette.json',{type:'palette',palette:colors},null,download);dlg.close()});
  button(dlg,'Cancel',()=>dlg.close());
 };
 function loadSet(){
  upload(bytes=>{
   let data;
   if(new DataView(bytes).getUint32(0)===0x464f524d){
    const colors=readILBM(bytes,true);data={version:1,base:Math.min(baseCount(),colors.length),colors:colors.concat(Array(256-colors.length).fill(null))};
   }else data=JSON.parse(new TextDecoder().decode(bytes));
   const valid=c=>c===null||Array.isArray(c)&&c.length===3&&c.every(n=>Number.isInteger(n)&&n>=0&&n<256);
   if(data.version!==1||data.colors?.length!==256||!data.colors.every(valid))throw Error();
   dialog('Load Color Set');
   const grid=el(dlg,'div','mixgrid'),chosen=new Set();
   data.colors.forEach((c,i)=>{
    const b=button(grid,'Index '+i,()=>{if(!chosen.delete(i))chosen.add(i);b.classList.toggle('selected',chosen.has(i))});
    b.replaceChildren();b.disabled=!c;if(c)b.style.background='rgb('+c+')';
   });
   function select(n){[...grid.children].forEach((b,i)=>{if(!b.disabled&&chosen.has(i)!==(i<n))b.click()})}
   select(256);
   for(const [label,n] of [['All',256],['None',0],['Base',data.base]])button(dlg,label,()=>select(n));
   for(const add of [true,false])button(dlg,add?'Add':'Overwrite',()=>{
    const values=[];let pos=add?P.get().length:0;
    data.colors.forEach((c,i)=>{
     if(!chosen.has(i))return;
     while(pos<256&&((add&&state().colorSet?.[pos])||(P.isEHB()&&pos>=32&&pos<64)))pos++;
     if(pos<256)values.push([pos++,c]);
    });
    dlg.close();mixer.dismiss();mixer(true,values);
   });
   button(dlg,'Cancel',()=>dlg.close());
  },true);
 }
 menus.Color.push(['Color Set',[['Save SET',()=>{
  const colors=Array.from({length:256},(_,i)=>P.get()[i]||state().colorSet?.[i]);
  while(colors.length&&!colors.at(-1))colors.pop();
  const palette=colors.map(c=>c||[0,0,0]);
  const f=form('Save Color Set',{depth:['Format','IV 12 bit',['IV 12 bit','AGA 24 bit']]},v=>{
   s.namedSave('palette.set',new Blob([setFile(palette,screenMode(),v.depth==='AGA 24 bit')]));
  });
  el(dlg,'p','',palette.length+' colors. Empty slots export as black.');
 }],['Save IFF',()=>{
  const palette=Array.from({length:256},(_,i)=>P.get()[i]||state().colorSet?.[i]);
  while(!palette.at(-1)&&palette.length)palette.pop();
  s.namedSave('palette.iff',new Blob([colorFile(palette.map(c=>c||[0,0,0]))]));
 }],['Load',loadSet],['Save',()=>{
  const colors=Array.from({length:256},(_,i)=>(P.get()[i]||state().colorSet?.[i])?.slice(0,3)||null);
  s.namedSave('Triumph.colorset.json',{version:1,base:P.get().length,colors},null,download);
 }]]],['Brush',[['BG to FG',()=>brush.recolor(false)],['Exchange BG/FG',()=>brush.recolor(true)]].map(([name,fn])=>[name,fn,null,()=>!brush.active()])]);
 menus.Color.unshift(['Palette',[
  ['Recompute',recompute,null,()=>state().format?.colors!=='HAM6'],['HAM6 color',ham,null,()=>state().format?.colors!=='HAM6'],
  ['Restore Palette',()=>palette(state().previousPalette),null,()=>!state().previousPalette],
  ['Default Palette',()=>{
   const mode=state().format?.colors;
   const colors=P.defaultClassic().slice(0,mode==='HAM6'?16:Number(mode)||32);
   if(mode==='EHB'||P.isEHB())colors.push(...colors.map(c=>c.map(v=>v>>1)));
   mixer.applyPalette(colors,[]);
  }],
  ['Remap Picture',()=>scope('Remap Picture',remapFrames)],['BG to FG',()=>replace('Replace')],['Exchange BG/FG',()=>replace('Swap')]
 ]]);
 menus.Mode.at(-1)[3]=()=>!P.isEHB();
 menus.Effect.push(['AntiAlias',['None','Low','High'].map((name,i)=>[name,()=>s.aa=i,()=>i===(s.aa||0)])],
 ['Translucency',()=>{
  const f=form('Translucency',{amount:['Transparency %',s.translucency||(s.savedAlpha??50),0]},v=>{
   s.savedAlpha=v.amount;if(s.translucency)s.translucency=v.amount;
  }).amount;
  f.max=100;f.type='range';
  const out=el(f.parentNode,'output','');f.oninput=()=>out.textContent=f.value+'%';f.oninput();
 }]);
 s.fromBrush=()=>{
  const c=B.mask();s.pattern=surface(c.width,c.height);s.pattern.getContext('2d').drawImage(c,0,0);
  state().pattern=s.pattern.toDataURL();s.fill='Pattern';save();
 };
 const restore=File.restoreStudio;
 File.restoreStudio=async d=>{
  await restore(d);
  const pattern=d.classic?.pattern;
  s.pattern=pattern?await decode(pattern):null;
 };
 s.project=()=>brush.active()?brush.transform({...state().brush.transform,centerX:state().perspectiveCenter?.x,centerY:state().perspectiveCenter?.y,tileWidth:doc().width,tileHeight:doc().height}):B.mask();
 return mask;
}

