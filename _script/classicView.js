import {pixelAspect} from './classicScreen.js';
import {resolveHAM} from './classicHAM.js';
import Palette from './ui/palette.js';
import Editor from './ui/editor.js';
import File from './image.js';
import Input from './ui/input.js';
import Modal from './ui/modal.js';
import Options from './ui/components/toolOptions.js';
import {raster,line} from './classicRaster.js';

export function classicView(s,current,update,el,close){
 const view={};
 const body=document.body,rect=el(body,'div','ivLens');
 const panel=i=>Editor.panel(i),split=()=>Editor.isStateActive('splitPanel');
 const left=()=>panel(0).view,right=()=>panel(1).view;
 const main=()=>left().getCanvas();
 let saved,zoom=8,g,timer,previews=[],last={x:160,y:128},target=last;
 let mode='fit',panDrag,page;
 const outline=el(body,'div','ivPageRect');
 function movePage(x,y){
  if(!page)return;
  const r=main().getBoundingClientRect(),w=r.width*page.fw,h=r.height*page.fh;
  page.x=Math.min(1-page.fw,Math.max(0,x));page.y=Math.min(1-page.fh,Math.max(0,y));
  Object.assign(outline.style,{display:'block',left:r.left+r.width*page.x+'px',top:r.top+r.height*page.y+'px',width:w+'px',height:h+'px'});
 }
 function showPage(apply=false){
  if(page){
   const p=page;page=null;outline.style.display='none';
   body.classList.toggle('noBox',p.box);body.classList.toggle('noBar',p.bar);
   body.classList.toggle('allHidden',p.hidden);s.layout(true);
   mode=p.mode;left().setZoom(p.zoom);left().setPanning(p.pan.x,p.pan.y);
   if(apply&&(p.fw<1||p.fh<1)){
    const v=panel(0).getViewPort().getBoundingClientRect();
    mode='section';left().setZoom(Math.min(v.width/(p.fw*main().width*(body.classList.contains('aspect')?pixelAspect(File.getCurrentFile()?.classic?.format):1)),v.height/(p.fh*main().height)));
   }
   if(apply)focusLeft({x:(p.x+p.fw/2)*main().width-.5,y:(p.y+p.fh/2)*main().height-.5});
   if(p.split)magnify(true);
  }else{
   const wasSplit=split();if(wasSplit)magnify();
   const a=main().getBoundingClientRect(),v=panel(0).getViewPort().getBoundingClientRect();
   const size=s.screenSize();
   page={mode,pan:left().getPanning(),zoom:left().getZoom(),split:wasSplit,box:body.classList.contains('noBox'),bar:body.classList.contains('noBar'),hidden:body.classList.contains('allHidden'),fw:Math.min(1,size.width/main().width),fh:Math.min(1,size.height/main().height)};
   body.classList.add('noBox','noBar','allHidden');s.layout();display('fit');
   movePage((v.left-a.left)/a.width,(v.top-a.top)/a.height);
  }
 }
 function pageKey(key,alt){
  const {width,height}=s.screenSize();
  if(key==='Alt')return;
  if(!key.startsWith('Arrow'))return showPage(key==='Enter');
  movePage(page.x+((key==='ArrowRight')-(key==='ArrowLeft'))*(alt?page.fw:1/Math.min(main().width,width)),page.y+((key==='ArrowDown')-(key==='ArrowUp'))*(alt?page.fh:1/Math.min(main().height,height)));
 }
 const marker=el(panel(0).getViewPort(),'div','ivDetail');
 function display(next=mode){
  if(split())magnify();
  mode=next;
  panel(0).zoomToFit(mode);
 }
 function resetPointer(){
  page=null;last=target={x:Math.floor(main().width/2),y:Math.floor(main().height/2)};
  s.pointer=null;
 }
 function mark(){
  if(!saved||!split()){marker.hidden=true;return}
  const a=main().getBoundingClientRect(),b=right().getCanvas().getBoundingClientRect();
  const l=panel(0).getViewPort().getBoundingClientRect(),r=panel(1).getViewPort().getBoundingClientRect();
  if(!b.width||!b.height)return;
  marker.hidden=false;
  Object.assign(marker.style,{left:a.left-l.left+(r.left-b.left)*a.width/b.width+'px',
   top:a.top-l.top+(r.top-b.top)*a.height/b.height+'px',
   width:r.width*a.width/b.width+'px',height:r.height*a.height/b.height+'px'});
 }
 const mutation=new MutationObserver(mark);
 const resize=new ResizeObserver(()=>{if(saved&&split()){focusLeft(target);center(target)}});
 for(const i of [0,1]){
  const viewport=panel(i).getViewPort();
  resize.observe(viewport);
  mutation.observe(viewport.querySelector('.canvascontainer'),{attributes:true,attributeFilter:['style']});
  viewport.addEventListener('dblclick',e=>{
   if(body.classList.contains('classic')&&!e.target.closest('.canvascontainer')&&!g&&!s.place)display('fit');
  });
 }
 function focusLeft(p){
  const a=main().getBoundingClientRect(),v=panel(0).getViewPort().getBoundingClientRect(),pan=left().getPanning();
  const origin=(size,length,mid)=>length<=size?(size-length)/2:Math.max(size-length,Math.min(0,Math.round(size/2-mid)));
  left().setPanning(pan.x+v.left-a.left+origin(v.width,a.width,(p.x+.5)*a.width/main().width),
   pan.y+v.top-a.top+origin(v.height,a.height,(p.y+.5)*a.height/main().height));
 }
 function center(p){
  const c=right().getCanvas().getBoundingClientRect(),v=panel(1).getViewPort().getBoundingClientRect(),pan=right().getPanning();
  const dx=v.left+v.width/2-c.left-(p.x+.5)*c.width/main().width;
  const dy=v.top+v.height/2-c.top-(p.y+.5)*c.height/main().height;
  right().setPanning(pan.x+dx,pan.y+dy);
  target=p;mark();
 }
 function lens(){
  const c=main().getBoundingClientRect(),v=panel(0).getViewPort().getBoundingClientRect();
  const w=(v.width*(1-Editor.classicRatio())-4)*left().getZoom()/zoom,h=v.height*left().getZoom()/zoom;
  Object.assign(rect.style,{display:'block',width:w+'px',height:h+'px',
   left:c.left+(last.x+.5)*c.width/main().width-w/2+'px',top:c.top+(last.y+.5)*c.height/main().height-h/2+'px'});
 }
 function magnify(direct=false){
  if(!s.picking)cancel();
  if(split()){
   marker.hidden=true;Editor.setActivePanel(0);Editor.splitPanel();
   if(saved){left().setZoom(saved.zoom);left().setPanning(saved.x,saved.y);saved=null}
   else panel(0).zoomToFit();
  }else if(direct){
   saved={...left().getPanning(),zoom:left().getZoom()};
   Editor.splitPanel();focusLeft(last);
   zoom=Math.max(zoom,Math.ceil(saved.zoom)+1);
   right().setZoom(zoom);center(last);Editor.setActivePanel(1);
  }else{s.place='lens';lens()}
  update();
 }
 function scale(n){
  zoom=Math.max(2,Math.min(64,zoom+n));
  if(split()){right().setZoom(zoom);center(target)}
  if(s.place==='lens')lens();
 }
 function scroll(dx,dy){
  if(!split()){const a=left().getPanning();left().setPanning(a.x-dx*left().getZoom(),a.y-dy*left().getZoom());return}
  if(split())center({x:Math.max(0,Math.min(main().width-1,target.x+dx)),y:Math.max(0,Math.min(main().height-1,target.y+dy))});
 }
 function cancel(){
  s.liveStroke?.(null);
  const picking=s.picking;if(g?.focus)s.center=null;delete s.rotation;
  body.classList.remove("ivPanning");panDrag=null;s.commitStencil=null;s.origin=null;s.gesture=null;s.picking=null;s.finishCapture=null;clearInterval(timer);g=null;s.place=null;rect.style.display='none';
  previews.forEach(c=>c.remove());previews=[];
  document.querySelectorAll('.ivPlane').forEach(c=>c.remove());
  if(picking)update();
 }
 function preview(){
  if(!previews.length)for(const c of document.querySelectorAll('.maincanvas')){
   const layer=el(c.parentElement,'canvas','ivPreview');
   layer.width=c.width;layer.height=c.height;previews.push(layer);
  }
  if([0,1,5].includes(g.tool)&&!g.filled&&s.liveStroke(g.draw,g.advance,previews))return;
  const {image,initial}=g.draw;
  let display=image;
  if(!s.fastAdjust&&File.getCurrentFile().classic?.format?.colors==='HAM6'){
   display=new ImageData(image.data.slice(),image.width,image.height);resolveHAM(display,Palette.get());
  }
  const delta=new ImageData(image.width,image.height),src=new Uint32Array(display.data.buffer),base=new Uint32Array(initial.data.buffer),out=new Uint32Array(delta.data.buffer);
  for(let i=0;i<src.length;i++)if(src[i]!==base[i])out[i]=src[i];
  const {x,y}=File.layerToDoc({x:0,y:0});
  previews.forEach(c=>{const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);ctx.putImageData(delta,x,y)});
 }
 function finish(){
  if(!g)return;
  if(!g.focus&&(g.filled||g.tool===4)&&(['Circular','Contours','Highlight'].includes(s.fill)&&!s.center||['Line','Shape'].includes(s.fill))){
   g.drag=false;g.focus=true;preview();return;
  }
  if(g.tool===9)g.draw.shape(9,g.points,g.filled,g.trace);
  g.draw.finishFast();
  const action=g,center=s.center;
  if(g.draw.stamps.length){
   const {x,y,z=0}=g.draw.stamps.at(-1);
   s.lastStamp={x,y,z};
   const meta=File.getCurrentFile().classic;
   if(meta?.motion)meta.motion={start:s.lastStamp,end:s.lastStamp};
  }
  cancel();s.center=center;
  try{s.finishStroke(action.draw,action.advance,action.tool===4?action.points[0]:null)}
  finally{if(action.focus)s.center=null;if(action.ellipse)update(true)}
 }
 function point(e,c,snap){
  const r=c.getBoundingClientRect();
  const axis=(v,n,unit,origin)=>{
   let i=Math.floor(v*n);
   if(snap&&s.grid)i=origin+Math.round((i-origin)/unit)*unit;
   return Math.min(n-1,Math.max(0,i));
  };
  return {x:axis((e.clientX-r.left)/r.width,c.width,s.gx,s.ox),y:axis((e.clientY-r.top)/r.height,c.height,s.gy,s.oy)};
 }
 s.square=(a,b)=>{
  const dx=b.x-a.x,dy=b.y-a.y;
  const n=Math.min(Math.max(Math.abs(dx),Math.abs(dy)),dx<0?a.x:main().width-1-a.x,dy<0?a.y:main().height-1-a.y);
  return {x:a.x+(dx<0?-n:n),y:Math.max(0,Math.min(main().height-1,a.y+Math.round((dy<0?-n:n)*s.ratio())))};
 };
 const stopping=new Set();
 window.addEventListener('blur',()=>stopping.clear());
 window.addEventListener('pointercancel',e=>stopping.delete(e.pointerId),true);
 function handle(e){
  if(e.type==='pointerdown'&&s.stopPlayback?.(e.target))stopping.add(e.pointerId);
  if(stopping.has(e.pointerId)){
   if(e.type==='pointerup')stopping.delete(e.pointerId);
   e.stopImmediatePropagation();e.preventDefault();return;
  }
  if(s.showingStencil)return;
  if(!body.classList.contains('classic')||Modal.isVisible()||document.querySelector('dialog:modal'))return;
  if(e.button===2&&body.classList.contains('noBar')&&e.clientY<document.querySelector('.container').getBoundingClientRect().top+1)return;
  const down=e.type==='pointerdown',up=e.type==='pointerup',move=e.type==='pointermove';
  if(page){
   e.stopImmediatePropagation();e.preventDefault();
   if(down||e.buttons||up){const r=main().getBoundingClientRect();movePage((e.clientX-r.left)/r.width-page.fw/2,(e.clientY-r.top)/r.height-page.fh/2)}
   if(up)showPage(true);return;
  }
  if(panDrag&&panDrag.id===e.pointerId){
   e.preventDefault();e.stopImmediatePropagation();
   const {view,x,y,start}=panDrag;
   view.setPanning(start.x+e.clientX-x,start.y+e.clientY-y);
   if(up){panDrag=null;body.classList.remove('ivPanning')}
   return;
  }
  let c=s.gesture?.canvas|| (g?.drag?g.canvas:e.target.closest?.('.viewport')?.querySelector('.maincanvas'));
  // Fractional hit tests can include the adjacent toolbar border on small displays.
  if(!c&&down&&e.target.matches?.('aside.iv,header.iv:not(.open)')){
   const candidate=split()?right().getCanvas():main();
   const v=candidate.closest('.viewport').getBoundingClientRect();
   if(e.clientX>=v.left&&e.clientX<v.right&&e.clientY>=v.top&&e.clientY<v.bottom)c=candidate;
  }
  if(g?.pending)return;
  if(!c||e.button===1||g?.drag&&g.id!==e.pointerId)return;
  const bounds=c.getBoundingClientRect();
  const outside=e.clientX<bounds.left||e.clientX>=bounds.right||e.clientY<bounds.top||e.clientY>=bounds.bottom;
  if(outside&&!g?.drag&&!s.gesture?.canvas){
   s.pointer=null;if(s.coords)update(true);
   if(down){
    close();e.preventDefault();e.stopImmediatePropagation();
    if(e.button===0&&!g&&!s.place){
     const view=c===main()?left():right();
     body.classList.add('ivPanning');
     panDrag={view,start:view.getPanning(),x:e.clientX,y:e.clientY,id:e.pointerId};
     e.target.setPointerCapture(e.pointerId);
    }
   }
   return;
  }
  const raw=point(e,c,false);
  if(view.mixerPick&&!s.place&&document.querySelector('dialog.mixer[open]')){
   e.preventDefault();e.stopImmediatePropagation();if(down)view.mixerPick(raw,e.button===2);return;
  }
  if(s.maskPick){
   e.preventDefault();e.stopImmediatePropagation();
   if(down)s.maskPick(raw,e.button===2);
   return;
  }
  let p=point(e,c,[0,2,6,7,8,10,11].includes(g?.tool??current()));
  if(s.perspective&&!s.place&&!s.gesture)p=s.projectPoint(p,e.ctrlKey);
  if(g&&e.shiftKey){
   const a=g.points[0];
   if(g.tool===6)p=s.square(a,p);
   if([0,1,2,5].includes(g.tool)||g.tool===3&&g.drag){
    const base=g.lockStart??=[2,3].includes(g.tool)?a:g.last;
    if(p.x!==base.x||p.y!==base.y)g.axis??=Math.abs(p.x-base.x)>Math.abs(p.y-base.y)?'y':'x';
    if(g.axis)p[g.axis]=base[g.axis];
   }
  }else if(g){g.lockStart=g.axis=null}
  if(move&&!g&&s.perspective)s.showPlane(c,p);
  if(down)s.origin=raw;if(move||down){last=raw;s.pointer=raw;if(s.coords||s.position)update(true)}
  if(down&&!g&&s.perspective&&!s.place)s.recordPlane();

  if(down&&!g&&current()===10&&!s.gesture&&!s.place)s.resumePickup?.();
  if(s.gesture){
   const action=s.gesture;
   e.preventDefault();e.stopImmediatePropagation();
   if(down){close();action.canvas=c;c.setPointerCapture(e.pointerId)}
   if(up){action.canvas=null;s.origin=null}
   if(!previews.length)for(const v of document.querySelectorAll('.maincanvas')){
    const layer=el(v.parentElement,'canvas','ivPreview');layer.width=v.width;layer.height=v.height;previews.push(layer);
   }
   const ctx=previews[0].getContext('2d');ctx.clearRect(0,0,c.width,c.height);
   ctx.save();const done=action(s.picking?point(e,c,true):raw,ctx,e);ctx.restore();
   for(const v of previews.slice(1)){const d=v.getContext('2d');d.clearRect(0,0,v.width,v.height);d.drawImage(ctx.canvas,0,0)}
   if(done){cancel();done();update()}
   return;
  }
  if(s.place){
   if(s.place==='lens')lens();
   else if(move){
    if(!previews.length){const layer=el(c.parentNode,'canvas','ivPreview');layer.width=c.width;layer.height=c.height;previews.push(layer)}
    const ctx=previews[0].getContext('2d');
    ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle='white';ctx.globalCompositeOperation='difference';
    ctx.fillRect(raw.x,0,1,c.height);ctx.fillRect(0,raw.y,c.width,1);
    const center=File.getCurrentFile().classic?.perspectiveCenter||{x:c.width>>1,y:c.height>>1};
    if(s.perspective){ctx.fillRect(center.x-4,center.y,9,1);ctx.fillRect(center.x,center.y-4,1,9)}
   }
   e.stopImmediatePropagation();e.preventDefault();
   if(down){
    const fn=s.place;cancel();
    if(fn==='lens')magnify(true);else fn(raw,e.button===2);
    update();
   }
   return;
  }
  if(!g&&(!down||Input.isSpaceDown()||e.metaKey))return;
  const tool=g?.tool??current();
  if(tool<0||tool>9||e.button>2)return;
  if(!g&&!e.target.closest('.canvascontainer')&&!e.target.matches('aside.iv,header.iv'))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(g?.focus){
   s.center=p;
   const a=g.draw.bounds;
   if(a&&['Line','Shape'].includes(s.fill))s.angle=Math.atan2(p.y-a.y,p.x-a.x)*180/Math.PI;
   if(tool===4)g.draw.flood(g.points[0]);
   else g.draw.shape(tool,[1,9].includes(tool)?g.points:[g.points[0],g.radius||g.last],true);
   if(down)finish();else{
    preview();
    if(a)for(const layer of previews){
     const ctx=layer.getContext('2d');ctx.save();ctx.strokeStyle='white';ctx.setLineDash([2,2]);
     ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.restore();
    }
   }
   return;
  }
  if(g?.ellipse){
   const a=g.points[0];
   if(!g.turning)g.radius={...p};
   if(down){g.turning=true;g.drag=true;g.id=e.pointerId;c.setPointerCapture(e.pointerId);g.startAngle=Math.atan2(p.y-a.y,p.x-a.x)}
   if(g.turning){
    g.radius.rotation=Math.atan2(p.y-a.y,p.x-a.x)-g.startAngle;
    s.rotation=Math.round(g.radius.rotation*180/Math.PI);update(true);
   }
   g.trace||=e.ctrlKey;g.draw.shape(8,[a,g.radius],g.filled,g.trace);
   if(up&&g.turning)finish();else preview();
   return;
  }
  if(down){
   close();
   if(g){
    if(tool===9){
     if(Math.hypot(g.points[0].x-p.x,g.points[0].y-p.y)<=1){g.points.push(g.points[0]);finish()}
     else{g.points.push(p);g.draw.shape(9,g.points,g.filled,g.trace);preview()}
    }else if(tool===3){g.draw.shape(3,[g.points[0],p,g.end],false,g.trace);finish()}
    return;
   }
   const draw=raster(s,e.button===2);if(!draw)return;
   draw.fast=!!s.fast&&[2,3,6,7,8,9].includes(tool)&&!(tool!==2&&tool!==3&&Options.isFill());
   draw.seedTile(p);
   Editor.setActivePanel(c===main()?0:1);
   g={advance:e.altKey,tool,draw,points:[p],last:p,canvas:c,drag:tool!==9,id:e.pointerId,filled:[1,6,7,8,9].includes(tool)&&Options.isFill()};
   if(g.drag)c.setPointerCapture(e.pointerId);
   if(tool===4){
    const job=g;job.pending=true;
    draw.floodAsync(p,()=>g===job).then(()=>{if(g===job){job.pending=false;finish()}});
    return
   }
   if(tool===5)timer=setInterval(()=>{draw.stroke([g.last],true);preview()},24);
   if(tool<2||tool===5)draw.stroke([p],tool===5);
   else draw.shape(tool,[p,p],g.filled);
   preview();return;
  }
  if(!g)return;
  if(!g.drag){
   if(move){
    if(e.ctrlKey)g.trace=true;
    if(tool===9)g.draw.shape(9,[...g.points,p],g.filled,g.trace);
    else g.draw.shape(3,[g.points[0],p,g.end],false,g.trace);
    preview();
   }
   return;
  }

  if(tool===3){
   g.draw.shape(2,[g.points[0],p],false);
   if(up){g.end=p;g.drag=false}
  }else if(tool===0||tool===1||tool===5){
   if(p.x!==g.last.x||p.y!==g.last.y){
    g.points.push(p);
    if(g.filled||s.spacing==='N Total'&&tool===1)g.draw.shape(1,g.points,g.filled);
    else g.draw.stroke(tool===0||s.perspective&&s.grid?[p]:line(g.last,p).slice(1),tool===5);
   }
  }else g.draw.shape(tool,[g.points[0],p],g.filled,e.ctrlKey);
  g.last=p;
  if(up&&tool===8&&p.x===g.points[0].x&&p.y===g.points[0].y){g.drag=false;g.ellipse=true;return}
  if(up&&tool!==3)finish();else preview();
 }
 for(const event of ['pointerdown','pointermove','pointerup'])window.addEventListener(event,handle,true);
 for(const event of ['blur','pointercancel'])window.addEventListener(event,cancel);
 function viewport(){
  const a=main().getBoundingClientRect(),r=panel(0).getViewPort().getBoundingClientRect();
  const axis=(val,size,max)=>Math.min(max,Math.max(0,Math.round(val*max/size)));
  const x=axis(r.left-a.left,a.width,main().width),y=axis(r.top-a.top,a.height,main().height);
  return {x,y,w:axis(r.right-a.left,a.width,main().width)-x,h:axis(r.bottom-a.top,a.height,main().height)-y,
   mode,split:split(),zoom,target:{...target},pan:{...left().getPanning()},scale:left().getZoom(),vw:innerWidth,vh:innerHeight};
 }
 function restoreViewport(v){
  if(split())magnify();
  display(v?.mode||'fit');
  if(!v)return;
  if(v.vw===innerWidth&&v.vh===innerHeight&&v.mode!=='fit'){
   left().setZoom(v.scale);left().setPanning(v.pan.x,v.pan.y);
  }
  if(v.split){last=v.target;zoom=v.zoom;magnify(true)}
 }
 return Object.assign(view,{abortStroke:()=>{if(!g||g.tool===9)return false;cancel();return true},viewport,restoreViewport,showPage,pageKey,inPage:()=>!!page,display,resetPointer,cancel,magnify,scale,scroll,split,finishPolygon:()=>{if(s.finishCapture?.())return true;if(g?.tool===9&&g.filled){finish();return true}},
  scrollPage:(dx,dy)=>{
   const i=split()?1:0,v=panel(i).getViewPort(),z=panel(i).view.getZoom();
   scroll(dx*Math.floor(v.clientWidth/z),dy*Math.floor(v.clientHeight/z));
  },
  follow:(x,y)=>{
   const a=main().getBoundingClientRect(),v=panel(0).getViewPort().getBoundingClientRect();
   const px=a.left+x*a.width/main().width,py=a.top+y*a.height/main().height;
   if(px<v.left||px>=v.right-2||py<v.top||py>=v.bottom-2)focusLeft({x,y});
  },
  center:()=>{if(split())center(last);else focusLeft(last)},place:fn=>{cancel();s.place=fn}});
}
