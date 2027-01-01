import {screenFlags} from './classicScreen.js';
import {memoryControl} from './classicMemory.js';
import {rotation,composeRotation} from './classicGeometry.js';
import {download,upload} from './classicEffects.js';
import History from './services/historyservice.js';
import {raster} from './classicRaster.js';
import BinaryStream from './util/binarystream.js';
import IFF from './fileformats/iff.js';
import Brush from './ui/brush.js';
import P from './ui/palette.js';
import File from './image.js';
import Bus from './util/eventbus.js';
import {EVENT as E} from './enum.js';
import Layer from './ui/layer.js';
import {surface,transform,decode,pixels} from './classicBrush.js';

export function animation({s,el,button,form,dialog,dlg,layout,update,root,state,save,emit,apply,brush,scope}){
 const count=()=>File.getFrameCount(),current=()=>File.getActiveFrameIndex();
 const memory=memoryControl(File);
 const strip=el(root,'footer','iv transport');
 let hidden=false,timer,direction,preview,from=0,to,mode='Loop',light=0,auto=false;
 const end=()=>Math.min(count()-1,to??count()-1);
 function stop(){clearInterval(timer);timer=null;overlay()}
 s.stopPlayback=target=>{if(timer&&!strip.contains(target)){stop();return true}};
 function step(n){
  const i=current()+n;
  File.activateFrame((i+count())%count());
 }
 function play(n){
  stop();direction=n;
  if(mode==='Once'||mode!=='Loop'&&(current()<from||current()>end()||current()===(n>0?end():from)))File.activateFrame(n>0?from:end());
  const schedule=()=>{timer=setTimeout(()=>{
   if(mode!=='Loop'&&(current()+direction>end()||current()+direction<from)){
    if(from===end())return stop();
    if(mode==='Once')return stop();
    if(mode==='Ping pong')direction*=-1;
   }
   step(direction);schedule();
  },1000*(File.getCurrentFile().timeline.frameTicks?.[current()]/60||1/File.getFps()))};
  schedule();
  overlay();
 }
 function settings(){
  const f=form('Playback',{start:['First',from+1],last:['Last',end()+1],fps:['FPS',File.getFps()],mode:['Play',mode,['Once','Loop','Ping pong']]},v=>{
   stop();from=Math.min(v.start,v.last)-1;to=Math.max(v.start,v.last)===count()?undefined:Math.max(v.start,v.last)-1;
   mode=v.mode;if(v.fps!==File.getFps())delete File.getCurrentFile().timeline.frameTicks;File.setFps(v.fps);save();
  });f.start.max=f.last.max=count();f.fps.max=60;
 }
 let lastGo=0;
 function go(){form('Go to frame',{frame:['Frame',current()+1]},v=>{stop();File.activateFrame(lastGo=v.frame-1)}).frame.max=count()}
 function toggle(){hidden=!hidden;strip.hidden=!visible();layout()}
 const rail=el(strip,'div','frameRail');
 const endButton=(label,n)=>{
  const edge=el(rail,'span','frameEnd',n<0?'|<':'>|');
  edge.title=label;edge.setAttribute('aria-label',label);
  edge.onpointerdown=e=>{e.preventDefault();stop();File.activateFrame(n<0?0:count()-1)};
 };
 endButton('First frame',-1);
 const slider=el(rail,'input','');endButton('Last frame',1);slider.type='range';slider.min=1;slider.setAttribute('aria-label','Frame slider');
 // A track click steps once. Only a drag seeks to an absolute frame.
 let seek;
 slider.style.touchAction='none';
 slider.onpointerdown=e=>{
  if(e.button!==0)return;
  e.preventDefault();stop();slider.focus();slider.setPointerCapture(e.pointerId);
  const r=slider.getBoundingClientRect(),thumb=Math.min(r.height,r.width);
  const span=Math.max(1,r.width-thumb),left=r.left+thumb/2;
  const delta=e.clientX-left-span*current()/Math.max(1,count()-1);
  seek={id:e.pointerId,x:e.clientX,left,span,offset:Math.abs(delta)<=thumb/2?delta:0,step:Math.sign(delta)};
 };
 slider.onpointermove=e=>{
  if(seek?.id!==e.pointerId)return;
  if(!seek.drag&&Math.abs(e.clientX-seek.x)<3)return;
  seek.drag=true;
  File.activateFrame(Math.max(0,Math.min(count()-1,Math.round((e.clientX-seek.left-seek.offset)*(count()-1)/seek.span))));
 };
 slider.onpointerup=e=>{
  if(seek?.id!==e.pointerId)return;
  slider.onpointermove(e);
  if(!seek.drag)File.activateFrame(Math.max(0,Math.min(count()-1,current()+seek.step)));
  seek=null;
 };
 slider.onlostpointercapture=()=>{seek=null;slider.blur()};
 slider.onchange=()=>slider.blur();
 slider.oninput=()=>{stop();File.activateFrame(+slider.value-1)};
 const ham=()=>File.getCurrentFile().classic?.format?.colors==='HAM6';
 const sources=new Set(['P']);let dim=true;
 const playMode=(m,n=1)=>{mode=m;play(n)};
 const transport=[
  ['Previous',()=>{stop();step(-1)}],['Next',()=>{stop();step(1)}],['Go to frame',go],
  ...['Loop','Once','Ping pong'].map((m,i)=>[['Play','Play Once','Ping-pong'][i],(reverse=false)=>playMode(m,reverse?-1:1)])
 ].map(([name,action],i)=>[name,action,null,()=>count()<2,String(i+1)]);
 const select=n=>()=>{stop();File.activateFrame(n())};
 const controls=[
  ['Loop backward',()=>playMode('Loop',-1),9],['Once backward',()=>playMode('Once',-1),7],
  ['Prev',()=>{stop();step(-1)},1],['Next',()=>{stop();step(1)},5],
  ['Once',()=>playMode('Once'),8],['Loop',()=>playMode('Loop'),10],['Ping pong',()=>playMode('Ping pong'),11],
  ['+',()=>{if(count()<512)addFrames()}],['Del',deleteFrames],['Frame',go],
  ['LT',()=>{s.light=light=light?0:40;sync();update()}],
  ...['2','P','N','S'].map(k=>[k,()=>{if(sources.has(k))sources.delete(k);else sources.add(k);s.light=light=light||40;sync();update()}])
 ];
 function transportIcon(b,i){
  b.replaceChildren();b.className='transportIcon';
  const c=el(b,'canvas','');c.width=13;c.height=9;
  const ctx=c.getContext('2d');
  if([0,1,2,7,9].includes(i)){ctx.translate(13,0);ctx.scale(-1,1)}
  if(i===3){ctx.fillRect(3,1,7,7);return}
  if(i===11){
   for(let x=0;x<4;x++){
    ctx.fillRect(x+1,4-x,1,1+x*2);ctx.fillRect(11-x,4-x,1,1+x*2);
   }
   ctx.fillRect(4,4,5,1);return;
  }
  if(i===9||i===10){
   ctx.strokeRect(1.5,2.5,9,5);ctx.clearRect(5,1,3,3);
   for(let x=0;x<3;x++)ctx.fillRect(x+5,x,1,5-2*x);return;
  }
  for(let x=0;x<5;x++){
   ctx.fillRect(4+x,x,1,9-2*x);
   if(i===7||i===8)ctx.clearRect(5+x,x+2,1,Math.max(0,5-2*x));
  }
  if(i===0||i===6)ctx.fillRect(10,0,2,9);
  if(i===1||i===5)ctx.fillRect(1,0,2,9);
 }
 const buttons=Object.fromEntries(controls.map(([label,fn,i])=>{
  const b=button(strip,label,fn);
  if(label==='Del')b.textContent='−';
  if(i!=null)transportIcon(b,i);
  if(label==='Frame')b.onclick=e=>e.ctrlKey?go():select(()=>Math.min(lastGo,count()-1))();
  return [label,b];
 }));
 for(const [key,title] of Object.entries({'2':'Two back',P:'Previous frame',N:'Next frame',S:'Spare page',LT:'LightTable',Prev:'Previous frame',Next:'Next frame',Del:'Delete frames','+':'Add frames'}))buttons[key].title=title;
 buttons.Frame.title='Repeat Go to · Ctrl-click to choose';
 buttons.Frame.setAttribute('aria-label','Go to frame');
 let spareUrl,spareImage,sparePage,loading;
 function loadSpare(){
  const page=state().spare;
  const key=page?.preview+JSON.stringify(P.get());
  if(key!==spareUrl){
   spareUrl=key;spareImage=null;
   loading=page?s.sharedPage(page,true).then(async p=>{const c=await decode(p.preview);if(key===spareUrl)sparePage=p;return c}).then(c=>{if(spareUrl===key){spareImage=c;overlay()}}):null;
  }
  return loading;
 }
 function drawLight(ctx,frame=current()){
  function source(c,rows,pal=P.get(),bg=P.getBackColorIndex()){
   const im=pixels(c),data=im.data;
   for(let j=0;j<data.length;j+=4){
    const hint=rows?.[Math.floor(j/4/c.width)]?.[j/4%c.width];
    const matches=i=>pal[i]?.slice(0,3).every((v,k)=>v===data[j+k]);
    if(matches(hint)?hint===bg:matches(bg))data[j+3]=0;
   }
   const layer=surface(c.width,c.height);
   layer.getContext('2d').putImageData(im,0,0);ctx.drawImage(layer,0,0);
  }
  if(sources.has('S')&&spareImage?.width)source(spareImage,sparePage.rows,sparePage.palette,sparePage.bg);
  for(const [key,n] of [['2',-2],['P',-1],['N',1]]){
   const i=frame+n;if(sources.has(key)&&i>=0&&i<count())source(File.getCanvas(i),File.withPreviewFrame(i,()=>File.classicIndices()));
  }
  const base=pixels(File.getCanvas(frame)).data,refs=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height);
  const bg=P.getBackColorIndex(),pal=P.get(),indices=File.withPreviewFrame(frame,()=>File.classicIndices());
  for(let i=0;i<base.length;i+=4){
   if(!base[i+3])continue;
   const hint=indices?.[Math.floor(i/4/ctx.canvas.width)]?.[i/4%ctx.canvas.width];
   const matches=n=>pal[n]&&[0,1,2].every(k=>pal[n][k]===base[i+k]);
   if(matches(hint)?hint!==bg:!matches(bg))refs.data[i+3]=0;
  }
  ctx.putImageData(refs,0,0);
 }
 function overlay(){
  document.querySelectorAll('.ivLight').forEach(n=>n.remove());
  if(!light||timer||!document.body.classList.contains('classic'))return;
  if(sources.has('S'))loadSpare();
  for(const c of document.querySelectorAll('.maincanvas')){
   const o=el(c.parentNode,'canvas','ivPreview ivLight');o.width=c.width;o.height=c.height;
   const ctx=o.getContext('2d');ctx.globalAlpha=dim&&!ham()?light/100:1;drawLight(ctx);
  }
 }
 function merge(){
  scope('Merge LightTable',async(first,last)=>{
   if(sources.has('S'))await loadSpare();
   const {width,height}=File.getCurrentFile(),after=File.clone(),keys=[];
   for(let frame=first;frame<=last;frame++){
    const layer=Layer(width,height,'LightTable');drawLight(layer.getContext(),frame);
    keys.push({frame,type:'content',cel:{layers:[layer.clone(true)]}});
   }
   finishTrack(after,keys,'LightTable');s.light=light=0;apply(after);
  });
 }
 function visible(){return !hidden&&count()>1}
 function sync(){
  memory.schedule();
  if(from>end()){from=0;to=undefined}else if(to!=null)to=end()
  buttons.Frame.textContent=(current()+1)+'/'+count();
  slider.max=count();slider.value=current()+1;
  for(const k of ['2','P','N','S','LT'])buttons[k].classList.toggle('checked',!!light&&(k==='LT'||sources.has(k)));
  const show=visible();
  if(strip.hidden===show){strip.hidden=!show;layout()}
  overlay();
 }
 strip.hidden=true;
 for(const e of [E.framesChanged,E.timelineChanged])Bus.on(e,()=>queueMicrotask(sync));
 Bus.on(E.imageSizeChanged,()=>{stop();queueMicrotask(sync)});
 Bus.on(E.paletteChanged,()=>{if(light)queueMicrotask(overlay)});
 function destination(){
  const first=0,len=count(),start=current();
  return i=>first+(start-first+i)%len;
 }
 s.liveStroke=(draw,alt,layers)=>{
  if(!draw){
   if(s.previewFrame!=null){delete s.previewFrame;sync();update()}
   return;
  }
  const log=draw.stamps;
  if(!(alt||auto)||count()<2||!log.length)return false;
  const frame=destination()(log.length-1),len=count();
  s.previewFrame=frame;
  buttons.Frame.textContent=(frame+1)+'/'+count();slider.value=frame+1;update(true);
  File.withPreviewFrame(frame,()=>{
   const stencil=state().stencil;
   const d=raster(s,draw.right,stencil?.selected?{...stencil,bytes:s.frameMask(stencil.selected,frame).bytes}:stencil);
   const ctx=File.getActiveContext();
   try{
    if(d){
     d.seedTile(log[(log.length-1)%len]);
     for(let i=(log.length-1)%len;i<log.length;i+=len)d.stamp(log[i],i);
     ctx.putImageData(d.image,0,0);
    }
    File.getCanvas(frame,{target:layers[0]});
    for(const c of layers){
     c.style.background='black';
     if(c!==layers[0]){const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.drawImage(layers[0],0,0)}
    }
   }finally{if(d)ctx.putImageData(d.initial,0,0)}
  });
  return true;
 };
 s.finishStroke=(draw,alt,fillPoint)=>{
  if(fillPoint&&alt&&count()>1&&['Line','Shape','Circular','Contours','Highlight'].includes(s.fill)){
   draw.commit();brush.advance(1);return;
  }
  if(fillPoint&&alt&&count()>1){
   const frame=current(),last=count()-1;stop();History.start(E.imageHistory);
   try{
    for(let i=0;i<=last;i++){
     File.activateFrame(i);
     const d=raster(s,draw.right);if(!d)continue;
     d.seedTile(fillPoint);d.flood(fillPoint);d.commit(false);
    }
   }finally{File.activateFrame(frame);History.end()}
   return;
  }
  const stamps=draw.stamps;
  if(!(alt||auto)||count()<2||!stamps.length){
   draw.commit();brush.advance(stamps.length||1);if(alt||auto)step(1);return;
  }
  stop();
  const len=count(),dest=destination();
  History.start(E.imageHistory);
  try{
   for(let j=0;j<Math.min(len,stamps.length);j++){
    File.activateFrame(dest(j));
    const d=raster(s,draw.right);if(!d)continue;
    d.seedTile(stamps[j]);for(let i=j;i<stamps.length;i+=len)d.stamp(stamps[i],i);
    d.commit(false);
   }
   File.activateFrame(dest(stamps.length));brush.advance(stamps.length);
  }finally{History.end()}
 };
 function interval(action){
  const copy=action==='Copy',insert=action==='Insert',total=count();
  const values={first:[insert?'After':'First',current()+1,insert?0:1],length:['Count',1]};
  if(copy)values.to=['Insert after',current()+1,0];
  const f=form(action+' Frames',values,async v=>{
   const pos=copy?v.to:insert?v.first:v.first-1;
   const after=await File.spliceClassicFrames(pos,insert||copy?0:v.length,insert||copy?v.length:0,copy?v.first-1:null);
   from=0;to=undefined;await apply(after);
  });
  f.first.max=total;if(copy)f.to.max=total;
  f.first.oninput=()=>{f.length.max=insert?512-total:Math.min(total-Number(f.first.value)+1,copy?512-total:total-1)};
  f.first.oninput();
 }
 async function resizeFrames(target,selectLast=false){
  stop();
  const delta=target-count(),at=current();
  if(!delta||target<1||target>512)return;
  const after=delta>0?await File.spliceClassicFrames(at+1,0,delta,at,true):
   await File.spliceClassicFrames(Math.min(at,target),-delta,0);
  after.image.activeFrameIndex=Math.min(at+(selectLast?delta:0),target-1);from=0;to=undefined;
  await apply(after);
 }
 async function deleteFrames(){
  stop();
  scope('Delete Frames',async(a,b)=>{
   if(a===0&&b===count()-1){
    const after=await File.spliceClassicFrames(0,count(),1,null);
    after.image.activeFrameIndex=0;from=0;to=undefined;await apply(after);
   }else{
    const after=await File.spliceClassicFrames(a,b-a+1,0);
    after.image.activeFrameIndex=Math.min(a,count()-(b-a+1)-1);from=0;to=undefined;await apply(after);
   }
  });
 }
 function addFrames(){
  form('Add Frames',{n:['Frames',1]},v=>resizeFrames(count()+v.n,true)).n.max=512-count();
 }
 function lengthDialog(){
  const {width,height}=File.getCurrentFile();
  const cost=Math.max(1,width*height*4*File.getTracks().length);
  const estimate=Math.min(512,count()+Math.max(0,Math.floor((256000000-memory.usage())/cost)));
  form('Set Number of Frames',{frames:['Frames',memory.compressed()?count():estimate]},v=>resizeFrames(v.frames)).frames.max=512;
  if(!memory.compressed())el(dlg,'p','','Expanded estimate '+estimate+' frames / 256 MB raster budget');
 }
 function frameDelay(){
  const after=File.clone(),tl=after.image.timeline,i=current();
  tl.frameTicks??=Array(count()).fill(Math.max(1,Math.round(60/File.getFps())));
  form('Frame Timing',{ticks:['Ticks (1/60 s)',tl.frameTicks[i]||1]},v=>{tl.frameTicks[i]=v.ticks;apply(after)}).ticks.max=65535;
 }
 function clearRange(){
  const f=form('Clear Frame Range',{a:['First',from+1],b:['Last',end()+1]},v=>{
   const after=File.clone(),im=after.image,start=Math.min(v.a,v.b)-1,last=Math.max(v.a,v.b)-1;
   for(const track of im.timeline.tracks){
    if(track.locked)continue;
    const held=track.keys.filter(k=>k.frame<=last&&k.type==='content').at(-1);
    track.keys=track.keys.filter(k=>k.frame<start||k.frame>last);
    if(held&&held.frame>=start&&last+1<count()&&!track.keys.some(k=>k.frame===last+1))track.keys.push({...held,frame:last+1});
    if(held&&held.frame<start&&last+1<count()&&!track.keys.some(k=>k.frame===last+1)){
     const copy=structuredClone(held);copy.frame=last+1;
     function fresh(l){delete l.id;l.layers?.forEach(fresh)}
     copy.cel.layers.forEach(fresh);track.keys.push(copy);
    }
    for(let frame=start;frame<=last;frame++)track.keys.push({frame,type:'content',cel:{layers:[Layer(im.width,im.height,'Blank').clone(true)]}});
    track.keys.sort((a,b)=>a.frame-b.frame);
   }
   apply(after);
  });f.a.max=f.b.max=count();
 }
 function loadNative(){
  upload(bytes=>{
   const header=new TextDecoder().decode(bytes.slice(0,12));
   if(!header.startsWith('FORM')||!header.endsWith('ANIM'))throw Error();
   const img=IFF.parse(new BinaryStream(bytes,true),true),first=img.frames[0];
   if(!first.animFrameCount&&img.frames.at(-1)?.animHeader?.bits===4)img.frames.pop();
   brush.set(img.frames.map(f=>IFF.toCanvas(f)),{iffMode:first.ham?'ham6':first.ehb?'ehb':'standard',palette:first.palette,background:first.palette[first.transparentColor||0],handle:first.grab});
  },true);
 }
 function saveNative(){
  const meta=state().brush,frames=brush.frames(),palette=meta.palette.slice(0,64);
  const bg=Math.max(0,palette.findIndex(p=>p.join()===meta.background?.join()));
  const w=Math.max(...frames.map(c=>c.width)),h=Math.max(...frames.map(c=>c.height));
  const list=frames.map(c=>{const pad=surface(w,h);pad.getContext('2d').drawImage(c,Math.floor((w-c.width)/2),Math.floor((h-c.height)/2));return pad});
  const bytes=IFF.writeAnim(list,{screenFlags:screenFlags(state().format),iffMode:meta.iffMode,animBrush:{bg,palette,handle:meta.handle}});
  s.namedSave('brush.animbrush',new Blob([bytes],{type:'application/octet-stream'}));
 }
 function hotkey(e){
  if(e.code==='KeyL'){
   if(e.altKey){if(!ham()){dim=!dim;overlay()}}else buttons.LT.click();return true;
  }
  if(e.altKey&&e.code==='Equal'){if(count()<512)resizeFrames(count()+1,true);return true}
  if(e.shiftKey&&e.code==='KeyM'){generate(false);return true}
  if(timer&&['ArrowLeft','ArrowRight'].includes(e.code)){
   const fps=File.getFps(),next=e.code==='ArrowLeft'?Math.max(1,Math.floor(fps*.8)):Math.min(60,Math.ceil(fps*1.25));
   const factor=fps/next,tl=File.getCurrentFile().timeline;
   if(tl.frameTicks)tl.frameTicks=tl.frameTicks.map(t=>Math.max(1,Math.round(t*factor)));
   File.setFps(next);sync();return true;
  }
  if(e.altKey){
   if(e.code==='KeyA'){toggle();return true}
   if(e.code==='KeyM'&&brush.active()&&state().spareBrush){generate(true);return true}
   return false;
  }
  if(timer&&e.code==='KeyR'){direction*=-1;return true}
  if(brush.active()&&['Digit7','Digit8'].includes(e.code)){
   if(e.shiftKey)brush.seek(e.code==='Digit7'?0:-1);
   else brush.stepCel(e.code==='Digit7'?-1:1);
   return true;
  }
  if(e.key===' '&&timer){stop();return true}
  if(count()<2||!/^Digit[1-6]$/.test(e.code))return false;
  const n=+e.code.slice(-1);
  if(e.shiftKey&&n<=3){stop();File.activateFrame(n===1?0:n===2?count()-1:Math.min(count()-1,lastGo));return true}
  transport[n-1][1](e.shiftKey);

  return true;
 }


 function sheet(){
  form('Frames to sheet',{columns:['Columns',Math.ceil(Math.sqrt(count()))]},v=>{
   const {width,height}=File.getCurrentFile();
   const w=width*v.columns,h=height*Math.ceil(count()/v.columns);
   if(w*h>64000000||Math.max(w,h)>16384){dialog('Sheet too large');button(dlg,'OK',()=>dlg.close());return}
   const c=surface(w,h),ctx=c.getContext('2d');
   for(let i=0;i<count();i++)ctx.drawImage(File.getCanvas(i),width*(i%v.columns),height*Math.floor(i/v.columns));
   c.toBlob(blob=>{
    if(!blob)return;
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='frames.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
   });
  }).columns.max=count();
 }
 function matte(src,bg){
  if(!bg)return src;
  const c=surface(src.width,src.height),im=pixels(src),d=im.data;
  for(let i=0;i<d.length;i+=4)if(d[i]===bg[0]&&d[i+1]===bg[1]&&d[i+2]===bg[2])d[i+3]=0;
  c.getContext('2d').putImageData(im,0,0);return c;
 }
 async function generate(morph,previewBase,create=false,draft){
  const {width,height}=File.getCurrentFile(),start=current();
  if(morph){
   const spare=state().spareBrush;
   const a=matte(await decode(spare.frames[0]),spare.background),b=matte(brush.frame(0),state().brush.background);
   const w=Math.max(a.width,b.width),h=Math.max(a.height,b.height);
   const f=form('Metamorphosis',{frames:['Frames',12,2]},v=>{
    const before=File.clone();
    brush.set(morphFrames(a,b,v.frames,w,h),{background:null});
    History.add(E.imageHistory,before,File.clone());previewBrush();
   });
   f.frames.max=Math.min(512,Math.floor(32000000/(w*h)));return;
  }
  const axes=['Screen','Brush'],anchor=s.lastStamp||{x:Math.floor(width/2),y:Math.floor(height/2)};
  const f=form('Move',{frames:['Frames',12],x:['Start X',anchor.x,-8192],y:['Start Y',anchor.y,-8192],dx:['Move X',0,-8192],dy:['Move Y',0,-8192],z:['Depth',0,-8192],xAngle:['X angle',0,-360],yAngle:['Y angle',0,-360],angle:['Z angle',0,-360],move:['Move axes','Screen',axes],rotate:['Rotate axes','Brush',axes],record:['Record','Forward',['Forward','Backward','In Place']],trails:['Trails','Off',['Off','On']],fill:['Fill','Off',['Off','On']],path:['Path','Go From',['Go From','Come To']],cyclic:['Cyclic','Off',['Off','On']],accel:['Ease-Out frames',0,0],decel:['Ease-In frames',0,0],ease:['Timing','Linear',['Linear','Ease in','Ease out','Ease both']]},v=>run(v),['Preview',v=>run(v,true)]);
  const draw=dlg.querySelector('button[title="OK"]');
  draw.textContent=draw.title='Draw';draw.setAttribute('aria-label','Draw');
  let action='Draw';
  const trails=button(dlg,'Trails',()=>{action='Trails';draw.click();action='Draw'});
  button(dlg,'Fill',()=>{action='Fill';draw.click();action='Draw'});
  const syncRecord=()=>{trails.disabled=f.record.disabled=count()===1&&!create};
  if(count()===1){
   const add=button(dlg,'Create Animation',()=>{create=!create;add.classList.toggle('checked',create);add.setAttribute('aria-pressed',String(create));syncRecord()});add.setAttribute('aria-pressed',String(create));add.classList.toggle('checked',create);
  }
  syncRecord();
  const grid=el(dlg,'div','moveFields');dlg.querySelector('h2').after(grid);
  for(const input of Object.values(f))grid.append(input.parentNode);
  f.trails.parentNode.style.display=f.fill.parentNode.style.display='none';

  function populate(values){for(const [k,n] of Object.entries(f))if(values[k]!=null){n.value=values[k];n.dispatchEvent(new Event('refresh'))}}
  const read=()=>Object.fromEntries(Object.entries(f).map(([k,n])=>[k,n.value]));
  const motion=state().motion;
  let base=previewBase||motion?.end||{...anchor,z:0};
  const readMove=v=>({...v,dy:v.version>=3?v.dy:-Number(v.dy||0)});
  if(state().move)populate(readMove(state().move));
  if(motion||s.lastStamp)populate({x:base.x,y:base.y});
  button(dlg,'Clear',()=>populate({dx:0,dy:0,z:0,xAngle:0,yAngle:0,angle:0}));
  button(dlg,'Exit',()=>{state().move={...read(),version:3};if(motion)motion.end={...base,x:+f.x.value,y:+f.y.value};dlg.close();save()});
  f.accel.max=f.decel.max=512;button(dlg,'Go Back',()=>{base=motion?.start||{...anchor,z:0};populate({x:base.x,y:base.y})});
  f.xAngle.max=f.yAngle.max=f.angle.max=3600;f.xAngle.min=f.yAngle.min=f.angle.min=-3600;f.frames.max=Math.min(512,Math.max(1,Math.floor(64000000/(width*height))));
  button(dlg,'Save Move',()=>s.namedSave('move.json',{...read(),version:3},null,download));
  button(dlg,'Load Move',()=>upload(values=>{if(!values.version)for(const k of ['accel','decel'])values[k]=Math.round((values[k]||0)*values.frames/100);const {x,y,...template}=readMove(values);populate(template)}));
  if(draft)populate(draft);
  button(dlg,'Draw path',()=>{const values=read();dlg.close();brush.drag((a,b,d)=>{
   d.beginPath();d.moveTo(a.x,a.y);d.lineTo(b.x,b.y);d.stroke();
   return ()=>generate(morph,base,create,{...values,x:a.x,y:a.y,dx:b.x-a.x,dy:a.y-b.y});
  });s.gesture.onEscape=()=>generate(morph,base,create,values)});
  async function run(v,previewOnly){
   if(action==='Draw'){v.fill='Off';v.trails='Off'}
   if(!previewOnly){
    v.trails=action==='Trails'?'On':'Off';v.fill=action==='Fill'?'On':'Off';
   }
   const single=count()===1&&!create;
   stop();dialog(previewOnly?'Preview':'Generating frames');
   let interrupt=false;
   dlg.onkeydown=e=>{if(previewOnly&&e.key===' '){e.preventDefault();interrupt=true}};
   dlg.addEventListener('close',()=>{if(!dlg.open)dlg.onkeydown=null},{once:true});
   let abort=false;button(dlg,'Cancel',()=>{abort=true;dlg.close()});
   const meter=el(dlg,'progress','');meter.max=v.frames;
   const c=surface(width,height);if(previewOnly){dlg.append(c);c.style.cssText='width:100%;max-height:50vh;object-fit:contain;image-rendering:pixelated'}
   const ctx=c.getContext('2d'),keys=[];
   const backwards=!single&&v.record==='Backward',still=single||v.record==='In Place';
   const origin={...base,x:v.x,y:v.y};
   const custom=Brush.get().studio;
   const preset=custom?null:surface(Brush.mask().width,Brush.mask().height);
   if(preset)preset.getContext('2d').drawImage(Brush.mask(),0,0);
   let endpoint;
   // Advance cyclic motion to the unpainted endpoint.
   const cyclic=v.cyclic==='On';
   const distance=v.frames-1+Number(cyclic),totalFrames=still?count():Math.max(count(),v.frames);
   const first=still?start:v.path==='Come To'?(count()===1?0:start-distance):start;
   const frameAt=i=>still?start:((first+i)%totalFrames+totalFrames)%totalFrames;
   for(let step=0;step<v.frames+Number(cyclic);step++){
    const endpointOnly=step===v.frames;
    const i=endpointOnly?step:backwards?v.frames-1-step:step;
    if(abort||!dlg.open||!meter.isConnected)return;
    if(interrupt)break;
    const q=cyclic?i/v.frames:v.frames===1?1:i/(v.frames-1);
    const scale=Math.max(v.frames,v.accel+v.decel),a=v.accel/scale,b=v.decel/scale,total=1-(a+b)/2;
    // Integrate a trapezoidal velocity profile.
    const t=a||b?(q<a?q*q/(2*a):q>1-b?total-(1-q)**2/(2*b):q-a/2)/total:v.ease==='Linear'?q:v.ease==='Ease in'?q*q:v.ease==='Ease out'?q*(2-q):q*q*(3-2*q);
    const travel=v.path==='Come To'?t-1:t;
    const frame=frameAt(i);
    const pose={xAngle:v.xAngle*travel,yAngle:v.yAngle*travel,angle:v.angle*travel,local:v.rotate==='Brush'};
    const initial=custom?.transform||{};
    if(pose.local){
     const tilt=composeRotation({yAngle:pose.yAngle},{xAngle:pose.xAngle});
     pose.matrix=composeRotation({matrix:tilt},{angle:pose.angle});
    }
    if(base.matrix)pose.matrix=pose.local?composeRotation(base,pose):composeRotation(pose,base);
    const axes=v.move!=='Brush'?rotation({}):pose.local?composeRotation(initial,pose):composeRotation(pose,initial);
    const {a:ax,b:ay,c:cx,d,zx,zy}=axes;
    const x=Math.round(v.x+travel*(ax*v.dx-cx*v.dy+(ay*zy-zx*d)*v.z));
    const y=Math.round(v.y+travel*(ay*v.dx-d*v.dy+(zx*cx-ax*zy)*v.z));
    pose.z=(base.z||0)+travel*(zx*v.dx-zy*v.dy+(ax*d-ay*cx)*v.z);
    if(i===(cyclic?v.frames:v.frames-1))endpoint={x,y,z:pose.z,matrix:rotation(pose)};
    if(endpointOnly)break;
    const src=preset||matte(s.celAt(i),custom.background);
    const handle=custom?.handle;
    if(handle){pose.px=handle.x;pose.py=handle.y}
    if(v.fill==='On'){
     const center=state().perspectiveCenter;
     Object.assign(pose,{tileWidth:width,tileHeight:height,centerX:center?center.x+x-v.x:x,centerY:center?center.y+y-v.y:y});
    }
    const img=transform(src,pose);
    if(!step||(!still&&v.trails!=='On')){
     ctx.clearRect(0,0,width,height);
     if(previewOnly)ctx.drawImage(File.getCanvas(Math.min(count()-1,frame)),0,0);
    }
    const stencil=s.pageStencil(frame);
    const mask=stencil?.on?(stencil.selected?s.frameMask(stencil.selected,Math.min(frame,count()-1)):stencil):null;
    const before=mask&&ctx.getImageData(0,0,width,height);
    if(previewOnly){
     ctx.strokeStyle='white';ctx.beginPath();
     for(const [u,j] of img.outline)ctx.lineTo(x+u-(handle?img.pivot.x:img.width/2),y+j-(handle?img.pivot.y:img.height/2));
     ctx.closePath();ctx.stroke();
    }else if(v.fill==='On')ctx.drawImage(img,0,0);
    else ctx.drawImage(img,Math.round(x-(handle?img.pivot.x:img.width/2)),Math.round(y-(handle?img.pivot.y:img.height/2)));
    if(mask){
     const bits=atob(mask.bytes),im=ctx.getImageData(0,0,width,height);
     for(let j=0;j<bits.length;j++)if(!!bits.charCodeAt(j)!==!!stencil.invert)im.data.set(before.data.subarray(j*4,j*4+4),j*4);
     ctx.putImageData(im,0,0);
    }
    if(!previewOnly){
     const layer=Layer(width,height,'Brush');layer.getContext().drawImage(c,0,0);
     const prev=keys.findIndex(k=>k.frame===frame);if(prev>=0)keys.splice(prev,1);
     keys.push({frame,type:'content',cel:{layers:[layer.clone(true)]}});
    }
    meter.value=step+1;
    await new Promise(resolve=>setTimeout(resolve,previewOnly?1000/File.getFps():0));
   }
   if(abort||!dlg.open||!meter.isConnected)return;dlg.close();
   if(previewOnly)return generate(morph,base,create,v);
   const after=File.clone();
   after.image.activeFrameIndex=frameAt(backwards?0:distance);
   after.image.classic.motion={start:motion?.start||origin,end:endpoint};after.image.classic.move={...v,version:3};finishTrack(after,keys,'Move');
   await apply(after);
  }
 }
 function finishTrack(after,keys,name){
  const occupied=new Set(keys.map(k=>k.frame));
  for(const frame of occupied)if(frame+1<count()&&!occupied.has(frame+1)){
   const blank=Layer(after.image.width,after.image.height,'End');
   keys.push({frame:frame+1,type:'content',cel:{layers:[blank.clone(true)]}});
  }
  after.image.timeline.tracks.push({name,keys:keys.sort((a,b)=>a.frame-b.frame)});
 }
 function addBrush(){
  const after=File.clone(),{width,height}=after.image;
  if(brush.duration()+current()>512||width*height*brush.duration()>64000000){
   dialog('Brush sequence too long');el(dlg,'p','','Reduce the hold duration or the number of frames.');button(dlg,'OK',()=>dlg.close());return;
  }
  const keys=Array.from({length:brush.duration()},(_,i)=>{
   const src=s.celAt(i);
   const layer=Layer(width,height,'Brush');
   layer.getContext().drawImage(matte(src,state().brush.background),Math.floor((width-src.width)/2),Math.floor((height-src.height)/2));
   return {frame:current()+i,type:'content',cel:{layers:[layer.clone(true)]}};
  });
  finishTrack(after,keys,'AnimBrush');apply(after);
 }
 function previewBrush(){
  dialog('AnimBrush');button(dlg,'Add to Timeline',()=>{dlg.close();addBrush()});const c=el(dlg,'canvas','');c.width=Math.max(...brush.frames().map(f=>f.width));c.height=Math.max(...brush.frames().map(f=>f.height));
  let i=0;clearInterval(preview);preview=setInterval(()=>{
   if(!dlg.open||!c.isConnected){clearInterval(preview);return}
   const d=c.getContext('2d');d.clearRect(0,0,c.width,c.height);const frame=matte(s.celAt(i++),state().brush.background);d.drawImage(frame,Math.floor((c.width-frame.width)/2),Math.floor((c.height-frame.height)/2));
  },1000/File.getFps());
  button(dlg,'Stop',()=>dlg.close());
 }
 queueMicrotask(sync);
 function overwrite(){
  const n=count(),here=current()+1;
  const f=form('Copy Frames',{action:['Copy','Current to Range',['Current to Range','Current to All','Insert Range']],first:['First',here],last:['Last',n],target:['Insert Before Frame',here]},async v=>{
   const a=v.action==='Current to All'?0:Math.min(v.first,v.last)-1,b=v.action==='Current to All'?n-1:Math.max(v.first,v.last)-1;
   if(v.action==='Insert Range'){
    if(n+b-a+1>512)return alert('Maximum 512 frames');
    const copy=await File.spliceClassicFrames(v.target-1,0,b-a+1,a);
    from=0;to=undefined;await apply(copy);return;
   }
   const after=await File.spliceClassicFrames(a,b-a+1,b-a+1,current(),true);
   after.image.activeFrameIndex=current();await apply(after);
  });
  f.first.max=f.last.max=n;f.target.max=n+1;
  f.action.onchange=()=>{f.target.disabled=f.action.value!=='Insert Range';f.first.disabled=f.last.disabled=f.action.value==='Current to All'};
  f.action.onchange();
 }
 return {memory,deleteFrames,playItems:[...transport.filter(([name])=>name!=='Go to frame'),
  ['Set Rate',()=>form('Set Rate',{fps:['FPS',File.getFps()]},v=>{stop();if(v.fps!==File.getFps()){delete File.getCurrentFile().timeline.frameTicks;File.setFps(v.fps);save()}}).fps.max=60],
  ['Set Range',()=>{const f=form('Set Range',{scope:['Frames',from||to!=null?'Range':'All Frames',['Range','All Frames']],a:['First',from+1],b:['Last',end()+1]},v=>{stop();from=v.scope==='Range'?Math.min(v.a,v.b)-1:0;to=v.scope==='Range'?Math.max(v.a,v.b)-1:undefined});f.a.max=f.b.max=count();f.a.oninput=f.b.oninput=()=>{f.scope.value='Range';f.scope.dispatchEvent(new Event('refresh'))}}]],source:i=>buttons[['2','P','N','S'][i-1]].click(),resizeFrames,visible,stop,overlay,hotkey,items:[['Copy Frames',overwrite],['Edit Frames',['Insert','Copy','Delete'].map(action=>[action,()=>interval(action),null,()=>action==='Delete'?count()<=1:count()>=512])],['Set Number of Frames',lengthDialog],['Add Frames',addFrames,null,()=>count()>=512],['Insert Blank',()=>interval('Insert')],['Frame Timing',frameDelay],['Clear Frame Range',clearRange],['Method',[['Expanded',()=>memory.set(false),()=>!memory.compressed()],['Compressed',()=>memory.set(true),memory.compressed]]],['Control Panel',toggle,visible,()=>count()<2],['Playback',settings],transport[2],
 ['LightTable',[...['Two Back','Previous','Next','Spare'].map((name,i)=>{const k=['2','P','N','S'][i];return [name,()=>buttons[k].click(),()=>sources.has(k)]}),['On / Off',()=>buttons.LT.click(),()=>light>0],['Dim',()=>{dim=!dim;overlay()},()=>dim&&!ham(),ham],['Opacity',()=>form('LightTable',{opacity:['Opacity %',light,0]},v=>{s.light=light=v.opacity;sync()}).opacity.max=100],['Merge',merge,null,()=>!light]]],
 ['AnimBrush',[['Use',()=>state().lastAnim?brush.recall(true):brush.use(state().brush.phase||0),null,()=>!state().lastAnim&&brush.frames().length<2],['Free',brush.freeAnim],['Load Amiga',loadNative],['Save Amiga',saveNative,null,()=>!brush.active()],['Duration',brush.setDuration,null,()=>brush.frames().length<2],['Settings',brush.timing,null,()=>!brush.active()],['Capture frames',()=>{
   const f=form('Capture frames',{start:['First',current()+1],length:['Count',count()-current(),2]},v=>brush.capture(true,false,v.start-1,v.length));
   f.start.max=count()-1;f.length.max=count()-current();
   f.start.oninput=()=>{f.length.max=count()-Number(f.start.value)+1;f.length.value=Math.min(+f.length.value,+f.length.max)};
  },null,()=>count()-current()<2],['Add to Timeline',addBrush,null,()=>!brush.active()],['Preview',previewBrush,null,()=>!brush.active()],['Load brush','LOADBRUSH'],['Save brush','SAVEBRUSH']]],
 ['AnimPainting',()=>auto=!auto,()=>auto],['Move',()=>generate(false)],
 ['Metamorphosis',()=>generate(true),null,()=>!brush.active()||!state().spareBrush],['Frames to sheet',sheet]]};
}


