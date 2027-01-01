import {deflateSync,inflateSync} from 'fflate';
import {governingContentKey} from './util/timelineUtils.js';

// Each snapshot owns a complete tile table. Shared tiles are immutable,
// so deleting or changing the previous cel never invalidates a delta.
const side=64;
function unpackTile(tile){
 return tile.raw?tile.bytes:inflateSync(tile.bytes);
}
export function packRaster(ctx,base){
 const {width,height}=ctx.canvas,tiles=[];
 if(!width||!height)return;
 for(let y=0;y<height;y+=side)for(let x=0;x<width;x+=side){
  const w=Math.min(side,width-x),h=Math.min(side,height-y);
  const data=new Uint8Array(ctx.getImageData(x,y,w,h).data.buffer);
  const prev=base?.width===width&&base.height===height&&base.tiles[tiles.length];
  if(prev){
   const old=unpackTile(prev);
   if(data.every((v,i)=>v===old[i])){tiles.push(prev);continue}
  }
  const encoded=deflateSync(data,{level:1});
  tiles.push(encoded.length<data.length?{bytes:encoded}:{bytes:data,raw:true});
 }
 return {width,height,tiles};
}
export function restoreRaster({width,height,tiles}){
 const c=document.createElement('canvas');c.width=width;c.height=height;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 let i=0;
 for(let y=0;y<height;y+=side)for(let x=0;x<width;x+=side){
  const data=new Uint8ClampedArray(unpackTile(tiles[i++]));
  ctx.putImageData(new ImageData(data,Math.min(side,width-x)),x,y);
 }
 return ctx;
}
export function memoryControl(file){
 let timer,enabled=false;
 function schedule(){
  if(enabled&&!timer)timer=setTimeout(()=>{timer=null;run()},120);
 }
 function run(){
  const tracks=file.getTracks(),active=new Set(),tiles=new Set();
  let bytes=0,packed=0,full=0;
  const walk=(layers,fn,path='')=>layers?.forEach((l,i)=>{
   const id=path+'/'+i;
   if(l.type==='group')walk(l.layers,fn,id);
   else if(l.type!=='vector'&&l.type!=='bone')fn(l,id);
  });
  for(const t of tracks)walk(governingContentKey(t,file.getActiveFrameIndex())?.cel?.layers,l=>active.add(l));
  for(const t of tracks){
   const previous=new Map();
   let seq=0;
   for(const k of t.keys){
    if(!k.cel)continue;
    if(seq++%32===0)previous.clear();
    walk(k.cel.layers,(l,id)=>{
     if(!enabled||active.has(l))l.expandRaster?.();
     else{
      let snapshot;
      try{snapshot=l.compressRaster?.(previous.get(id),schedule)}catch(error){console.warn('Raster retained',error)}
      if(snapshot){
       packed++;previous.set(id,snapshot);
       full+=snapshot.width*snapshot.height*4;
       for(const tile of snapshot.tiles)if(!tiles.has(tile)){tiles.add(tile);bytes+=tile.bytes.length}
      }
     }
    });
   }
  }
  return {packed,bytes,full};
 }
 function usage(){
  const tiles=new Set(),layers=new Set();
  let bytes=0;
  function visit(l){
   if(layers.has(l))return;
   layers.add(l);
   if(l.type==='group')return l.layers.forEach(visit);
   const raster=l.rasterStorage?.();
   if(raster?.tiles){
    for(const t of raster.tiles)if(!tiles.has(t)){tiles.add(t);bytes+=t.bytes.length}
   }else bytes+=raster?.bytes||0;
  }
  for(const track of file.getTracks())for(const key of track.keys)key.cel?.layers?.forEach(visit);
  return bytes;
 }
 return {usage,schedule,compressed:()=>enabled,set(on){
  enabled=on;clearTimeout(timer);timer=null;
  const stats=run();
  if(on)console.info('Classic raster storage',stats);
  return stats;
 }};
}
