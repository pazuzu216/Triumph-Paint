import {screenFlags} from './classicScreen.js';
import {workbench,noIcons,projectIcon} from './classicWorkbench.js';
import Detector from './fileformats/detect.js';
import IFF from './fileformats/iff.js';
import Palette from './ui/palette.js';
import Layer from './ui/layer.js';
import {zipSync} from 'fflate';
import Generate from './fileformats/generate.js';
import File from './image.js';
import {readILBM,brushFile} from './classicILBM.js';
import {download,upload} from './classicEffects.js';
import {surface,pixels,decode} from './classicBrush.js';

export function classicFiles({s,form,dialog,dlg,button,el,emit,state,brush,apply,scope},menus){
 const saveAmiga=s.saveAmiga=workbench({dialog,dlg,button,el},menus,loadFiles);
 // File naming is separate from the caller so cancelling preserves Move's fields.
 s.namedSave=(name,data,source,writer=saveAmiga)=>{
  const box=el(document.body,'dialog','iv');el(box,'h2','','Save '+name.split('.').pop().toUpperCase());
  const field=el(el(box,'label','field','File'),'input','');field.value=name;field.setAttribute('aria-label','File');
  button(box,'OK',()=>{
   const n=field.value.trim(),suffix=name.slice(name.lastIndexOf('.'));
   if(!n||/[\\/:*?"<>|]/.test(n)||/^\.+$/.test(n)){field.focus();return}
   box.close();writer(n.toLowerCase().endsWith(suffix)?n:n+suffix,data,source);
  });
  button(box,'Cancel',()=>box.close());
  box.onkeydown=e=>{if(e.key==='Enter'&&e.target===field){e.preventDefault();box.querySelector('[title="OK"]').click()}};
  box.onclose=()=>box.remove();box.showModal();field.select();
 };
 function choose(animation=false){
  const input=document.createElement('input');input.type='file';input.multiple=!animation;
  input.onchange=()=>loadFiles(input.files,animation);input.click();
 }
 async function loadFiles(selected,animation=false){
   let files=[...selected].sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true}));
   if(!files.length)return;
   const count=File.getFrameCount(),doc=File.getCurrentFile(),at=File.getActiveFrameIndex();
   const series=files.length>1;
   if(!series)return load();
   const all=files;
   const f=form('Picture Series',{first:['First',1],length:['Count',all.length]},()=>{
    files=matches.slice(+f.first.value-1,+f.first.value-1+Number(f.length.value));
    if(files.length&&doc===File.getCurrentFile())load();
   });
   const label=el(dlg,'label','field','Pattern'),filter=el(label,'input','');
   dlg.querySelector('h2').after(label);
   filter.value='#?';filter.setAttribute('aria-label','Pattern');
   const note=el(dlg,'p','');
   let matches=all;
   function sync(reset){
    const pattern=filter.value.toLowerCase(),tokens=[];
    for(let i=0;i<pattern.length;i++){
     const repeat=pattern[i]==='#'&&i+1<pattern.length;
     const c=pattern[repeat?++i:i];
     tokens.push({c,repeat:repeat||c==='*'});
    }
    // One row per token, bounded by filename length even for repeated wildcards.
    matches=all.filter(file=>{
     const name=file.name.toLowerCase();
     let prev=new Uint8Array(name.length+1);prev[0]=1;
     for(const {c,repeat} of tokens){
      const row=new Uint8Array(prev.length);if(repeat)row[0]=prev[0];
      for(let j=1;j<row.length;j++){
       const hit=c==='?'||c==='*'||c===name[j-1];
       row[j]=repeat?prev[j]||hit&&row[j-1]:hit&&prev[j-1];
      }
      prev=row;
     }
     return prev[name.length];
    });
    if(reset)f.first.value=1;
    f.first.max=matches.length;f.length.max=Math.max(0,matches.length-f.first.value+1);
    if(reset||+f.length.value>+f.length.max)f.length.value=f.length.max;
    note.textContent=matches.length?matches[f.first.value-1]?.name+' â€¦ '+(matches[+f.first.value+Number(f.length.value)-2]?.name||''): 'No matches';
    dlg.querySelector('[title="OK"]').disabled=!matches.length;
   }
   filter.oninput=()=>sync(true);f.first.oninput=f.length.oninput=()=>sync(false);sync(true);
   async function load(){
   const open=()=>File.handleUpload(files,'file');
   if(!series&&!animation&&files.length===1&&(count===1||/\.(json|svg|anim)$/i.test(files[0].name)))return open();
   try{
    let attributes;
    const frames=[],times=[],pal=structuredClone(Palette.get());
    if(files.length>512)throw Error('Maximum 512 frames');
    for(const file of files){
     const data=await file.arrayBuffer();
     if(animation&&new DataView(data).getUint32(8)!==0x414e494d)throw Error('Expected an ANIM file');
     const result=await Detector.detect(data,file.name);
     if(!animation&&!series)attributes=result?.data;
     const images=[].concat(result?.image||await createImageBitmap(file));
     for(const [i,src] of images.entries()){
      if(!src?.width||!src.height)throw Error('Cannot decode '+file.name);
      frames.push(src);times.push(result?.data?.frames?.[i]?.animHeader?.relTime||Math.max(1,Math.round(60/(result?.data?.frames?.[0]?.animFps||File.getFps()))));
      if(!animation)break;
     }
    }
    if(doc!==File.getCurrentFile())return;
    const {width,height}=doc,cache=new Map();
    function convert(src){
     const c=surface(width,height),ctx=c.getContext('2d');ctx.drawImage(src,0,0);
     const img=pixels(c),d=img.data;
     for(let i=0;i<d.length;i+=4){
      if(!d[i+3])continue;
      const key=d[i]*65536+d[i+1]*256+d[i+2];
      if(!cache.has(key)){
       let min=Infinity,best;
       for(const color of pal){
        const delta=(color[0]-d[i])**2+(color[1]-d[i+1])**2+(color[2]-d[i+2])**2;
        if(delta<min){best=color;min=delta}
       }
       cache.set(key,best);
      }
      d.set(cache.get(key).slice(0,3),i);
     }
     ctx.putImageData(img,0,0);return c;
    }
    const append='Append',replace='Replace current frame',layer='New layer',fresh='Open as new document';
    const actions=animation?[fresh,append]:series?['Replace sequence',append]:[replace,layer,fresh];
    const f=form(animation?'Load Animation':'Load Picture',{action:['Action',actions[0],actions]},async v=>{
     if(doc!==File.getCurrentFile())return;
     if(v.action===fresh)return open();
     const add=v.action===append,overlay=v.action===layer,first=add?count:series?0:at,n=frames.length;
     if(first+n>512||width*height*n>64000000){alert('Sequence too large');return}
     const after=overlay?File.clone():await File.spliceClassicFrames(first,add?0:series?count:1,n,null);
     if(doc!==File.getCurrentFile())return;
     const im=after.image,tl=im.timeline;
     if(v.action===replace)File.importClassicAttributes(im.classic??={version:2},attributes,width,height,first);
     const keys=frames.map((src,i)=>{
      const l=Layer(width,height,'Imported');l.getContext().drawImage(convert(src),0,0);
      return {frame:first+i,type:'content',cel:{layers:[l.clone(true)]}};
     });
     if(first+n<count&&!series)keys.push({frame:first+n,type:'content',cel:{layers:[Layer(width,height,'Blank').clone(true)]}});
     im.activeTrackIndex=tl.tracks.length;im.activeFrameIndex=first;
     im.activeLayerIndex=0;im.activeLayerPath=[0];
     tl.tracks.push({name:files[0].name,keys});
     const prior=doc.timeline.frameTicks||Array(count).fill(Math.max(1,Math.round(60/File.getFps())));
     tl.frameTicks=add?[...prior,...times]:series?times:prior.slice();
     await apply(after);
    });
    const note=el(dlg,'p',''),preview=el(dlg,'canvas','sizePad');
    preview.width=width;preview.height=height;preview.style.cssText='width:260px;height:auto;max-height:32vh;object-fit:contain';
    const slider=el(dlg,'input','');slider.type='range';slider.min=1;slider.max=frames.length;slider.value=1;slider.hidden=frames.length===1;
    f.action.onchange=slider.oninput=()=>{
     const src=frames[slider.value-1];
     note.textContent=f.action.value===fresh?'Open original file':slider.value+'/'+frames.length+' Â· '+src.width+' Ã— '+src.height+' â†’ '+width+' Ã— '+height+' Â· Project palette'+(src.width>width||src.height>height?' Â· Cropped at right/bottom':'');
     preview.hidden=f.action.value===fresh;
     if(!preview.hidden){const ctx=preview.getContext('2d');ctx.clearRect(0,0,width,height);ctx.drawImage(convert(src),0,0)}
    };f.action.onchange();
   }catch(error){alert('Import failed. '+error.message)}
  }
 }
 function metadata(frame){
  const m=s.pageStencil(frame);
  const stencil=m?.selected?{...m,bytes:s.frameMask(m.selected,frame).bytes}:m;
  return {stencil,dppv:state().dppv,colorSet:state().colorSet};
 }
 // Work on a copy so preview, encoding and the project never share writable pixels.
 function iffExport(format){
  const palette=Palette.get().map(c=>c.slice(0,3)),known=new Set(palette.map(c=>c.join()));
  const previews=[],cache=new Map();
  function prepare(src,index){
   if(format.colors==='HAM6')return src;
   const im=pixels(src),d=im.data,missing=new Set();
   for(let i=0;i<d.length;i+=4){
    if(!d[i+3])continue;
    const key=d[i]*65536+d[i+1]*256+d[i+2];
    if(!cache.has(key)){
     const rgb=d.subarray(i,i+3);
     let best=Infinity,match=null;
     if(!known.has(rgb.join()))for(const color of palette){
      const distance=(color[0]-rgb[0])**2+(color[1]-rgb[1])**2+(color[2]-rgb[2])**2;
      if(distance<best){match=color;best=distance}
     }
     cache.set(key,match);
    }
    const target=cache.get(key);
    if(target){missing.add(key);d.set(target,i)}
   }
   if(!missing.size)return src;
   const out=surface(src.width,src.height);
   out.getContext('2d').putImageData(im,0,0);
   const scale=Math.min(1,320/src.width,256/src.height);
   const pair=[src,out].map(source=>{
    const c=surface(Math.max(1,Math.round(scale*src.width)),Math.max(1,Math.round(scale*src.height)));
    const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(source,0,0,c.width,c.height);
    c.style.cssText='width:48%;height:auto;max-height:40vh;object-fit:contain;image-rendering:pixelated';
    return c;
   });
   previews.push({index,pair,count:missing.size});
   return out;
  }
  function approve(save){
   if(!previews.length)return save();
   dialog('Amiga IFF Â· Nearest palette colors');
   const note=el(dlg,'p',''),pair=el(dlg,'div','');
   pair.style.cssText='display:flex;justify-content:space-between';
   const range=el(dlg,'input','');
   range.type='range';range.min=1;range.max=previews.length;range.value=1;
   range.hidden=previews.length===1;range.setAttribute('aria-label','Affected frame');
   range.oninput=()=>{
    const entry=previews[range.value-1];
    note.textContent='Original â†’ IFF Â· Frame '+(entry.index+1)+' Â· Colors changed: '+entry.count;
    pair.replaceChildren(...entry.pair);
   };
   range.oninput();
   button(dlg,'Save',save);button(dlg,'Cancel',()=>dlg.close());
  }
  return {prepare,approve};
 }
 function exportSeries(png=false){
  scope('Save numbered pictures',async(first,last)=>{
   const name=await new Promise(resolve=>{
    dialog('Save numbered pictures');
    const input=el(el(dlg,'label','field','File prefix'),'input','');
    input.value='picture';input.setAttribute('aria-label','File prefix');
    const ok=button(dlg,'OK',()=>{resolve(input.value.trim().replace(/[^a-z0-9Ã¦Ã¸Ã¥_-]/gi,'_'));dlg.close()});
    input.oninput=()=>ok.disabled=!input.value.trim();
    button(dlg,'Cancel',()=>dlg.close());
    const cancel=()=>{if(!dlg.open){resolve(null);dlg.removeEventListener('close',cancel)}};
    dlg.addEventListener('close',cancel);input.select();
   });
   if(!name)return;
   const snapshot=File.createExportFrameSnapshot({start:first,end:last});
   if(!snapshot){alert('Not enough memory');return}
   try{
    const files={},format=state().format||{},iff=iffExport(format);
    for await(const entry of File.iterateExportFrames(snapshot)){
     try{
      const output=png?entry.frame:iff.prepare(entry.frame,entry.index);
      const buffer=png?await (await new Promise(done=>entry.frame.toBlob(done))).arrayBuffer():IFF.write(output,{palette:'locked',strictPalette:true,frameIndex:entry.index,...metadata(entry.index),iffMode:format.colors==='EHB'?'ehb':format.colors==='HAM6'?'ham6':'standard',screenFlags:screenFlags(format)});
      const filename=name+String(entry.index+1).padStart(3,'0')+(png?'.png':'.iff');
      files[filename]=new Uint8Array(buffer);
      if(!png&&!noIcons())files[filename+'.info']=projectIcon(output);
     }finally{entry.release()}
    }
    iff.approve(()=>{dlg.close();download(name+'.zip',new Blob([zipSync(files)],{type:'application/zip'}))});
   }catch(error){alert(error.message)}
  });
 }
 function savePicture(){
  dialog('Save Picture');
  const name=el(el(dlg,'label','field','File'),'input','');
  name.value=(File.getCurrentFile().name||'picture').replace(/\.[^.]+$/,'').replace(/^untitled$/i,'picture')+'.iff';
  const filename=ext=>(name.value.trim().replace(/\.[^.]+$/,'').replace(/[\\/:*?"<>|]/g,'_')||'picture')+ext;
  const box=el(dlg,'div','saveform');
  button(box,'Amiga IFF',()=>{
   const format=state().format||{};
   const file=filename('.iff'),iff=iffExport(format);
   const frame=File.getActiveFrameIndex(),output=iff.prepare(File.getCanvas(),frame);
   iff.approve(()=>{
    try{
     const bytes=IFF.write(output,{iffMode:format.colors==='HAM6'?'ham6':format.colors==='EHB'?'ehb':'standard',
      palette:'locked',strictPalette:true,screenFlags:screenFlags(format),...metadata(frame)});
     saveAmiga(file,new Blob([bytes],{type:'application/octet-stream'}));dlg.close();
    }catch(error){alert(error.message)}
   });
  });
  if(File.getFrameCount()>1)button(box,'Numbered IFF',()=>{dlg.close();exportSeries()});
  if(File.getFrameCount()>1)button(box,'Numbered PNG',()=>{dlg.close();exportSeries(true)});
  button(box,'Project',()=>{download(filename('.json'),File.clone());dlg.close()});
  button(box,'More Formats',()=>{dlg.close();emit('SAVE')});
  button(box,'Cancel',()=>dlg.close());
 }
 function print(){
  let saved={};
  try{saved=JSON.parse(localStorage['tp.print']||'{}')}catch{}
  const settings={orientation:['Orientation','Portrait',['Portrait','Landscape']],color:['Output','Color',['Color','Gray','B&W']],
   negative:['Negative','Off',['Off','On']],position:['Position','Center',['Center','Left','Top left','Top right','Bottom left','Bottom right']],
   units:['Size','Percent',['Percent','Dots']],wide:['% Wide',100,0],high:['% High',0,0],
   dotsX:['Dots wide',File.getCurrentFile().width,0],dotsY:['Dots high',File.getCurrentFile().height,0],
   lines:['Line Feeds',0,0],copies:['Copies',1],feed:['Form Feed','On',['Off','On']]};
  for(const [key,field] of Object.entries(settings))field[1]=saved[key]??field[1];
  const store=()=>localStorage['tp.print']=JSON.stringify(Object.fromEntries(Object.entries(f).map(([k,n])=>[k,n.value])));
  const f=form('Print Picture',settings,()=>{
   store();
   const win=window.open('','_blank');
   if(!win){alert('Allow the print window to open.');return}
   const page=win.document,style=page.createElement('style');
   style.textContent='@page{size:'+f.orientation.value.toLowerCase()+'}body{margin:0}img{width:100%;display:block}';
   style.textContent+='img+img{break-before:page}';
   page.head.append(style);const image=page.createElement('img');
   image.onload=()=>{win.focus();win.print()};win.onafterprint=()=>win.close();
   page.body.append(image);image.src=paper.toDataURL();
   const count=+f.copies.value;
   for(let i=perSheet;i<count;i+=perSheet){
    const copy=image.cloneNode();
    if(count-i<perSheet){render(count-i);copy.src=paper.toDataURL()}
    page.body.append(copy);
   }
  });
  f.copies.max=99;f.lines.max=66;f.wide.max=f.high.max=100;
  const grid=el(dlg,'div','moveFields');dlg.querySelector('h2').after(grid);
  for(const n of Object.values(f))grid.append(n.parentNode);
  const print=dlg.querySelector('button[title="OK"]');print.textContent='Print';print.title='Print';print.setAttribute('aria-label','Print');
  button(dlg,'Exit',()=>{if(Object.values(f).every(n=>n.reportValidity())){store();dlg.close()}});

  const paper=el(dlg,'canvas','sizePad');paper.style.cssText='width:220px;height:auto';
  let perSheet=1;
  function render(limit){
   const landscape=f.orientation.value==='Landscape';
   paper.width=landscape?1754:1240;paper.height=landscape?1240:1754;
   const ctx=paper.getContext('2d'),src=File.getCanvas(),data=pixels(src),d=data.data;
   for(let i=0;i<d.length;i+=4){
    const gray=.299*d[i]+.587*d[i+1]+.114*d[i+2];
    for(let k=0;k<3;k++){
     const c=f.color.value==='Color'?d[i+k]:f.color.value==='Gray'?gray:gray>=128?255:0;
     d[i+k]=f.negative.value==='On'?255-c:c;
    }
   }
   const temp=surface(src.width,src.height);temp.getContext('2d').putImageData(data,0,0);
   ctx.fillStyle='white';ctx.fillRect(0,0,paper.width,paper.height);ctx.imageSmoothingEnabled=false;
   const dots=f.units.value==='Dots';
   for(const n of [f.wide,f.high])n.disabled=n.parentNode.hidden=dots;
   for(const n of [f.dotsX,f.dotsY])n.disabled=n.parentNode.hidden=!dots;
   // Preview uses a 150 dpi A4 raster and six lines per inch.
   let w=dots?+f.dotsX.value:paper.width*f.wide.value/100;
   let h=dots?+f.dotsY.value:paper.height*f.high.value/100;
   if(!w&&!h)w=paper.width;
   if(!w)w=h*src.width/src.height;
   if(!h)h=w*src.height/src.width;
   const pos=f.position.value,center=pos==='Center';
   const gap=25*f.lines.value;
   perSheet=f.feed.value==='On'?1:Math.max(1,Math.floor((paper.height+gap)/(h+gap)));
   const count=Math.min(perSheet,typeof limit==='number'?limit:+f.copies.value,99);
   const top=(paper.height-count*h-(count-1)*gap)*(center||pos==='Left'?.5:+pos.startsWith('Bottom'));
   for(let i=0;i<count;i++)ctx.drawImage(temp,(paper.width-w)*(center?.5:+pos.endsWith('right')),top+i*(h+gap),w,h);
  }
  Object.values(f).forEach(n=>n.oninput=render);render();
 }
 async function flip(horizontal,first,last){
  // Resolve held cels independently so edits cannot leak past a range boundary.
  const n=last-first+1,after=await File.spliceClassicFrames(first,n,n,first);
  const im=after.image;im.activeFrameIndex=File.getActiveFrameIndex();
  for(const track of im.timeline.tracks){
   if(track.locked)continue;
   for(const key of track.keys)if(key.frame>=first&&key.frame<=last){
    for(const l of key.cel.layers)await mirror(l,im.width,im.height);
   }
  }
  async function mirror(l,w,h){
   if(l.locked)return;
   if(l.layers){for(const child of l.layers)await mirror(child,w,h);return}
   if(l.vector||!l.canvas)return;
   const src=await decode(l.canvas),c=surface(src.width,src.height),ctx=c.getContext('2d');
   ctx.translate(horizontal?src.width:0,horizontal?0:src.height);
   ctx.scale(horizontal?-1:1,horizontal?1:-1);ctx.drawImage(src,0,0);
   if(horizontal)l.x=w-src.width-(l.x||0);else l.y=h-src.height-(l.y||0);
   l.canvas=c.toDataURL();
   const rows=im.classic?.maps?.[l.id];
   if(Array.isArray(rows)){if(horizontal)rows.forEach(row=>row?.reverse());else rows.reverse()}
  }
  await apply(after);
 }
 const item=(group,name)=>menus[group].find(a=>a[0]===name);
 item('Picture','Load')[1]=()=>choose();
 item('Picture','Save')[1]=savePicture;
 for(const [label,h] of [['Flip horizontal',true],['Flip vertical',false]]){
  const entry=item('Picture',label),cmd=entry[1];
  entry[1]=()=>scope(label,(a,b)=>flip(h,a,b));
  menus.Picture.push([label+' (layer)',cmd]);
 }
 menus.Picture.push(['Print',print],['More Formats','SAVE']);
 menus.Anim.unshift(['Load',()=>choose(true)],['Save',()=>scope('Save ANIM',(firstFrame,lastFrame)=>{
  const fmt=state().format||{};
  const result=Generate.anim({firstFrame,lastFrame,iffMode:fmt.colors?.toLowerCase(),screenFlags:screenFlags(fmt)});
  if(result.file)s.namedSave('animation.anim',result.file);else alert(result.messages.join(' '));
 })]);
 item('Brush','Load')[1]=()=>{
  dialog('Load Brush');
  button(dlg,'Amiga ILBM',()=>{dlg.close();upload(buffer=>{
   const {width,height,data,meta}=readILBM(buffer),c=surface(width,height);
   c.getContext('2d').putImageData(new ImageData(data,width,height),0,0);brush.set([c],meta);
  },true)});
  button(dlg,'More Formats',()=>{dlg.close();emit('LOADBRUSH')});
  button(dlg,'Cancel',()=>dlg.close());
 };
 item('Brush','Save')[1]=()=>{
  dialog('Save Brush');
  if(brush.active())button(dlg,'Amiga ILBM',()=>{
   try{s.namedSave('picture.brush',new Blob([brushFile(pixels(brush.current()),state().brush)]),brush.current());dlg.close()}catch(e){alert(e.message)}
  });
  button(dlg,'More Formats',()=>{dlg.close();emit('SAVEBRUSH')});
  button(dlg,'Cancel',()=>dlg.close());
 };
 return savePicture;
}