// Interpolate signed distances to the two masks. Keep the original endpoint pixels.
function morphFrames(a,b,count,w,h){
 function field(src){
  const c=surface(w,h);c.getContext('2d').drawImage(src,Math.floor((w-src.width)/2),Math.floor((h-src.height)/2));
  const image=pixels(c),data=image.data,n=w*h,dist=new Int32Array(n),color=new Int32Array(n),queue=[];
  const inside=i=>data[i*4+3]>0;
  for(let i=0;i<n;i++){
   const x=i%w;
   color[i]=i;
   if((inside(i)&&(x===0||x===w-1||i<w||i>=n-w))||[i-1,i+1,i-w,i+w].some(j=>j>=0&&j<n&&Math.abs(j%w-x)<=1&&inside(i)!==inside(j))){
    dist[i]=1;queue.push(i);
    if(!inside(i))color[i]=[i-1,i+1,i-w,i+w].find(j=>j>=0&&j<n&&Math.abs(j%w-x)<=1&&inside(j))??i;
   }
  }
  for(const i of queue)for(const j of [i-1,i+1,i-w,i+w]){
   if(j<0||j>=n||Math.abs(j%w-i%w)>1||dist[j])continue;
   dist[j]=dist[i]+1;if(!inside(j))color[j]=color[i];queue.push(j);
  }
  for(let i=0;i<n;i++)if(!inside(i))dist[i]=-(dist[i]||w+h);
  return {c,data,dist,color};
 }
 const start=field(a),end=field(b),pal=P.get(),indexed=P.isLocked()||File.getCurrentFile().classic?.format?.indexed;
 return Array.from({length:count},(_,frame)=>{
  if(!frame)return start.c;if(frame===count-1)return end.c;
  const t=frame/(count-1),c=surface(w,h),ctx=c.getContext('2d'),im=ctx.createImageData(w,h);
  for(let i=0;i<w*h;i++){
   if(start.dist[i]*(1-t)+end.dist[i]*t<0)continue;
   const rgb=[0,1,2].map(k=>Math.round(start.data[4*start.color[i]+k]*(1-t)+end.data[4*end.color[i]+k]*t));
   let col=rgb,best=Infinity;
   if(indexed)for(const p of pal){
    const d=(p[0]-rgb[0])**2+(p[1]-rgb[1])**2+(p[2]-rgb[2])**2;
    if(d<best){best=d;col=p}
   }
   im.data.set(col.slice(0,3),i*4);
   im.data[i*4+3]=Math.round(start.data[4*start.color[i]+3]*(1-t)+end.data[4*end.color[i]+3]*t);
  }
  ctx.putImageData(im,0,0);return c;
 });
}
