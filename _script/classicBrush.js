import {readPerspective,writePerspective,poseFrom,poseFields,perspectiveScale,matrixFor} from './classicPerspective.js';
import {rotation,nearClip,composeRotation,screenAngles} from './classicGeometry.js';
import History from './services/historyservice.js';
import Bus from './util/eventbus.js';
import {EVENT as E} from './enum.js';
import File from './image.js';
import B from './ui/brush.js';
import P from './ui/palette.js';
import Color from './util/color.js';
import {raster} from './classicRaster.js';

export function surface(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
export function pixels(c){return c.getContext('2d').getImageData(0,0,c.width,c.height)}
export async function decode(url){
 if(!url?.startsWith('data:image/png'))throw Error('Expected PNG brush');
 const img=new Image();img.src=url;await img.decode();
 const c=surface(img.width,img.height);c.getContext('2d').drawImage(img,0,0);return c;
}
const {round,min,max,abs,sin,cos,PI}=Math;
export function transform(src,v,rows){
 const {width:w,height:h}=src;
 const {a:ax,b:ay,c:cx,d:cy,zx,zy}=rotation(v);
 const width=v.width||w,height=v.height||h,skew=v.skew||0,bx=v.bx||0,by=v.by||0;
 const px=v.px??width/2,py=v.py??height/2,depth=v.distance||max(width,height)*3;
 // Express the translated projection relative to the projected handle.
 // Off-axis terms keep a tilted tile visible away from the horizon.
 const a=ax-(v.screenX||0)*zx/depth,c=cx-(v.screenX||0)*zy/depth;
 const b=ay-(v.screenY||0)*zx/depth,d=cy-(v.screenY||0)*zy/depth;
 const corners=nearClip([[0,0],[width,0],[width,height],[0,height]].map(([x,y])=>{
  x-=px;y-=py;
  return [a*x+c*y,b*x+d*y,depth+(v.z||0)+x*zx+y*zy];
 })).map(([x,y,z])=>[x*depth/z,y*depth/z]);
 if(!corners.length)corners.push([0,0]);
 const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
 const l=v.tileWidth?-(v.centerX??v.tileWidth/2):min(...xs),t=v.tileHeight?-(v.centerY??v.tileHeight/2):min(...ys);
 const W=v.tileWidth||min(4096,max(1,Math.ceil(max(...xs)-l-1e-7)+abs(skew)+abs(bx)));
 const H=v.tileHeight||min(4096,max(1,Math.ceil(max(...ys)-t-1e-7)+abs(by)));
 const out=surface(W,H),ctx=out.getContext('2d'),im=ctx.createImageData(W,H);
 if(rows)out.indexRows=Array.from({length:H},()=>Array(W).fill(-1));
 const input=new Uint32Array(pixels(src).data.buffer),dest=new Uint32Array(im.data.buffer);
 const bend=(p,k=.5)=>sin(PI*.5*(p<k?p/k:1+(p-k)/(1-k)));
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const X=x+.5+l-skew*(y/H)+min(0,skew)-bx*bend(y/H,v.bendAt)+min(0,bx);
  const Y=y+.5+t-by*bend(x/W,v.bendAt)+min(0,by);
  const A=a-X*zx/depth,C=c-X*zy/depth,D=d-Y*zy/depth,E=b-Y*zx/depth;
  const det=A*D-C*E,k=(1+(v.z||0)/depth)/det;
  if(!Number.isFinite(k)||abs(det)<1e-8)continue;
  let u=(px+(X*D-C*Y)*k)*w/width,j=(py+(A*Y-X*E)*k)*h/height;
  if(depth+(v.z||0)+(u*width/w-px)*zx+(j*height/h-py)*zy<1)continue;
  if(v.tileWidth){u=((u%w)+w)%w;j=((j%h)+h)%h}
  if(u>=0&&u<w&&j>=0&&j<h){
   const col=v.flipX?w-1-Math.floor(u):Math.floor(u),row=v.flipY?h-1-Math.floor(j):Math.floor(j);
   dest[x+y*W]=input[col+row*w];if(rows)out.indexRows[y][x]=rows[row]?.[col]??-1;
  }
 }
 ctx.putImageData(im,0,0);out.outline=corners.map(([x,y])=>[x-l,y-t]);out.pivot={x:round(-l),y:round(-t)};return out;
}

