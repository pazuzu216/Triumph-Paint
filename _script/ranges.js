// Ordered registers and optional literal RGB cells shared by Classic and IFF.
export function cells(r){
 if(!r)return [];
 return r.stops?.length?r.stops:Array.from({length:r.high-r.low+1},(_,i)=>({index:r.low+i,at:100*i/Math.max(1,r.high-r.low)}));
}
export const registers=r=>cells(r).map(c=>c.index).filter(Number.isInteger);
export function rotated(r,pal){
 const seq=cells(r),result=[];
 seq.forEach(({index},i)=>{
  if(index==null)return;
  const src=seq[(i+seq.length-(r.index||0)%seq.length)%seq.length];
  const rgb=src.rgb||pal[src.index];
  if(rgb)result.push([index,rgb]);
 });
 return result;
}
export function sample(stops,pal,t){
 let i=stops.findIndex(c=>c.at>=t);
 if(i<0)i=stops.length-1;
 const a=stops[Math.max(i-1,0)],b=stops[i],f=Math.max(0,Math.min(1,(t-a.at)/(b.at-a.at||1)));
 const first=a.rgb||pal[a.index],last=b.rgb||pal[b.index];
 if(!first||!last)return pal[0];
 const rgb=first.map((v,k)=>v+(last[k]-v)*f);
 let best=Infinity,color=first;
 for(const p of pal){
  const d=(p[0]-rgb[0])**2+(p[1]-rgb[1])**2+(p[2]-rgb[2])**2;
  if(d<best){color=p;best=d}
 }
 return color;
}
export function dynamic(r){
 return r.stops?.length&&r.stops.some((p,i)=>p.index!==r.low+i||p.rgb);
}
export function extraBytes(r){return dynamic(r)?r.stops.reduce((n,c)=>n+(c.rgb?4:2),0):0}
export function writeDynamic(file,r){
 const rgb=[],regs=[];
 r.stops.forEach((c,i)=>c.rgb?rgb.push(i,...c.rgb.slice(0,3)):regs.push(i,c.index));
 file.writeString('DRNG');file.writeDWord(8+rgb.length+regs.length);
 file.writeUbyte(0);file.writeUbyte(r.stops.length-1);
 file.writeWord(Math.round(r.fps*16384/60));file.writeWord(+!!r.active+2*!!r.reverse);
 for(const n of [rgb.length/4,regs.length/2,...rgb,...regs])file.writeUbyte(n);
}
