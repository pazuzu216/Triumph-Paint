import {backgroundColors,resizeMask} from './classicBackground.js';
import {resolveHAM} from './classicHAM.js';
import File from './image.js';
import P from './ui/palette.js';
import {surface,decode,pixels} from './classicBrush.js';

export function screenFormat({form,state,apply,layout,el,dlg,button,dialog}){
 const doc=File.getCurrentFile(),old=state().format||{};
 const f=form('Screen Format',{
  standard:['Standard',old.standard||'PAL',['PAL','NTSC']],
  resolution:['Resolution',old.lace==='On'?(old.mode==='High Res'?'Hi-Res':'Interlace'):(old.mode==='High Res'?'Med-Res':'Lo-Res'),['Lo-Res','Med-Res','Interlace','Hi-Res']],
  colors:['Colors',old.colors||'32',['2','4','8','16','32','EHB','HAM6']],
  overscan:['Overscan',old.overscan==='On'?'Std':old.overscan||'Off',['Off','Std','Max']],
  page:['Page Size','Screen',['Screen','Keep current','Custom']],
  width:['Page width',doc.width],height:['Page height',doc.height],
  aspect:['Pixel aspect',localStorage['tp.aspect']==='1'?'PAL':'Square',['Square','PAL']]
 },async v=>{
  v.mode=['Med-Res','Hi-Res'].includes(v.resolution)?'High Res':'Low Res';
  v.lace=['Hi-Res','Interlace'].includes(v.resolution)?'On':'Off';
  const after=File.clone(),im=after.image,ham=v.colors==='HAM6',ehb=v.colors==='EHB';
  const n=ehb?32:ham?16:Number(v.colors);
  const pal=Array.from({length:n},(_,i)=>(P.get()[i]||P.defaultClassic()[i]||[0,0,0]).slice(0,3).map(c=>Math.round(c/17)*17));
  if(ehb)pal.push(...pal.map(c=>c.map(v=>v>>1)));
  const spare=im.classic.spare,previous=after.palette;
  const shared=spare&&(im.classic.paletteMode==='shared'||(!im.classic.paletteMode&&JSON.stringify(spare.palette)===JSON.stringify(previous)));
  const both=shared&&(v.colors!==old.colors||previous.length!==pal.length);
  if(both&&spare.local?.format?.mode==='High Res'&&(!Number(v.colors)||n>16)){
   alert('The shared Hi-Res page supports up to 16 colors. Choose a compatible palette.');return;
  }
  im.classic.format={...v,indexed:!ham};im.classic.previousPalette=after.palette;after.palette=pal;
  im.colorRange=im.colorRange?.filter(r=>r.high<pal.length);
  const cache=new Map();
  const nearest=c=>{
   let best=Infinity,id=0;
   pal.forEach((p,i)=>{const d=p.slice(0,3).reduce((s,x,k)=>s+(x-c[k])**2,0);if(d<best){best=d;id=i}});
   return id;
  };
  function adjust(meta,colors,w,h){
   const map=colors.map((c,i)=>pal[i]?.slice(0,3).join()===c.slice(0,3).join()?i:nearest(c));
   resizeMask(meta.stencil,w,h);resizeMask(meta.background,w,h,4);
   if(meta.background)meta.background=backgroundColors(meta.background,colors,pal,map);
   if(meta.stencil?.selected)meta.stencil.selected=meta.stencil.selected.map(i=>map[i]??i);
   const rows=a=>a?.slice(0,h).map(row=>row?.slice(0,w).map(i=>map[i]??i));
   meta.indices=rows(meta.indices);
   for(const k of Object.keys(meta.maps||{}))meta.maps[k]=rows(meta.maps[k]);
   return {rows,map};
  }
  adjust(im.classic,previous,v.width,v.height);
  async function convert(l,width=v.width,height=v.height){

   if(l.layers)for(const child of l.layers)await convert(child,width,height);
   if(!l.canvas||l.vector||l.layers)return;
   const src=await decode(l.canvas),c=surface(Math.max(width-(l.x||0),src.width),Math.max(height-(l.y||0),src.height));
   const ctx=c.getContext('2d');ctx.drawImage(src,0,0);
   const image=pixels(c),data=image.data;
   for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue;
    if(ham){for(let k=0;k<3;k++)data[i+k]=Math.round(data[i+k]/17)*17;continue}
    const key=data[i]*65536+data[i+1]*256+data[i+2];
    if(!cache.has(key)){
     let best=Infinity;
     for(const p of pal){
      const d=(p[0]-data[i])**2+(p[1]-data[i+1])**2+(p[2]-data[i+2])**2;
      if(d<best){best=d;cache.set(key,p)}
     }
    }
    data.set(cache.get(key),i);
   }
   if(ham)resolveHAM(image,pal);
   ctx.putImageData(image,0,0);l.canvas=c.toDataURL();l.w=c.width;l.h=c.height;
  }
  for(const t of im.timeline.tracks)for(const key of t.keys)for(const layer of key.cel?.layers||[])await convert(layer);
  if(both){
   const page=spare.image,{width,height}=page,local=spare.local??={};
   const colors=spare.palette||previous;
   const {rows,map}=adjust(local,colors,width,height);
   local.format={...local.format,colors:v.colors,indexed:!ham};
   local.previousPalette=colors;spare.palette=structuredClone(pal);
   page.colorRange=page.colorRange?.filter(r=>r.high<pal.length);
   spare.indices=rows(spare.indices);spare.rows=rows(spare.rows);
   for(const k of Object.keys(spare.maps||{}))spare.maps[k]=rows(spare.maps[k]);
   spare.bg=map[spare.bg]??0;spare.fg=map[spare.fg]??1;spare.background=pal[spare.bg];
   for(const t of page.timeline.tracks)for(const key of t.keys)for(const layer of key.cel?.layers||[])await convert(layer,width,height);
   const preview={canvas:spare.preview};await convert(preview,width,height);spare.preview=preview.canvas;
   if(doc!==File.getCurrentFile())return;
   if(pal.length<previous.length||ham||ehb||['HAM6','EHB'].includes(old.colors)){
    const active={canvas:File.getCanvas().toDataURL()};await convert(active);
    const box=el(document.body,'dialog','iv');el(box,'h2','','Convert both pages?');box.showModal();
    el(box,'p','',previous.length+' colors to '+v.colors+'. All frames on both pages will use the new palette.');
    for(const [label,url,w,h] of [['Current',active.canvas,v.width,v.height],['Spare',preview.canvas,width,height]]){
     const row=el(box,'div','',label+' '+w+' × '+h+' ');
     const pic=el(row,'img','');pic.src=url;pic.style.cssText='max-width:32vw;max-height:19vh;image-rendering:pixelated';
    }
    const accepted=await new Promise(resolve=>{
     button(box,'Convert both',()=>{resolve(true);box.close()});
     button(box,'Cancel',()=>box.close());
     box.addEventListener('close',()=>{box.remove();resolve(false)},{once:true});
    });
    if(!accepted)return;
   }
  }
  if(doc!==File.getCurrentFile())return;
  im.width=v.width;im.height=v.height;
  localStorage['tp.aspect']=+(v.aspect==='PAL');await apply(after);layout();
 });
 const note=el(dlg,'p','');
 function sync(){
  const high=['Hi-Res','Med-Res'].includes(f.resolution.value),pal=f.standard.value==='PAL',over=f.overscan.value!=='Off',max=f.overscan.value==='Max';
  for(const o of f.colors.options)o.disabled=high&&['32','EHB','HAM6'].includes(o.value);
  if(f.colors.selectedOptions[0]?.disabled)f.colors.value='16';
  const w=(max?368:over?352:320)*(high?2:1),h=(pal?(max?290:over?284:256):(max?242:over?240:200))*(['Hi-Res','Interlace'].includes(f.resolution.value)?2:1);
  f.width.readOnly=f.height.readOnly=f.page.value!=='Custom';
  if(f.width.readOnly){
   f.width.value=f.page.value==='Screen'?w:doc.width;
   f.height.value=f.page.value==='Screen'?h:doc.height;
  }
  note.textContent=w+' x '+h+' screen. OK converts raster colors and keeps the top left corner.';
 }
 for(const field of Object.values(f))field.onchange=sync;
 sync();
}