export function brushTools({s,mixer,state,tool,view,form,update,emit,save}){
 let frames=[],original=[],phase=0,index=0,owner,poly=false;
 function recolor(swap){
  const bg=P.get()[P.getBackColorIndex()]||Color.fromString(P.getBackgroundColor()),fg=P.get()[P.getDrawColorIndex()]||Color.fromString(P.getDrawColor());
  if(!bg||!fg||!active())return;
  const edit=c=>{
   const out=surface(c.width,c.height),im=pixels(c),d=im.data;
   for(let i=0;i<d.length;i+=4){
    if(!d[i+3])continue;
    const same=color=>[0,1,2].every(k=>d[i+k]===color[k]);
    if(same(bg))d.set(fg.slice(0,3),i);
    else if(swap&&same(fg))d.set(bg.slice(0,3),i);
   }
   out.getContext('2d').putImageData(im,0,0);return out;
  };
  const before=File.clone(),old=phase;
  original=original.map(edit);set(frames.map(edit),{...state().brush,indexRows:null},false);use(old);
  History.add(E.imageHistory,before,File.clone());
 }
 function seek(n){
  const m=state().brush,count=frames.length;
  const target=(n+count)%count,ids=Array.from({length:count},(_,i)=>i);
  if(m.direction==='Reverse')ids.reverse();
  if(m.direction==='Ping pong')ids.push(...ids.slice(1,-1).reverse());
  const sum=list=>list.reduce((total,i)=>total+(m.durations?.[i]||1),0);
  use(sum(ids.slice(0,ids.indexOf(target)))*duration()/sum(ids));
 }
 function sync(){
  if(owner===File.getCurrentFile())return;
  owner=File.getCurrentFile();frames=[];original=[];
  if(B.get().studio)B.set('preset',0);
 }
 const active=()=>!!state().brush&&frames.length>0;
 Bus.on(E.brushOptionsChanged,()=>{
  if(!document.body.classList.contains('classic')||B.get().type!=='brush'||B.get().studio||B.get().url)return;
  const c=surface(B.mask().width,B.mask().height);
  c.getContext('2d').drawImage(B.mask(),0,0);
  set([c]);
 });
 function cel(i){
  const m=state().brush||{},n=frames.length;
  if(n<=1)return 0;
  const ids=Array.from({length:n},(_,k)=>k);
  if(m.direction==='Reverse')ids.reverse();
  if(m.direction==='Ping pong')ids.push(...ids.slice(1,-1).reverse());
  const duration=k=>m.durations?.[k]||1;
  const len=ids.reduce((sum,k)=>sum+duration(k),0);
  const period=m.period||len;
  let j=Math.floor(((i%period)+period)%period*len/period+1e-9);
  return ids.find(k=>(j-=duration(k))<0)??0;
 }
 s.celAt=i=>frames[cel(phase+i)];
 function setDuration(){
  const m=state().brush;
  form('AnimBrush Duration',{period:['Stamps per cycle',duration()]},v=>{m.period=v.period;use(0);save()}).period.max=512;
 }
 function timing(){
  const m=state().brush;
  const f=form('AnimBrush Settings',{timing:['Timing',m.period?'Manual':'Auto',['Auto','Manual']],period:['Duration',duration()],cel:['Current',index+1],duration:['Hold stamps',m.durations?.[index]||1],direction:['Direction',m.direction||'Forward',['Forward','Reverse','Ping pong']]},v=>{
   if(v.timing==='Auto')delete m.period;else m.period=v.period;m.durations=holds;holds[v.cel-1]=v.duration;m.direction=v.direction;
   seek(v.cel-1);save();
  });
  const dlg=f.period.closest('dialog'),note=document.createElement('p');
  note.textContent=frames.length+' cels';dlg.querySelector('h2').after(note);
  f.period.max=102400;f.cel.max=frames.length;f.duration.max=100;
  const holds=[...(m.durations||[])];
  function sync(){
   if(f.timing.value==='Auto')f.period.value=frames.reduce((n,_,i)=>n+(holds[i]||1)*(f.direction.value==='Ping pong'&&i>0&&i<frames.length-1?2:1),0);
  }
  f.period.oninput=()=>{f.timing.value='Manual';f.timing.dispatchEvent(new Event('refresh'))};
  f.direction.onchange=f.timing.onchange=sync;
  f.cel.oninput=()=>f.duration.value=holds[+f.cel.value-1]||1;
  f.duration.oninput=()=>{if(f.cel.validity.valid&&f.duration.validity.valid)holds[+f.cel.value-1]=+f.duration.value;sync()};
 }
 function use(i=0){
  if(!frames.length)return;
  delete state().preset;phase=i;index=cel(i);
  const img=frames[index],meta=state().brush;
  if(!meta)return;
  meta.phase=i;
  B.set('brush',{type:'brush',img,width:img.width,height:img.height,softness:0,opacity:100,flow:100,jitter:0,
   background:meta.background,handle:meta.handle,studio:meta});
 }
 function stash(animated){
  const m=state().brush;
  if(m&&(m.frames.length>1)!==animated)state()[animated?'lastStill':'lastAnim']=m;
 }
 async function recall(animated){
  const m=state()[animated?'lastAnim':'lastStill'];
  if(!m)return;
  stash(animated);delete state()[animated?'lastAnim':'lastStill'];await load(m);tool(1);save();
 }
 function freeAnim(){
  delete state().lastAnim;
  if(frames.length>1){
   delete state().brush;frames=[];original=[];B.set('preset',0);
   if(state().lastStill)return recall(false);
  }
  save();
 }
 function set(list,props={},reset=true){
  s.cachedProjection=null;
  if(reset){stash(list.length>1);s.mode=0}
  frames=list;owner=File.getCurrentFile();
  if(reset){original=list;props.source??=list.map(c=>c.toDataURL());props.sourceBackground=props.background===undefined?P.get()[P.getBackColorIndex()]:props.background;props.sourceHandle=props.handle;props.sourceRows=props.indexRows}
  state().brush={version:1,iffMode:state().format?.colors?.toLowerCase(),ranges:structuredClone(P.getColorRanges()||[]),palette:structuredClone(P.get()),background:P.get()[P.getBackColorIndex()]?.slice(),...props,
   frames:list.map(c=>c.toDataURL()),original:original.map(c=>c.toDataURL())};
  use(props.phase||0);if(!s.resizing)tool(1,false,false,null,true);save();
 }
 async function load(meta){
  const doc=File.getCurrentFile();
  const list=await Promise.all(meta.frames.map(decode));
  const base=await Promise.all((meta.original||meta.frames).map(decode));
  if(doc!==File.getCurrentFile())return;
  owner=doc;frames=list;original=base;state().brush=meta;use(meta.phase||0);
 }
 B.importStudio=async meta=>{await load(meta);tool(1);save()};
 File.restoreStudio=async doc=>{
  owner=doc;frames=[];original=[];
  if(doc.classic?.brush){
   const preset=doc.classic.preset;await load(doc.classic.brush);
   if(preset!=null&&doc===File.getCurrentFile()){B.set('preset',preset);doc.classic.preset=preset}
  }
  else if(B.get().studio)B.set('preset',0);
 };
 function drag(fn){
  view.cancel();let start;
  s.gesture=(p,ctx,e)=>{
   if(e.type==='pointerdown')start=p;
   if(!start)return;
   ctx.strokeStyle='white';ctx.setLineDash([2,1]);ctx.imageSmoothingEnabled=false;
   const apply=fn(start,p,ctx,e);
   if(e.type==='pointerup')return apply;
  };
 }
 s.resumePickup=()=>capture(false,poly);
 function capture(anim=false,polygon,first=0,length=File.getFrameCount()){
  s.perspective=false;
  if(!s.picking)poly=false;
  poly=polygon??(!!s.picking&&!poly);tool(10,false,false,null,true);s.picking=poly?'Polygon':'Rectangle';
  const points=[],promptCount=!anim;let cut;
  s.gesture=(p,ctx,e)=>{
   const down=e.type==='pointerdown';
   if(!points.length&&!down)return;
   if(!points.length){cut=e.button===2;anim||=e.altKey}
   if(!poly&&points.length&&e.shiftKey)p=s.square(points[0],p);
   if(poly&&points.length>=2)s.finishCapture=()=>{
    if(points.length<3)return false;
    const finish=s.gesture(points[0],ctx,{type:'pointerdown'});view.cancel();finish();return true;
   };
   const done=poly?down&&points.length>=3&&Math.hypot(p.x-points[0].x,p.y-points[0].y)<=2:e.type==='pointerup';
   if(down&&!done)points.push(p);
   const path=poly?points:[points[0],p],xs=path.map(q=>q.x),ys=path.map(q=>q.y);
   const edge=s.excl&&s.grid&&!poly?0:1;
   const x=min(...xs),y=min(...ys),w=max(1,max(...xs)-x+edge),h=max(1,max(...ys)-y+edge);
   ctx.strokeStyle='white';ctx.setLineDash([2,1]);
   const outline=new Path2D();
   if(poly){for(const q of [...points,p])outline.lineTo(q.x+.5,q.y+.5);outline.closePath()}
   else outline.rect(x+.5,y+.5,w-1,h-1);
   ctx.stroke(outline);
   if(!done)return;
   const execute=()=>{
    const source=anim?File.getCanvas(first):File.getActiveLayerDocCanvas();
    const vertices=poly?points.map(q=>[...source.getContext('2d').getImageData(q.x,q.y,1,1).data]):[];
    const list=[];
    for(let i=0;i<(anim?length:1);i++){
     const c=surface(w,h),d=c.getContext('2d');
     d.translate(-x,-y);
     d.drawImage(anim?File.getCanvas(first+i):File.getActiveLayerDocCanvas(),0,0);
     if(poly){
      const data=pixels(c);
      for(let v=0;v<h;v++)for(let u=0;u<w;u++){
       const n=4*(v*w+u)+3;
       if(!ctx.isPointInPath(outline,x+u+.5,y+v+.5))data.data[n]=0;
      }
      d.putImageData(data,0,0);
     }
     const fixed=state().background;
     if(fixed&&(!fixed.layer||fixed.layer===File.getActiveLayer().id)&&fixed.width===File.getCurrentFile().width){
      const base=atob(fixed.bytes),im=pixels(c);
      for(let j=0;j<w*h;j++){
       const k=4*(x+j%w+(y+Math.floor(j/w))*fixed.width);
       if([0,1,2,3].every(n=>im.data[j*4+n]===base.charCodeAt(k+n)))im.data[j*4+3]=0;
      }
      d.putImageData(im,0,0);
     }
     list.push(c);
    }
    const beforeCut=File.classicIndices();
    const stencil=state().stencil;
    if(stencil?.on&&stencil.width===File.getCurrentFile().width&&stencil.height===File.getCurrentFile().height){
     for(const [n,c] of list.entries()){
      const frame=anim?first+n:File.getActiveFrameIndex();
      if(!stencil.selected&&stencil.frame!=null&&frame!==stencil.frame)continue;
      const bits=atob(stencil.selected?s.frameMask(stencil.selected,frame).bytes:stencil.bytes);
      const im=pixels(c);
      for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(!!bits.charCodeAt((j+y)*stencil.width+i+x)!==!!stencil.invert)im.data[4*(j*w+i)+3]=0;
      c.getContext('2d').putImageData(im,0,0);
     }
    }
    if(cut&&!anim){
     const r=raster(s,true);
     if(r){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(!poly||ctx.isPointInPath(outline,i+.5,j+.5))r.erase(i,j);r.commit()}
    }
    const props={};
    if(s.autoGrid)props.grid=[w,h,h];
    else props.grid=state().brush?.grid;
    const oldHandle=state().brush?.handle,old=frames[index];
    if(oldHandle&&old&&[0,old.width-1].includes(oldHandle.x)&&[0,old.height-1].includes(oldHandle.y))
     props.handle={x:p.x>=points[0].x?w-1:0,y:p.y>=points[0].y?h-1:0};
    if(!anim)props.indexRows=Array.from({length:h},(_,v)=>Array.from({length:w},(_,u)=>beforeCut?.[y+v]?.[x+u]??-1));
    if(s.autoTransp){
     const d=pixels(list[0]).data;
     const corners=poly?vertices:[0,w-1,w*(h-1),w*h-1].map(i=>[...d.slice(i*4,i*4+4)]);
     const c=corners[0];if(corners.every(a=>a.join()===c.join()))props.background=c[3]?c.slice(0,3):null;
    }
    set(list,props);
   };
   if(anim&&promptCount)return ()=>{
    first=File.getActiveFrameIndex();const available=File.getFrameCount()-first;
    if(available<2){alert('At least two frames are needed from the current frame.');return}
    form('Pick up AnimBrush',{count:['Count',available,2]},v=>{length=v.count;execute()}).count.max=available;
   };
   return execute;
  };
  update();
 }
 function change(v){
  const meta=state().brush;
  const prior={...meta};delete prior.prior;
  const handle=meta.baseHandle??meta.handle;
  if(handle&&v.px==null)v={...v,px:handle.x,py:handle.y};
  const baseRows=meta.baseRows||meta.indexRows;
  const list=original.map((c,i)=>transform(c,v,i?null:baseRows));
  set(list,{...meta,prior,baseRows,baseHandle:handle,indexRows:list[0].indexRows,handle:v.px!==undefined?list[0].pivot:null,transform:v},false);
 }
 function deform(kind){
  drag((p,q,ctx,e)=>{
   const dx=q.x-p.x,dy=q.y-p.y;
   const v=kind==='Stretch'?{width:abs(dx)+1,height:e.shiftKey?max(1,round((abs(dx)+1)*original[0].height/original[0].width)):abs(dy)+1}:kind==='Rotate'?{angle:round(Math.atan2(dy,dx)*180/PI)} :{[kind]:kind==='by'?dy:dx,bendAt:max(.01,min(.99,.5+(kind==='by'?dx/original[0].width:dy/original[0].height)))};
   const img=transform(original[0],v);
   if(kind==='Rotate'){
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(v.angle*PI/180);
    ctx.strokeStyle='white';ctx.strokeRect(0,-original[0].height,original[0].width,original[0].height);ctx.restore();
   }else if(kind==='skew')ctx.drawImage(img,p.x+min(0,dx),p.y);
   else ctx.drawImage(img,p.x-round(img.width/2),p.y-round(img.height/2));
   return ()=>change(v);
  });
 }
 function handle(handle){state().brush.baseHandle=handle;state().brush.handle=handle;use(phase);save()}
 function defaultCenter(){
  const doc=File.getCurrentFile();
  return {x:doc.width>>1,y:doc.height>>1};
 }
 function rememberPlane(pose){
  const m=state(),old=readPerspective(m.dppv);
  if(old&&![0,1].includes(old.kind))return;
  m.dppv=writePerspective(m.dppv,poseFields(pose,m.perspectiveCenter||defaultCenter(),m.format,old));
 }
 function setCenter(p){
  const m=state();m.perspectiveCenter=p;
  const [sx,sy]=perspectiveScale(m.format);
  if(m.dppv)m.dppv=writePerspective(m.dppv,{centerX:p.x*sx,centerY:p.y*sy});
  else rememberPlane(m.brush?.transform||{});
  save();
 }
 function planeData(){
  const m=state(),doc=File.getCurrentFile(),old=readPerspective(m.dppv);
  const initial=old||readPerspective(writePerspective(null,poseFields({step:90,distance:180,gridX:1,gridY:1,gridZ:1},m.perspectiveCenter||defaultCenter(),m.format)));
  const names={kind:'Rotation',fixed:'Fixed axis',step:'Step',distance:'Depth',centerX:'Center X',centerY:'Center Y',angle:'Angle Z',xAngle:'Angle X',yAngle:'Angle Y'};
  const fields={};
  for(const key of Object.keys(initial)){
   const label=names[key]||key.replace(/([A-Z])/g,' $1').replace(/^./,s=>s.toUpperCase());
   fields[key]=[label,initial[key],-32768];
  }
  const f=form('IFF Perspective',fields,v=>{
   if(doc!==File.getCurrentFile())return;
   const before=File.clone(),[sx,sy]=perspectiveScale(m.format);
   delete m.gridOrigin;m.dppv=writePerspective(m.dppv,v);
   m.perspectiveCenter={x:v.centerX/sx,y:v.centerY/sy};
   if(active()&&[0,1].includes(v.kind)){
    const pose={...m.brush.transform,matrix:null,...poseFrom(v,m.format)};
    change(pose);
   }
   History.add(E.imageHistory,before,File.clone());save();
  });
  const dlg=f.kind.closest('dialog'),box=document.createElement('div');box.className='moveFields ivDppv';
  dlg.querySelector('h2').after(box);
  for(const [key,input] of Object.entries(f)){
   input.max=32767;
   if(!names[key]||key==='distance'){input.step='any';input.max=32767.99998474121}
   box.append(input.parentNode);
  }
  const note=document.createElement('p');note.textContent='Rotation 0 Euler / 1 Brush · Fixed axis 0 X / 1 Y / 2 Z · Virtual coordinates';box.before(note);
  const calc=document.createElement('button');calc.textContent='Angles to matrix';dlg.append(calc);
  calc.onclick=()=>{
   const matrix=matrixFor({angle:+f.angle.value,xAngle:+f.xAngle.value,yAngle:+f.yAngle.value});
   for(const [key,n] of Object.entries(matrix))f[key].value=round(n*65536)/65536;
  };
 }
 function perspective(){
  const src=original[0],m=state(),record=readPerspective(m.dppv);
  const v={...poseFrom(record,m.format),...m.brush.transform};
  const f=form('Perspective',{gridX:['Grid X',v.gridX||state().brush.grid?.[0]||src.width],gridY:['Grid Y',v.gridY||state().brush.grid?.[1]||src.height],gridZ:['Grid Z',v.gridZ||state().brush.grid?.[2]||src.height],
   lock:['Fixed axis',({xAngle:'X',yAngle:'Y'})[v.lock]||'Z',['X','Y','Z']],axes:['Axes',v.local?'Brush':'Screen',['Screen','Brush']],display:['Display',s.position?'Pos':'Angle',['Angle','Pos']],xAngle:['X angle',v.xAngle||0,-89],yAngle:['Y angle',v.yAngle||0,-89],angle:['Z angle',v.angle||0,-360],z:['Depth',v.z||0,-max(src.width,src.height)],px:['Pivot X',v.px??round(src.width/2),0],py:['Pivot Y',v.py??round(src.height/2),0],step:['Angle Step',v.step||90],distance:['Observer',v.distance||3*max(src.width,src.height)],tile:['Tile','Off',['Off','On']]},values=>{
   if(values.tile==='On'){
    const {width,height}=File.getCurrentFile();
    values.tileWidth=width;values.tileHeight=height;
   }
   values.lock={X:'xAngle',Y:'yAngle',Z:'angle'}[values.lock];
   values.local=values.axes==='Brush';
   if(['angle','xAngle','yAngle'].some(k=>values[k]!== (v[k]||0)))delete v.matrix;
   rememberPlane({...v,...values});
   s.position=values.display==='Pos';
   state().brush.grid=[values.gridX,values.gridY,values.gridZ];change({...v,...values,local:values.axes==='Brush'});

  });
  for(const input of [f.gridX,f.gridY,f.gridZ,f.distance]){input.step='any';input.min=1/65536}
  const grid=document.createElement('div');grid.className='moveFields';
  const dialog=f.angle.closest('dialog');dialog.querySelector('h2').after(grid);
  for(const input of Object.values(f))grid.append(input.parentNode);
  const reset=document.createElement('button');reset.textContent='From Brush';dialog.append(reset);
  reset.onclick=()=>{f.gridX.value=src.width;f.gridY.value=f.gridZ.value=src.height;draw()};
  f.xAngle.min=f.yAngle.min=-360;f.xAngle.max=f.yAngle.max=360;
  const axes=document.createElement('div');axes.className='axisKeys';dialog.append(axes);
  for(const [axis,input] of [['X',f.xAngle],['Y',f.yAngle],['Z',f.angle]]){
   const row=document.createElement('div');axes.append(row);row.textContent=axis+' ';
   for(const [label,delta] of [['- Step',-1],['Reset',0],['+ Step',1]]){
    const control=document.createElement('button');control.textContent=label;
    control.setAttribute('aria-label',axis+' '+label);row.append(control);
    control.onclick=()=>{input.value=delta?(Number(input.value)+delta*Number(f.step.value))%360:0;draw()};
   }
  }
  const preview=surface(220,96);f.angle.closest('dialog').append(preview);
  const draw=()=>{
   const params=Object.fromEntries(Object.entries(f).map(([k,n])=>[k,+n.value]));
   if(v.matrix&&['angle','xAngle','yAngle'].every(k=>params[k]===v[k]))params.matrix=v.matrix;
   if(f.tile.value==='On')Object.assign(params,{tileWidth:220,tileHeight:96});
   const img=transform(src,params);
   const d=preview.getContext('2d');d.fillStyle='#242424';d.fillRect(0,0,220,96);
   d.strokeStyle='#555';for(let x=0;x<220;x+=12)d.strokeRect(x,0,12,96);
   for(let y=0;y<96;y+=12)d.strokeRect(0,y,220,12);
   const k=min(210/img.width,88/img.height);
   d.imageSmoothingEnabled=false;d.drawImage(img,110-img.width*k/2,48-img.height*k/2,img.width*k,img.height*k);
  };
  Object.values(f).forEach(n=>n.oninput=draw);draw();
 }
 const needs=fn=>[fn,null,()=>!active()];
 B.studioTransform=op=>{
  if(!active()||!B.get().studio||!document.body.classList.contains('classic'))return false;
  const v={...state().brush.transform};
  if(typeof op==='number')v.angle=((v.angle||0)+op)%360;
  else if(typeof op==='string')v[op]=!v[op];
  else Object.assign(v,op);
  s.resizing=typeof op==='object'&&!!op.width;
  const flip=op==='flipX'||op==='flipY';
  try{change(v);if(flip)delete state().brush.prior}finally{s.resizing=false}
  return true;
 };
  function editPixels(kind){
  const meta=state().brush,pal=P.get(),ink=pal[P.getDrawColorIndex()]||Color.fromString(P.getDrawColor());
  const remap=rgb=>pal.reduce((best,p)=>{
   const dist=c=>[0,1,2].reduce((a,k)=>a+(c[k]-rgb[k])**2,0);
   return dist(p)<dist(best)?p:best;
  });
  const list=frames.map(src=>{
   const pad=kind==='Outline'?1:0,w=src.width+2*pad,h=src.height+2*pad;
   const c=surface(w,h),ctx=c.getContext('2d');ctx.drawImage(src,pad,pad);
   const im=pixels(c),d=im.data,mask=new Uint8Array(w*h);
   for(let i=0;i<mask.length;i++)mask[i]=d[i*4+3]&&!meta.background?.every((v,k)=>v===d[i*4+k])?1:0;
   for(let i=0;i<mask.length;i++){
    const j=i*4,neighbors=[i%w&&mask[i-1],(i+1)%w&&mask[i+1],mask[i-w],mask[i+w]];
    if(!mask[i]||kind==='Trim'&&!neighbors.every(Boolean))d[j+3]=0;
    if(kind==='Outline'&&!mask[i]&&neighbors.some(Boolean)){d.set(ink.slice(0,3),j);d[j+3]=255}
    if(kind==='Remap'&&mask[i])d.set(remap(d.subarray(j,j+3)).slice(0,3),j);
   }
   ctx.putImageData(im,0,0);return c;
  });
  const handle=meta.handle&&kind==='Outline'?{x:meta.handle.x+1,y:meta.handle.y+1}:meta.handle;
  const indexRows=meta.indexRows&&Array.from({length:list[0].height},(_,y)=>Array.from({length:list[0].width},(_,x)=>{
   const d=kind==='Outline'?1:0;return meta.indexRows[y-d]?.[x-d]??-1;
  }));
  original=list;set(list,{...meta,handle,baseHandle:handle,baseRows:indexRows,transform:{},indexRows,background:null},false);
 }
 function resize(x,y){
  const src=frames[index],size=n=>min(4096,max(1,round(n)));
  const meta=state().brush,handle=meta.handle&&{x:round(meta.handle.x*x),y:round(meta.handle.y*y)};
  original=frames.map((c,i)=>transform(c,{width:size(src.width*x),height:size(src.height*y)},i?null:meta.indexRows));
  const indexRows=original[0].indexRows;
  set(original,{...meta,handle,baseHandle:handle,indexRows,baseRows:indexRows,transform:{}},false);
 }
 const sizes=[['Halve',.5,.5],['Double',2,2],['Double Horiz',2,1],['Double Vert',1,2]];
 const corners=['Top left','Top right','Bottom left','Bottom right'];
 // Draw projected tile boundaries on a disposable overlay, never in the document.
 s.showPlane=(c,p)=>{
  const overlay=c.parentElement.querySelector('.ivPlane');
  if(!s.perspective||!active()){overlay?.remove();return}
  const grid=overlay||surface(c.width,c.height);
  if(!overlay){grid.className='ivPreview ivPlane';c.parentElement.append(grid)}
  const ctx=grid.getContext('2d'),src=original[0],v=state().brush.transform||{};
  ctx.clearRect(0,0,c.width,c.height);ctx.strokeStyle='#88ddff99';ctx.lineWidth=.6;
  const {a,b,c:cx,d,zx,zy}=rotation(v),center=state().perspectiveCenter||defaultCenter();
  const w=v.gridX||state().brush.grid?.[0]||src.width,h=v.gridY||state().brush.grid?.[1]||src.height,depth=v.distance||max(src.width,src.height)*3;
  const point=(x,y)=>{
   const [ox,oy,oz]=s.xyz||[0,0,v.z||0];
   x*=w;y*=h;
   return [ox+a*x+cx*y,oy+b*x+d*y,depth+oz+x*zx+y*zy];
  };
  const im=s.projectStamp(0,p.z,p)||frames[index];
  if(im?.outline&&im.pivot){
   ctx.beginPath();
   for(const [x,y] of im.outline)ctx.lineTo(p.x+x-im.pivot.x,p.y+y-im.pivot.y);
   ctx.closePath();ctx.stroke();
  }
  ctx.fillStyle='#fff';ctx.fillRect(center.x-4,center.y,9,1);ctx.fillRect(center.x,center.y-4,1,9);
  ctx.beginPath();
  for(let i=-1;i<=1;i++)for(let j=-1;j<1;j++)for(const horizontal of [true,false]){
   const a=horizontal?point(j,i):point(i,j),b=horizontal?point(j+1,i):point(i,j+1);
   const segment=nearClip([a,b]);
   if(segment.length>=2){
    const draw=([x,y,z])=>[center.x+x*depth/z,center.y+y*depth/z];
    ctx.moveTo(...draw(segment[0]));ctx.lineTo(...draw(segment[1]));
   }
  }
  ctx.stroke();
 };
 async function swapSpare(){
  const doc=File.getCurrentFile(),spare=state().spareBrush;
  if(!spare)return;
  const current=state().brush;
  await load(spare);
  if(doc!==File.getCurrentFile())return;
  state().spareBrush=current;
  tool(1);save();
 }
 function copySpare(){
  const m=structuredClone(state().brush);
  if(frames.length>1){
   m.source=m.original=m.frames=[m.frames[index]];m.transform={};m.phase=0;
   delete m.period;delete m.durations;delete m.prior;
  }
  state().spareBrush=m;save();
 }
 // Invert the two projected basis vectors at the handle before snapping.
 let cursor;
 s.projectPoint=(p,ctrl)=>{
  const m=state(),v=m.brush?.transform||{},src=original[0];
  if(!src)return p;
  const base=m.perspectiveCenter||defaultCenter(),depth=v.distance||3*max(src.width,src.height);
  const {a,b,c,d,zx,zy}=rotation(v);
  const lock=ctrl?'yAngle':v.lock||'angle';
  if(cursor?.brush!==m.brush)cursor={brush:m.brush,offsetX:0,offsetY:0,z:v.z||0};
  if(ctrl&&!cursor.lock){
   cursor.lock=cursor.last||{x:base.x,y:base.y,xyz:[0,0,cursor.z]};
  }else if(!ctrl&&cursor.lock){
   const last=cursor.last;
   cursor.z=last.xyz[2];
   cursor.offsetX=s.planePoint.x-last.x;
   cursor.offsetY=s.planePoint.y-last.y;
   cursor.lock=null;
  }
  let x=p.x-base.x+cursor.offsetX,y=p.y-base.y+cursor.offsetY,z=cursor.z;
  const [sx,sy]=perspectiveScale(m.format);
  const grid=m.brush.grid||[src.width,src.height,src.height];
  const w=v.gridX||grid[0],h=v.gridY||grid[1],dz=v.gridZ||grid[2];
  const snap=(n,g)=>round(n/g)*g;
  if(lock!=='angle'){
   const vertical=lock==='yAngle';
   if(ctrl){
    const {x:px,y:py,xyz}=cursor.lock;
    x=xyz[0]+p.x-px;y=xyz[1];z=xyz[2]+p.y-py;
   }else{
    z+=vertical?y:x;
    if(vertical)y=v.dy||0;else x=v.dx||0;
   }
   if(s.grid){
    z=snap(z,dz);
    if(vertical)x=snap(x,w);else y=snap(y,h);
   }
  }else if(s.grid){
   if(!m.gridOrigin){
    const old=readPerspective(m.dppv);
    m.gridOrigin=[old?.refX/sx||0,old?.refY/sy||0,old?.refZ/sy||0];
   }
   const origin=m.gridOrigin;
   const [ox,oy,oz]=origin;
   const X=x/depth,Y=y/depth,A=a-X*zx,C=c-X*zy,B=b-Y*zx,D=d-Y*zy;
   const det=A*D-B*C,rx=X*(depth+z+oz)-ox,ry=Y*(depth+z+oz)-oy;
   if(abs(det)>1e-8){
    const u=snap((rx*D-ry*C)/det,w),j=snap((ry*A-rx*B)/det,h);
    x=ox+a*u+c*j;y=oy+b*u+d*j;z+=oz+zx*u+zy*j;
   }
  }else{
   x*=1+z/depth;y*=1+z/depth;
  }
  s.xyz=[x,y,z].map(round);
  cursor.last={x:p.x,y:p.y,xyz:s.xyz};
  const scale=depth/max(1,depth+z);
  s.planePoint={x:round(base.x+x*scale),y:round(base.y+y*scale),z};
  return s.planePoint;
 };
 s.anchorPlane=()=>{
  if(!s.pointer||!active())return;
  const m=state(),v=m.brush.transform||{},base=m.perspectiveCenter||defaultCenter();
  const depth=v.distance||3*max(original[0].width,original[0].height);
  const k=1+(v.z||0)/depth,[sx,sy]=perspectiveScale(m.format);
  const x=(s.pointer.x-base.x)*k,y=(s.pointer.y-base.y)*k;
  if(![x*sx,y*sy].every(n=>abs(n)<32768))return;
  m.gridOrigin=[x,y,0];
  rememberPlane(v);
  m.dppv=writePerspective(m.dppv,{refX:x*sx,refY:y*sy,refZ:0,resetX:x*sx,resetY:y*sy,resetZ:0});
  save();
 };
 s.projectStamp=(n,z,p)=>{
  const m=state().brush,v=m.transform||{},i=cel(phase+n);
  if(!original[i]||z==null)return;
  const base=state().perspectiveCenter||defaultCenter(),{zx,zy}=rotation(v);
  const tilted=abs(zx)+abs(zy)>1e-8;
  const screenX=tilted?p.x-base.x:0,screenY=tilted?p.y-base.y:0;
  if(!tilted&&z===(v.z||0))return;
  const prev=s.cachedProjection;
  if(prev?.meta===m&&prev.z===z&&prev.i===i&&prev.x===screenX&&prev.y===screenY)return prev.image;
  const image=transform(original[i],{...v,z,screenX,screenY},i?null:m.baseRows);
  s.cachedProjection={meta:m,z,i,image,x:screenX,y:screenY};
  return image;
 };
 s.recordPlane=()=>{
  const m=state();if(!s.xyz||!m.brush)return;
  if(!m.dppv)rememberPlane(m.brush.transform||{});
  const [x,y,z]=s.xyz,[sx,sy]=perspectiveScale(m.format);
  if([x*sx,y*sy,z*sy].every(k=>abs(k)<32768))
   m.dppv=writePerspective(m.dppv,{brushX:x*sx,brushY:y*sy,brushZ:z*sy});
 };
 function fillScreen(){
  const draw=raster({...s,fill:'Perspective',sym:false,outline:false},false);
  if(!draw)return;
  const {width,height}=File.getCurrentFile();
  draw.shape(6,[{x:0,y:0},{x:width-1,y:height-1}],true);
  draw.commit();
 }
 function brushPalette(){
  const m=state().brush,n=P.get().length,limit=P.isEHB()?32:n;
  if(m.palette.length<=limit)return mixer.applyPalette(m.palette,m.ranges||[]);
  const colors=new Map();
  for(const frame of frames){
   const data=pixels(frame).data;
   for(let i=0;i<data.length;i+=4)if(data[i+3]){
    const key=(data[i]<<16)|(data[i+1]<<8)|data[i+2];
    colors.set(key,(colors.get(key)||0)+1);
   }
  }
  const score=rgb=>colors.get((rgb[0]<<16)|(rgb[1]<<8)|rgb[2])||0;
  const sorted=m.palette.slice().sort((a,b)=>score(b)-score(a));
  const pal=sorted.slice(0,limit);
  if(P.isEHB())pal.push(...pal.map(c=>c.map(x=>x>>1)));
  mixer.applyPalette(pal,[]);
 }
 function resetPerspective(){
  const src=original[0];cursor=null;s.position=false;s.xyz=null;
  state().brush.grid=[src.width,src.height,src.height];change({});
 }
 function hotkey(e){
  const k=e.altKey&&/^Key[A-Z]$/.test(e.code)?e.code.slice(-1).toLowerCase():e.key.toLowerCase();
  if(e.altKey){
   if((k==='x'||k==='y')&&active()){const c=frames[index],h=state().brush.handle||{x:0,y:0};handle({x:h.x===c.width-1?0:c.width-1,y:k==='x'?c.height-1:0})}
   else if(k==='b'&&state().spareBrush)swapSpare();
   else if(k==='n'&&active()){copySpare()}
   else if(k==='s'&&active())handle(null);
   else if(k==='z'&&active())items.find(v=>v[0]==='Handle')[1].find(a=>a[0]==='Place')[1]();
   else return false;
   return true;
  }
  if(!active())return false;
  if(k==='enter'){
   cursor=null;s.perspective=!s.perspective;
   const m=state(),plane=readPerspective(m.dppv);
   if(s.perspective&&plane&&[0,1].includes(plane.kind)&&!m.brush.transform?.distance)
    change({...m.brush.transform,...poseFrom(plane,m.format),...(s.autoGrid?{gridX:original[0].width,gridY:original[0].height,gridZ:original[0].height}:{})});
   use();tool(1,false,false,null,true);update();
   if(!s.perspective)document.querySelectorAll('.ivPlane').forEach(c=>c.remove());
   return true;
  }
  if(s.perspective){
   if(e.code==='NumpadDecimal'){view.place(p=>{setCenter(p)});return true}
   const v={...state().brush.transform},num=Number(e.code.replace('Numpad','')),axis=['angle','yAngle','xAngle'][Math.floor((num-1)/3)];
   if(num===0){
    if(e.shiftKey){delete state().gridOrigin;delete state().perspectiveCenter;delete state().dppv;resetPerspective();return true}
    delete v.matrix;
    const m=state(),record=readPerspective(m.dppv),[sx,sy]=perspectiveScale(m.format);
    if(record&&s.grid)m.gridOrigin=[record.resetX/sx,record.resetY/sy,record.resetZ/sy];
    Object.assign(v,{angle:0,xAngle:0,yAngle:0,lock:'angle'});
   }
   else if(axis){
    if(e.shiftKey&&num%3===0)v.lock=axis;
    else {
     const delta=(num%3===1?-1:1)*(e.shiftKey?v.step||90:1);
     if(v.local&&num%3){
      v.matrix=composeRotation(v,{[axis]:delta});
      Object.assign(v,screenAngles(v.matrix));
     }else{
      delete v.matrix;
      v[axis]=num%3===0?0:((v[axis]||0)+delta)%360;
     }
    }
   }else if(k==='<'||k==='>')v.distance=max(1,(v.distance||3*max(original[0].width,original[0].height))+(k==='>'?5:-5));
   else if(e.code==='NumpadSubtract'){fillScreen();return true}
   else if(['Semicolon','Quote'].includes(e.code)){
    const field=v.lock==='xAngle'?'dx':v.lock==='yAngle'?'dy':'z';
    v[field]=(v[field]||0)+(e.code==='Quote'?1:-1)*(e.shiftKey?(v.gridZ||10):1);
   }
   else return false;
   v.distance??=3*max(original[0].width,original[0].height);
   rememberPlane(v);change(v);
   if(s.pointer){Bus.trigger(E.drawCanvasOverlay,s.pointer);document.querySelectorAll('.maincanvas').forEach(c=>s.showPlane(c,s.pointer))}
   return true;
  }
  if(k==='h')resize(...sizes[+e.shiftKey].slice(1));
  else if(k==='x'||k==='y'){
   if(e.shiftKey)resize(...sizes[k==='x'?2:3].slice(1));
   else{use(phase);B.studioTransform(k==='x'?'flipX':'flipY')}
  }else if(k==='o')editPixels(e.shiftKey?'Trim':'Outline');
  else return false;
  return true;
 }
 const items=[
  ['Pick up',()=>capture(false,false)],['Polygon pickup',()=>capture(false,true)],['AutoTransp',()=>s.autoTransp=!s.autoTransp,()=>s.autoTransp],
  ['Transparency',...needs(()=>form('Transparency',{index:['Color (-1 opaque)',P.getBackColorIndex(),-1]},v=>{state().brush.background=P.get()[v.index]||null;use(phase);save()}).index.max=P.get().length-1)],
  ['Edge',['Outline','Trim','Remap'].map(k=>[k,...needs(()=>editPixels(k))])],
  ['Transform',[
   ...sizes.map(([label,x,y])=>[label,...needs(()=>resize(x,y))]),
   ...[['Stretch','Stretch'],['Any Angle','Rotate'],['Shear','skew'],['Bend horizontal','bx'],['Bend vertical','by']].map(([label,k])=>[label,...needs(()=>deform(k))]),
   ['Rotate angle',...needs(()=>form('Rotate',{angle:['Degrees',0,-360]},change))],['Perspective',...needs(perspective)],
   ['Original',...needs(()=>{const m=state().brush,frames=m.source||m.original;return load({...m,frames,original:frames,transform:{},background:m.sourceBackground,baseRows:m.sourceRows,baseHandle:m.sourceHandle,handle:m.sourceHandle,indexRows:m.sourceRows}).then(save)})]]],
  ['Handle',[['Corner',...needs(()=>handle({x:frames[index].width-1,y:frames[index].height-1}))],['Center',...needs(()=>handle(null))],...corners.map((label,i)=>[label,...needs(()=>handle({x:i%2?frames[index].width-1:0,y:i>=2?frames[index].height-1:0}))]),['Place',...needs(()=>drag((p,q,d)=>{d.drawImage(frames[index],p.x,p.y);d.strokeRect(q.x,q.y,1,1);return ()=>handle({x:q.x-p.x,y:q.y-p.y})}))]]],
  ['Spare Brush',[['Copy',...needs(copySpare)],['Swap',swapSpare,null,()=>!state().spareBrush]]],
  ['Use Brush Palette',...needs(brushPalette)],
  ['Restore',...needs(async()=>{const m=state().brush;if(m.prior)await load(m.prior);else use(m.phase||0);tool(1);save()})],['Free',...needs(()=>{delete state().brush;frames=[];original=[];B.set('preset',0);save()})]
 ];
 function duration(){
  const m=state().brush;
  return m.period||frames.reduce((n,_,k)=>n+(m.durations?.[k]||1)*(m.direction==='Ping pong'&&k&&k<frames.length-1?2:1),0);
 }
 const projection=[['On/Off',...needs(()=>hotkey({key:'Enter'}))],['Settings',...needs(perspective)],['IFF Data',planeData],
  ['Center',()=>view.place(p=>{setCenter(p)})],
  ['Reset',...needs(()=>{delete state().gridOrigin;delete state().perspectiveCenter;delete state().dppv;resetPerspective()})],
  ['Fill Screen',...needs(fillScreen)]];
 return {projection,setDuration,current:()=>frames[index],perspective,recall,freeAnim,duration,set,timing,recolor,seek,stepCel:n=>seek(index+n),frames:()=>frames,hotkey,transform:(v)=>transform(original[0],v),stretch:()=>active()&&deform("Stretch"),sync,capture,drag,items,active,use,advance:(n=1)=>{if(B.get().studio&&frames.length>1)use(phase+n)},frame:i=>frames[cel(i)]};
}

