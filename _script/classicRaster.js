import {distances,soften} from './classicGeometry.js';
import {registers,sample} from './ranges.js';
import {resolveHAM} from './classicHAM.js';
import File from './image.js';
import ColorRange from './ui/components/colorRange.js';
import Color from './util/color.js';
import P from './ui/palette.js';
import Brush from './ui/brush.js';
import Selection from './ui/selection.js';
import History from './services/historyservice.js';
import Bus from './util/eventbus.js';
import {EVENT} from './enum.js';
import {matApply,matInvert} from './util/layerUtils.js';

export const modes=['Matte','Color','Replc','Smear','Shade','Blend','Cycle','Smooth','Mix','HBrite'];
const {round,floor,min,max,cos,sin,PI}=Math;
const clamp=(v,a,b)=>max(a,min(b,v));
const same=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2];
const mod=(x,n)=>(x%n+n)%n;
export function line(a,b){
 const n=max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
 return Array.from({length:n+1},(_,i)=>({x:a.x+round((b.x-a.x)*i/(n||1)),y:a.y+round((b.y-a.y)*i/(n||1))}));
}
function outline(vertices){
 const path=vertices.slice(0,1);
 for(let i=1;i<vertices.length;i++)path.push(...line(vertices[i-1],vertices[i]).slice(1));
 return path;
}
function geometry(tool,points,filled,ratio=1){
 const a=points[0],b=points.at(-1);
 if(tool===2)return line(a,b);
 if(tool===3){
  const c=points[1],n=max(1,Math.ceil(Math.hypot(a.x-c.x,a.y-c.y)+Math.hypot(b.x-c.x,b.y-c.y)));
  return outline(Array.from({length:n+1},(_,i)=>{
   const t=i/n,axis=k=>round((1-t)**2*a[k]+2*t*(1-t)*c[k]+t*t*b[k]);
   return {x:axis('x'),y:axis('y')};
  }));
 }
 if(tool===6)return outline([a,{x:b.x,y:a.y},b,{x:a.x,y:b.y},a]);
 if(tool===7||tool===8){
  const rx=tool===7?round(Math.hypot(b.x-a.x,b.y-a.y)):Math.abs(b.x-a.x);
  const ry=tool===7?round(rx*ratio):Math.abs(b.y-a.y),n=max(8,Math.ceil(2*PI*max(rx,ry)));
  const angle=tool===8?(b.rotation||0):0;
  return outline(Array.from({length:n+1},(_,i)=>{
   const x=rx*cos(i*2*PI/n),y=ry*sin(i*2*PI/n);
   return {x:a.x+round(x*cos(angle)-y*sin(angle)),y:a.y+round(x*sin(angle)+y*cos(angle))};
  }));
 }
 return outline(filled?[...points,a]:points);
}
function scan(path,visit){
 const rows=new Map();
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i];
  if(a.y===b.y)continue;
  const {x,y}=a.y<b.y?a:b;
  if(!rows.has(y))rows.set(y,[]);
  rows.get(y).push(x);
 }
 for(const [y,xs] of rows){
  xs.sort((a,b)=>a-b);
  for(let i=1;i<xs.length;i+=2)for(let x=xs[i-1];x<=xs[i];x++)visit(x,y);
 }
 for(const {x,y} of path)visit(x,y);
}
export function raster(s,right,maskOverride){
 const ctx=File.getActiveContext();
 if(!ctx||File.isActiveLayerLocked())return;
 const {width:w,height:h}=ctx.canvas,doc=File.getCurrentFile(),matrix=matInvert(File.getLayerMatrix());
 const previous=File.classicIndices()||[],entries=new Map();
 const initial=ctx.getImageData(0,0,w,h),image=ctx.createImageData(w,h),data=image.data;
 data.set(initial.data);
 const sel=Selection.get(),mask=sel&&(sel.canvas||sel.points?.length)?Selection.getCanvas().getContext('2d').getImageData(0,0,doc.width,doc.height).data:null;
 const pal=P.get(),fg=max(0,P.getDrawColorIndex()),bg=max(0,P.getBackColorIndex());
 const color=Color.fromString(right?P.getBackgroundColor():P.getDrawColor());
 const studio=doc.classic||{},fixed=studio.background,stencil=maskOverride??studio.stencil;
 const sameSize=v=>v?.width===doc.width&&v.height===doc.height;
 const protectedBits=stencil?.on&&s.pageStencil(File.getActiveFrameIndex(),stencil)?atob(stencil.bytes):null;
 const background=sameSize(fixed)&&(!fixed.layer||fixed.layer===File.getActiveLayer().id)?atob(fixed.bytes):null;
 const frozen=background&&fixed.lock?atob(fixed.lock):null;
 const restore=right&&background;
 const ranges=P.getColorRanges();
 const range=s.rangePreview||(s.mode===6?ranges?.find(r=>registers(r).includes(fg)):ranges?.[s.range]??ranges?.find(r=>registers(r).includes(fg)&&r.high>r.low)??ranges?.[ColorRange.getActiveRange()]);
 const low=clamp(range?.low??0,0,pal.length-1),high=clamp(range?.high??pal.length-1,low,pal.length-1);
 const brush=Brush.get(),canvas=Brush.mask(),bw=canvas.width,bh=canvas.height;
 const pixels=canvas.getContext('2d').getImageData(0,0,bw,bh).data;
 const custom=brush.type==='brush',mode=right&&![4,9].includes(s.mode)?1:s.mode;
 const brushAspect=custom?1:s.ratio?.()||1;
 const bands=new Map((ranges||[]).map(r=>[r,registers(r).filter(i=>pal[i])]));
 const bandFor=n=>ranges?.find(r=>bands.get(r).includes(n));
 const cycling=bands.get(range)?.includes(fg);
 const advance=(r,n,step,wrap=true)=>{
  const seq=bands.get(r),pos=seq.indexOf(n)+step*(r.reverse?-1:1);
  return seq[wrap?mod(pos,seq.length):clamp(pos,0,seq.length-1)];
 };
 const blend=(a,b)=>pal[nearest([0,1,2].map(k=>Math.sqrt((a[k]**2+b[k]**2)/2)))];
 const nearest=c=>{
  let best=Infinity,index=0;
  pal.forEach((p,i)=>{const d=(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2;if(d<best){best=d;index=i}});
  return index;
 };
 function offset(x,y){
  if(x<0||y<0||x>=doc.width||y>=doc.height)return -1;
  if(frozen?.charCodeAt(y*doc.width+x))return -1;
  if(protectedBits&&!!protectedBits.charCodeAt(y*doc.width+x)!==!!stencil.invert)return -1;
  if(sel&&(x<sel.left||x>=sel.left+sel.width||y<sel.top||y>=sel.top+sel.height||mask&&!mask[4*(y*doc.width+x)+3]))return -1;
  const p=matApply(matrix,{x,y}),u=round(p.x),v=round(p.y);
  return u<0||v<0||u>=w||v>=h?-1:4*(u+v*w);
 }
 function put(i,c,force=false,hint){
  if(i<0)return;
  if(restore){
   const p=File.layerToDoc({x:i/4%w,y:floor(i/4/w)}),j=4*(round(p.x)+doc.width*round(p.y));
   entries.set(i,fixed.rows?.[round(p.y)]?.[round(p.x)]??-1);
   for(let k=0;k<4;k++)data[i+k]=restore.charCodeAt(j+k);
   return;
  }
  if(!c)return;
  const old=initial.data.subarray(i,i+3);
  let alpha=force||(!custom&&(bw===3||bw===5||spraying&&bw===1))?1:1-(s.translucency||0)/100;
  if(!alpha)return;
  if(!force&&s.process&&s.process!=='Off'){
   const [h,sat,v]=Color.toHSV([...old]),[h2,s2,v2]=Color.toHSV([...c]);
   if(s.process==='Hue'){
    c=Color.fromHSV(mod(h+(mod(h2-h+0.5,1)-0.5)*alpha,1),sat,v);alpha=1;
   }else c=Color.fromHSV(s.process==='Value'?h:h2,s.process==='Tint'?s2:sat,s.process==='Value'?v2:v);
  }

  const opacity=alpha+(1-alpha)*initial.data[i+3]/255;
  for(let k=0;k<3;k++)data[i+k]=old[k]+(c[k]-old[k])*alpha/opacity;
  data[i+3]=255*opacity;
  let n=hint??(c===color?(right?bg:fg):pal.indexOf(c));
  const rgb=data.subarray(i,i+3);
  if(studio.format?.colors==='HAM6'){for(let k=0;k<3;k++)data[i+k]=round(data[i+k]/17)*17}
  if(studio.format?.colors!=='HAM6'&&(P.isLocked()||studio.format?.indexed)&&!same(pal[n],rgb)){
   n=nearest(rgb);data.set(pal[n].slice(0,3),i);
  }
  entries.set(i,same(pal[n],rgb)?n:-1);
 }
 function erase(x,y){put(offset(x,y),pal[bg],true)}
 const ramp=range?.stops?.length?range.stops.filter(p=>p.rgb||pal[p.index]):null;
 const gradientCache=new Map();
 function gradient(f,a,z){
  if(!ramp?.length)return pal[clamp(round(a+(z-a)*f),0,pal.length-1)];
  const key=round(f*4095);
  if(!gradientCache.has(key))gradientCache.set(key,sample(ramp,pal,key*100/4095));
  return gradientCache.get(key);
 }
 function copies({x,y},fn){
  if(!s.sym)return fn(x,y,0);
  if(s.kind==='Tile'){
   let k=0;
   for(let j=mod(y,s.th);j<doc.height;j+=s.th)for(let i=mod(x,s.tw);i<doc.width;i+=s.tw)fn(i,j,k++);
   return;
  }
  const aspect=s.ratio?.()||1,dx=(x-s.cx)*aspect,dy=y-s.cy,seen=new Set();
  for(let i=0;i<s.order;i++){
   const a=2*PI*i/s.order;
   for(let j=0;j<=(s.kind==='Mirror'?1:0);j++){
    const u=s.cx+round(((j?-dx:dx)*cos(a)-dy*sin(a))/aspect),v=s.cy+round((j?-dx:dx)*sin(a)+dy*cos(a));
    const key=u+','+v;if(!seen.has(key))fn(u,v,2*i+j);seen.add(key);
   }
  }
 }
 const stamps=[],celCache=new WeakMap();
 let ticks=0,cycle=fg,step=0,carry=[];
 function stamp(p,number=stamps.length){
  stamps.push(p);
  const brush=Brush.get();
  const projected=custom&&s.perspective&&s.projectStamp(number,p.z??s.planePoint?.z,p);
  const src=projected||(custom&&brush.studio?.frames.length>1?s.celAt(number):Brush.mask());
  const handle=projected?.pivot||brush.handle,rows=projected?projected.indexRows:brush.studio?.indexRows;
  const bw=src.width,bh=src.height;
  // Presets are regenerated on the same canvas when + or - changes the brush.
  let cached=celCache.get(src);
  if(cached?.width!==bw||cached.height!==bh){
   cached=src.getContext('2d').getImageData(0,0,bw,bh);
   celCache.set(src,cached);
  }
  const pixels=cached.data;
  copies(p,(x,y,k)=>{
   const next=[],smear=[];
   const cy=handle?.y??floor(bh/2),top=round(-cy*brushAspect),bottom=round((bh-1-cy)*brushAspect);
   for(let dy=top;dy<=bottom;dy++)for(let u=0;u<bw;u++){
    const v=clamp(round(dy/brushAspect+cy),0,bh-1);
    const j=4*(u+v*bw),slot=u+(dy-top)*bw,sample=pixels.subarray(j,j+3);
    if(!(custom&&mode===2)&&(!pixels[j+3]||custom&&same(sample,brush.background)))continue;
    const i=offset(x+u-(handle?.x??floor(bw/2)),y+dy);if(i<0)continue;
    const old=data.slice(i,i+3);
    let c=color;
    if(!right&&custom&&(mode===0||mode===2))c=pixels[j+3]?sample:brush.background||pal[bg];
    if(mode===3){
     const prev=carry[k]?.[slot];
     // Sample the incoming edge before overlapping pixels in this stamp can overwrite it.
     next[slot]=data[i+3]?old:null;if(prev)smear.push([i,prev]);continue;
    }
    if(mode===4){
     const pos=File.layerToDoc({x:i/4%w,y:floor(i/4/w)});
     const hint=entries.get(i)??previous[round(pos.y)]?.[round(pos.x)];
     const n=same(pal[hint],old)?hint:nearest(old),band=range;
     if(!data[i+3]||!band||!bands.get(band)?.includes(n))continue;
     c=pal[advance(band,n,right?-1:1,false)];
    }
    if(mode===8){
     const mixed=data[i+3]?[0,1,2].map(k=>(old[k]+(custom?sample:color)[k])/2):(custom?sample:color);
     c=studio.format?.colors==='HAM6'?mixed:pal[nearest(mixed)];
    }
    if(mode===9&&P.isEHB()){
     const hint=previous[y+dy]?.[x+u-(handle?.x??floor(bw/2))];
     c=pal[(same(pal[hint],old)?hint:nearest(old))%32+(right?0:32)];
    }
    if(mode===5){
     const prev=carry[k]?.[slot];next[slot]=old;
     c=prev?pal[nearest([0,1,2].map(n=>(old[n]+prev[n])/2))]:null;
    }
    if(mode===6){
     const n=custom&&s.multi?nearest(sample):fg;
     const band=s.multi&&bandFor(n);
     c=band?pal[advance(band,n,ticks)]:custom&&s.multi?sample:pal[cycle];
    }
    if(mode===7){
     const sums=[0,0,0];let weight=0;
     for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const j=i+4*(dy*w+dx),u=i/4%w+dx;
      if(u<0||u>=w||!initial.data[j+3])continue;
      const scale=(dy?1:2)*(dx?1:2);
      for(let k=0;k<3;k++)sums[k]+=initial.data[j+k]*scale;
      weight+=scale;
     }
     const avg=sums.map(n=>n/(weight||1));
     c=!weight?null:studio.format?.colors==='HAM6'?avg:pal[nearest(avg)];
    }
    put(i,c,false,custom&&mode===0&&rows?.[v]?.[u]>=0?rows[v][u]:undefined);
   }
   for(const [i,c] of smear)put(i,c);
   if(mode===3||mode===5)carry[k]=next;
  });
  if(mode===6){ticks++;if(cycling)cycle=advance(range,cycle,right?-1:1)}
 }
 let spraying=false;
 function spray(p){
  spraying=true;
  const t=Math.random()*PI*2,r=Math.sqrt(Math.random())*s.radius;
  stamp({x:p.x+round(r*cos(t)),y:p.y+round(r*sin(t))});spraying=false;
 }
 function stroke(path,air=false){
  if(!path.length)return;
  if(!air&&s.spacing==='N Total'){
   for(let i=0;i<s.count;i++)stamp(path[round(i*(path.length-1)/max(1,s.count-1))]);
  }else for(const p of path){
   if(air||s.spacing==='Airbrush'){for(let j=0;j<(air?1:s.count);j++)spray(p)}
   else if(s.spacing!=='Every Nth Dot'||step++%s.count===0)stamp(p);
  }
 }
 let bounds;
 function fill(points){
  if(!Array.isArray(points))points=Array.from(points);
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
  for(const {x,y} of points){l=min(l,x);t=min(t,y);r=max(r,x);b=max(b,y)}
  bounds={x:(l+r)/2,y:(t+b)/2};
  const texture=s.fill==='Perspective'?s.project?.():s.fill==='Pattern'?s.pattern:null;
  const tw=texture?.width||bw,th=texture?.height||bh,tex=texture?texture.getContext('2d').getImageData(0,0,tw,th).data:pixels;
  const spans=new Map(),columns=new Map();
  // Treat disjoint runs independently (holes and concave shapes).
  function runs(vertical,out){
   const groups=new Map();
   for(const {x,y} of points){
    const a=vertical?x:y;
    if(!groups.has(a))groups.set(a,[]);
    groups.get(a).push(vertical?y:x);
   }
   for(const [a,values] of groups){
    values.sort((u,v)=>u-v);
    let span;
    for(const b of values){
     if(!span||b>span[1]+1)span=[b,b];else span[1]=b;
     out.set(vertical?a+b*doc.width:b+a*doc.width,span);
    }
   }
  }
  if(s.fill==='Wrap'||s.fill==='Horizontal Line')runs(false,spans);
  if(s.fill==='Wrap')runs(true,columns);
  const distance=points.length&&['Shape','Contours','Highlight'].includes(s.fill)?distances(points,l,t,r,b):null;
  const angle=(s.angle||0)*PI/180,dx=cos(angle),dy=sin(angle);
  const span=(r-l)*Math.abs(dx)+(b-t)*Math.abs(dy);
  const projection=(x,y)=>span>1e-8?((x-bounds.x)*dx+(y-bounds.y)*dy)/span:0;
  return (x,y,sourceX=x,sourceY=y)=>{
   let c=color;
   if(['Pattern','Brush','Wrap','Perspective'].includes(s.fill)){
    const [lo,hi]=spans.get(sourceX+sourceY*doc.width)||[l,r];
    const u=texture||s.fill==='Pattern'?mod(x,tw):floor((sourceX-lo)*tw/(hi-lo+1));
    const [top,bottom]=columns.get(sourceX+sourceY*doc.width)||[t,b];
    const v=texture||s.fill==='Pattern'?mod(y,th):floor((sourceY-top)*th/(bottom-top+1));
    const j=4*(u+v*tw);if(!tex[j+3]||!texture&&custom&&same(tex.subarray(j,j+3),brush.background))return;
    c=tex.subarray(j,j+3);
   }else if(s.fill==='HBrite'&&P.isEHB()){
    const i=offset(x,y);if(i<0)return;
    const old=initial.data.subarray(i,i+3),hint=previous[y]?.[x];
    const target=(same(pal[hint],old)?hint:nearest(old))%32+(right?0:32);
    return put(i,pal[target],false,target);
   }else if(s.fill!=='Solid'){
    const u=(sourceX-l)/(r-l||1),v=(sourceY-t)/(b-t||1);
    let f=s.fill==='Radial'?Math.hypot(2*u-1,2*v-1):s.fill==='Horizontal'?u:v;
    if(s.fill==='Horizontal Line'){const [a,z]=spans.get(sourceX+sourceY*doc.width);f=(sourceX-a)/(z-a||1)}

    if(s.fill==='Line')f=.5+projection(sourceX,sourceY);
    if(s.fill==='Circular')f=Math.hypot(sourceX-(s.center?.x??(l+r)/2),sourceY-(s.center?.y??(t+b)/2))/max(1,(r-l)/2,(b-t)/2);
    if(distance){
     f=distance(sourceX,sourceY);
     if(s.fill==='Shape'){
      const along=projection(sourceX,sourceY);
      f=.5+along/(2*Math.abs(along)+f||1);
     }
     const focus=Math.hypot(sourceX-(s.center?.x??bounds.x),sourceY-(s.center?.y??bounds.y))/max(1,r-l,b-t);
     if(s.fill==='Contours')f=focus/(focus+f||1);
     if(s.fill==='Highlight')f=Math.sqrt(focus/(focus+f||1));
    }
    f=s.wrap?mod(f*2,1):clamp(f,0,1);
    const a=range?low:fg,z=range?high:bg;
    c=gradientColor(f,x,y,a,z);
   }
   put(offset(x,y),c);
  };
 }
 function gradientColor(f,x,y,a=low,z=high){
    const d=s.dither*(s.random?Math.random()-.5:([0,2,3,1][mod(x,2)+2*mod(y,2)]-1.5)/3)/100;
    return gradient(clamp((right!==!!range?.reverse?1-f:f)+d/max(1,Math.abs(z-a)),0,1),a,z);
 }
 function flood(p){for(const step of floodSteps(p)){}}
 async function floodAsync(p,active){
  let time=performance.now();
  for(const step of floodSteps(p)){
   if(performance.now()-time>10){
    await new Promise(resolve=>setTimeout(resolve,0));
    if(!active())return;
    time=performance.now();
   }
  }
 }
 function* floodSteps(p){
  data.set(tileBase||initial.data);entries.clear();tileIndices?.forEach((n,i)=>entries.set(i,n));
  const marks=new Uint8Array(doc.width*doc.height);
  const seeds=[];if(tileBase)seeds.push(p);else copies(p,(x,y)=>seeds.push({x,y}));
  const inside=q=>floor(q.x/s.tw)===floor(p.x/s.tw)&&floor(q.y/s.th)===floor(p.y/s.th);
  let batch=0;
  for(const {x,y} of seeds){
   const start=offset(x,y);if(start<0)continue;
   const region=[],queue=[{x,y}];
   while(queue.length){
    if(++batch%4096===0)yield;
    const q=queue.pop(),i=offset(q.x,q.y),k=q.x+doc.width*q.y;
    if(i<0||marks[k]||tileBase&&!inside(q))continue;marks[k]=1;
    if(s.iHeld){
     const hint=previous[q.y]?.[q.x],rgb=initial.data.subarray(i,i+3);
     if(!initial.data[i+3]||(same(pal[hint],rgb)?hint===bg:same(rgb,pal[bg])))continue;
    }else if(![0,1,2,3].every(j=>initial.data[start+j]===initial.data[i+j]))continue;
    else {
     const a=previous[y]?.[x],b=previous[q.y]?.[q.x];
     if(a!==b&&same(pal[a],initial.data.subarray(start,start+3))&&same(pal[b],initial.data.subarray(i,i+3)))continue;
    }
    region.push(q);
    queue.push({x:q.x+1,y:q.y},{x:q.x-1,y:q.y},{x:q.x,y:q.y+1},{x:q.x,y:q.y-1});
   }
   const paint=fill(region);for(const q of region){if(++batch%4096===0)yield;paint(q.x,q.y)}
   if(tileBase)for(const q of region){
    const j=offset(q.x,q.y);
    for(let v=q.y%s.th;v<doc.height;v+=s.th)for(let u=q.x%s.tw;u<doc.width;u+=s.tw){
     const i=offset(u,v);if(i<0||i===j)continue;
     data.set(data.subarray(j,j+4),i);entries.set(i,entries.get(j)??-1);
    }
   }
  }
 }
 let tileBase,tileIndices;
 function seedTile(p){
  if(!s.sym||s.kind!=='Tile'||s.tileMode==='Strokes Only')return;
  const ox=floor(p.x/s.tw)*s.tw,oy=floor(p.y/s.th)*s.th;
  for(let y=0;y<doc.height;y++)for(let x=0;x<doc.width;x++){
   const i=offset(x,y);if(i<0)continue;
   const u=ox+x%s.tw,v=oy+y%s.th,j=offset(u,v);
   if(j<0||i===j)continue;
   if(initial.data[j+3]){data.set(initial.data.subarray(j,j+4),i);entries.set(i,previous[v]?.[u]??-1)}
   else if(background){data.set([0,1,2,3].map(c=>background.charCodeAt((y*doc.width+x)*4+c)),i);entries.set(i,fixed.rows?.[y]?.[x]??-1)}
   else put(i,pal[bg],true,bg);
  }
  tileBase=data.slice();tileIndices=new Map(entries);
 }
 const pending=[];
 function finishFast(){
  if(!pending.length)return;
  // Replay the same geometry with the real brush before animation reads the stamps.
  pending.forEach(([tool,points],i)=>shape(tool,points,false,i>0));
  pending.length=0;
 }
 function shape(tool,points,filled,trace=false){
  if(!trace){data.set(tileBase||initial.data);entries.clear();tileIndices?.forEach((n,i)=>entries.set(i,n));stamps.length=0}ticks=0;cycle=fg;step=0;carry=[];
  const path=geometry(tool,points,filled,s.ratio?.()||1);
  if(this?.fast&&!filled){if(!trace)pending.length=0;pending.push([tool,points.map(p=>({...p}))]);for(const p of path)put(offset(p.x,p.y),color);return}
  if(!filled){
   if(path.length>1&&path.at(-1).x===path[0].x&&path.at(-1).y===path[0].y)path.pop();
   return stroke(path);
  }
  const area=new Map();
  scan(path,(x,y)=>{if(x>=0&&x<doc.width&&y>=0&&y<doc.height)area.set(x+y*doc.width,{x,y})});
  const paint=fill(area.values());
  const tiles=new Set();
  area.forEach(({x,y})=>{
   if(s.sym&&s.kind==='Tile'){
    const key=mod(x,s.tw)+s.tw*mod(y,s.th);
    if(tiles.has(key))return;
    tiles.add(key);
   }
   copies({x,y},(a,b)=>paint(a,b,x,y));
  });
  if(s.outline)stroke(path);
 }
 function clear(){for(let y=0;y<doc.height;y++)for(let x=0;x<doc.width;x++)erase(x,y)}
 function commit(record=true){
  if(ctx!==File.getActiveContext()||File.isActiveLayerLocked())return;
  if(s.aa&&!right){
   soften(data,w,entries,s.aa,j=>{
    const q=File.layerToDoc({x:j/4%w,y:floor(j/4/w)});
    return offset(round(q.x),round(q.y))===j;
   },(j,out,opacity)=>{
    if(studio.format?.colors==='HAM6')out=out.map(n=>round(n/17)*17);
    const n=nearest(out);
    if(studio.format?.colors!=='HAM6'&&(P.isLocked()||studio.format?.indexed))out=pal[n].slice(0,3);
    data.set(out,j);data[j+3]=255*opacity;
    entries.set(j,same(pal[n],out)?n:-1);
   });
  }
  if(record)History.start(EVENT.layerContentHistory,File.getActiveLayerPath());
  const rows=previous.slice(),changed=new Set();
  for(const [i,n] of entries){
   const q=File.layerToDoc({x:i/4%w,y:floor(i/4/w)}),x=round(q.x),y=round(q.y);
   if(!changed.has(y)){rows[y]=Array.from(previous[y]||[]);changed.add(y)}
   rows[y][x]=n;
  }
  if(studio.format?.colors==='HAM6')resolveHAM(image,pal,new Set([...entries.keys()].map(i=>floor(i/4/w))));
  File.setClassicIndices(rows);
  ctx.putImageData(image,0,0);
  if(record)History.end();
  Bus.trigger(EVENT.layerContentChanged,{commit:true});
  if(mode===6&&cycling)P.setColorIndex(cycle);
 }
 return {finishFast,previewColor:(f,x,y)=>{const c=gradientColor(f,x,y);return studio.format?.colors==='HAM6'?c:pal[nearest(c)]},seedTile,get bounds(){return bounds},stamps,stamp,right,erase,stroke,shape,flood,floodAsync,clear,commit,image,initial};
}
