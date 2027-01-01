import {backgroundColors} from './classicBackground.js';
import Brush from './ui/brush.js';
import P from './ui/palette.js';
import File from './image.js';
import Color from './util/color.js';
import History from './services/historyservice.js';
import Bus from './util/eventbus.js';
import {EVENT} from './enum.js';

export function colorMixer({el,button,emit,view,ranges}){
 const dlg=el(document.body,'dialog','iv mixer');
 const css=c=>'rgb('+c.slice(0,3).join(',')+')';
 let owner,resume,hiddenRevision;
 const samples=new WeakMap();
 function show(arrange=false,imported){
  if(dlg.open){
   const pad=dlg.querySelector('.pad');
   if(!arrange&&!dlg.classList.contains('arrange')&&owner&&pad){
    samples.set(owner,pad.getContext('2d').getImageData(0,0,pad.width,pad.height));
   }
   if(!arrange&&!dlg.classList.contains('arrange')){
    hiddenRevision=File.getCompositeRevision();
    dlg.close();view.cancel();return;
   }
   dlg.querySelector('[title="OK"]')?.click();if(!arrange)return;
  }
  // Never reuse a palette rollback across intervening document edits.
  if(!arrange&&owner===File.getCurrentFile()&&hiddenRevision===File.getCompositeRevision()&&resume){
   samples.delete(owner);resume();return;
  }
  hiddenRevision=resume=undefined;
  owner=File.getCurrentFile();
  dlg.replaceChildren();dlg.classList.toggle('arrange',arrange);
  el(dlg,'h2','',arrange?'Arrange Palette':'Color Mixer');
  const panel=el(dlg,'div','mix'),controls=el(panel,'div','mixcontrols'),preview=el(controls,'div','preview');
  const pad=el(panel,'canvas','pad');pad.width=100;pad.height=60;
  const grid=el(dlg,'div','mixgrid'),commands=el(dlg,'div','commands');
  const original=structuredClone(P.get()),palette=structuredClone(original),stack=[];
  const startFG=P.getDrawColorIndex(),startBG=P.getBackColorIndex(),startColors=[P.getDrawColor(),P.getBackgroundColor()];
  let back=P.getBackColorIndex(),picked,customBack;
  let index=Math.max(0,Math.min(palette.length-1,P.getDrawColorIndex())),action,hsv=false,bits=owner.classic?.format?.indexed||owner.classic?.format?.colors==='HAM6'||P.getColorDepth()===12;
  const extra=structuredClone(owner.classic?.colorSet||Array(256).fill(null)),base=palette.length;
  const ehb=P.isEHB();
  for(let i=base;i<256;i++)palette[i]=extra[i]||null;
  if(ehb)index%=32;
  if(imported&&!imported.direct)for(const [i,c] of imported)if(!ehb||i<32||i>=64)palette[i]=c;
  const inputs=[0,1,2].map(k=>{
   const label=el(controls,'label',''),name=el(label,'span',''),input=el(label,'input',''),out=el(label,'output','');
   input.type='range';input.onpointerdown=remember;input.onkeydown=remember;
   input.onchange=()=>{if(!arrange)commit(true)};
   input.oninput=()=>{
    const values=inputs.map(({input})=>+input.value);
    const rgb=hsv?Color.fromHSV(values[0]/360,values[1]/100,values[2]/100):values.map(v=>v*(bits?17:1));
    palette[index]=quantize(rgb);refresh(true);if(!arrange)previewColors();
   };
   return {name,input,out};
  });
  const quantize=c=>c.map(n=>bits?Math.round(n/17)*17:Math.round(n));
  const order=original.map((_,i)=>i);
  function remember(){stack.push(structuredClone({palette,order}));if(stack.length>50)stack.shift()}
  function refresh(sliding=false){
   if(ehb)for(let i=0;i<32;i++)palette[32+i]=palette[i].map(v=>v>>1);
   const c=palette[index]||[0,0,0],v=hsv?Color.toHSV(c,true):c;
   preview.style.background=css(c);preview.style.color=c[0]*.3+c[1]*.6+c[2]*.1>130?'black':'white';
   preview.textContent=action?action+' '+index+' TO':'# '+index;
   inputs.forEach(({name,input,out},k)=>{
    name.textContent=(hsv?'HSV':'RGB')[k];input.setAttribute('aria-label',name.textContent);
    input.max=hsv?(k?100:360):bits?15:255;
    if(!sliding)input.value=Math.round(v[k]/(!hsv&&bits?17:1));
    out.textContent=input.value;
   });
   [...grid.children].forEach((b,i)=>{
    b.classList.toggle('selected',i===index);
    b.style.background=palette[i]?css(palette[i]):"repeating-linear-gradient(45deg,#999 0 2px,#bbb 2px 4px)";
   });

  }
  let layers=[];
  function cleanup(){layers.forEach(c=>c.remove());layers=[]}

  function previewColors(){
   if(owner!==File.getCurrentFile())return;
   const src=File.getCanvas(),im=src.getContext('2d').getImageData(0,0,src.width,src.height);
   const d=im.data,rows=File.classicIndices(),pal=P.get(),byRGB=new Map(pal.map((c,i)=>[c.slice(0,3).join(),i]));
   for(let i=0;i<d.length;i+=4){
    if(!d[i+3])continue;
    const rgb=d.subarray(i,i+3).join(),hint=rows?.[Math.floor(i/4/im.width)]?.[i/4%im.width];
    const id=pal[hint]?.slice(0,3).join()===rgb?hint:byRGB.get(rgb);
    if(palette[id])d.set(palette[id].slice(0,3),i);
   }
   if(!layers.length)layers=Array.from(document.querySelectorAll('.maincanvas'),c=>{
    const layer=el(c.parentNode,'canvas','ivPreview');layer.width=c.width;layer.height=c.height;return layer;
   });
   layers.forEach(layer=>layer.getContext('2d').putImageData(im,0,0));
  }
  function choose(i,right){
   if(arrange||!palette[i])return;
   if(i<base){if(right)P.setBackIndex(i);else P.setColorIndex(i)}
   else if(owner.classic?.format?.colors==='HAM6')P.setColor(palette[i],right,true);
  }
  function select(i){
   const edit=action;
   if(action){
    if(!palette[index]||action==='Spread'&&!palette[i]||action==='Ex'&&index<base&&!palette[i])return;
    if(action==='Move'&&(index<base)!==(i<base)){action='Copy'}
    remember();
    if(action==='Move'&&ehb&&index<base){
     const a=index+32,b=i+32;order.splice(b,0,order.splice(a,1)[0]);
    }
    if(action==='Move'){
     palette.splice(i,0,palette.splice(index,1)[0]);if(i<base)order.splice(i,0,order.splice(index,1)[0]);
    }
    if(action==='Delete')for(let k=Math.min(index,i);k<=Math.max(index,i);k++)if(!ehb||k<32||k>=64)palette[k]=k<base?[0,0,0]:null;
    if(action==='Copy')palette[i]=palette[index].slice();
    if(action==='Ex')[palette[i],palette[index]]=[palette[index],palette[i]];
    if(action==='Spread')for(let n=Math.min(index,i)+1;n<Math.max(index,i);n++)
     palette[n]=quantize(palette[index].map((v,k)=>v+(palette[i][k]-v)*(n-index)/(i-index)));
    action=null;
   }
   grid.style.cursor='';delete grid.dataset.to;index=i;picked=null;refresh();if(!arrange&&edit)commit(true);choose(i,false);
  }
  for(let i=0;i<256;i++){
   const b=button(grid,'Index '+i,()=>select(i),()=>{if(!palette[i])return;back=i<base?i:back;customBack=i>=base?palette[i]:null;choose(i,true)});b.title=(i<base?'Base ':'Extra ')+i;b.replaceChildren();if(i===base)b.style.outline='2px solid white';b.disabled=ehb&&i>=32&&i<64;
  }
  const ctx=pad.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='white';ctx.fillRect(0,0,100,60);
  if(!arrange&&samples.has(owner)){ctx.putImageData(samples.get(owner),0,0);samples.delete(owner)}
  const rowStep=()=>grid.children[32].offsetTop-grid.children[0].offsetTop;
  let picking=false;
  grid.onwheel=e=>{if(e.shiftKey){e.preventDefault();grid.scrollBy(0,Math.sign(e.deltaY||e.deltaX)*grid.clientHeight)}};
  pad.onpointerdown=e=>{
   if(action==='Copy'&&palette[index]){
    ctx.save();ctx.globalAlpha=1;ctx.fillStyle=css(palette[index]);ctx.fillRect(0,0,100,60);ctx.restore();
    action=null;refresh();return;
   }
   if(picking){
    remember();palette[e.button===2?back:index]=quantize([...ctx.getImageData(Math.floor(e.offsetX*100/pad.clientWidth),Math.floor(e.offsetY*60/pad.clientHeight),1,1).data].slice(0,3));
    picking=false;view.cancel();pad.style.cursor='crosshair';refresh();return;
   }
   pad.setPointerCapture(e.pointerId);paint(e);
  };
  pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))paint(e)};
  function paint(e){
   ctx.fillStyle=css(palette[index]||[0,0,0]);ctx.globalAlpha=.32;
   const mask=Brush.mask(),stamp=document.createElement('canvas');
   stamp.width=mask.width;stamp.height=mask.height;
   const pen=stamp.getContext('2d');pen.drawImage(mask,0,0);pen.globalCompositeOperation='source-in';
   pen.fillStyle=ctx.fillStyle;pen.fillRect(0,0,mask.width,mask.height);
   ctx.drawImage(stamp,Math.floor(e.offsetX*100/pad.clientWidth-mask.width/2),Math.floor(e.offsetY*60/pad.clientHeight-mask.height/2));
  }
  pad.oncontextmenu=e=>e.preventDefault();
  button(commands,'RGB / HSV',()=>{hsv=!hsv;refresh()});
  button(commands,'12 / 24 bit',()=>{
   bits=!bits;

   refresh();
  });
  for(const a of ['Copy','Move','Ex','Spread','Delete'])button(commands,a,()=>{action=a;grid.style.cursor='crosshair';grid.dataset.to='TO';refresh()});
  const pick=button(commands,'Pick',()=>{picking=!arrange;action=null;pad.style.cursor='copy';view.place(pickImage)});
  dlg.pickColor=()=>{if(!arrange)pick.click()};
  function pickImage({x,y},right){
   picking=false;pad.style.cursor='crosshair';
   const rgb=File.getCanvas().getContext('2d').getImageData(x,y,1,1).data.slice(0,3);
   const hint=File.classicIndices()?.[y]?.[x],matches=c=>c&&rgb.every((v,i)=>v===c[i]);
   const i=matches(palette[hint])?hint:palette.slice(0,base).findIndex(matches);
   if(i<0){
    if(owner.classic?.format?.colors!=='HAM6')return;
    if(right)customBack=Array.from(rgb);
    else{index=picked=256;palette[index]=Array.from(rgb)}
    P.setColor(Array.from(rgb),right,true);refresh();return;
   }
   choose(i,right);if(right){back=i;customBack=null}else{picked=i;index=i}
   refresh();grid.children[i].scrollIntoView({block:'nearest'});
  }
  resume=()=>{
   view.mixerPick=(!arrange&&!imported)?pickImage:null;
   dlg.addEventListener('close',()=>{
    if(dlg.open)return;
    cleanup();if(view.mixerPick===pickImage)view.mixerPick=null;
   },{once:true});
   dlg.show();
  };

  button(commands,'Undo',()=>{if(stack.length){const saved=stack.pop();Object.assign(palette,saved.palette);Object.assign(order,saved.order)}action=null;refresh();if(!arrange)commit(true)});
  function restore(){Object.assign(palette,structuredClone(original),extra.slice(base).reduce((o,c,i)=>({...o,[i+base]:c}),{}));order.forEach((_,i)=>order[i]=i);refresh()}
  button(commands,'Revert',()=>{remember();restore();if(!arrange)commit(true)});
  if(!arrange){
   for(const n of [-1,1])button(commands,n<0?'Up':'Down',()=>{}).onclick=e=>{
    if(e.shiftKey)grid.scrollTop=n<0?0:grid.scrollHeight;
    else grid.scrollBy(0,n*rowStep());
   };
  }
  const close=()=>{owner=null;dlg.close();view.cancel()};
  let rollback;
  const priorPalette=structuredClone(owner.classic?.previousPalette);
  const commit=(live=false)=>{
   cleanup();
   if(owner!==File.getCurrentFile()){close();return}
   rollback?.();rollback=null;
   // The layer stores RGBA. Resolve all old indices before exchanging two entries.
   const old=structuredClone(P.get()),edits=new Map();
   const output=imported?.direct||palette.slice(0,base);
   const remap=order.map((_,i)=>Math.min(order.indexOf(i),output.length-1)),lookup=new Map();
   old.forEach((c,i)=>{const key=c.slice(0,3).join();if(!lookup.has(key))lookup.set(key,i)});
   function visit(fn){
    function walk(layer,x,y){
     if(layer.locked)return;
     x+=layer.x||0;y+=layer.y||0;
     if(layer.layers){for(const child of layer.layers)walk(child,x,y);return}
     if(!layer.vector)fn(layer,Math.round(x),Math.round(y));
    }
    for(const track of File.getTracks())if(!track.locked&&!track.mask)
     for(const key of track.keys)for(const layer of key.cel?.layers||[])walk(layer,0,0);
   }
   visit((layer,dx,dy)=>{
    const ctx=layer.getContext(),{width,height}=ctx.canvas,bytes=ctx.getImageData(0,0,width,height).data;
    const prior=File.classicIndices(layer),next=prior?.slice()||[],changes=[];
    for(let y=0;y<height;y++){
     const row=Array.from(prior?.[y+dy]||[]);
     for(let x=0;x<width;x++){
      const j=4*(y*width+x);if(!bytes[j+3])continue;
      const key=bytes.subarray(j,j+3).join(),hint=row[x+dx];
      const i=old[hint]?.slice(0,3).join()===key?hint:lookup.get(key);
      if(i===undefined)continue;
      const target=remap[i];
      if(x+dx>=0&&x+dx<owner.width)row[x+dx]=target;
      if(output[target]?.slice(0,3).join()!==key)changes.push(j,i,target);
     }
     if(y+dy>=0&&y+dy<owner.height)next[y+dy]=row;
    }
    edits.set(layer.id,{prior,next,changes});
   });
   const spare=owner.classic?.spare;
   const bgBefore=owner.classic?.background,bgAfter=backgroundColors(bgBefore,old,output,remap);
   const indexedSpare=spare&&owner.classic.paletteMode==='shared'&&remap.some((n,i)=>n!==i);
   let reordered;
   if(indexedSpare){
    reordered=structuredClone(spare);
    const moveRows=rows=>rows?.forEach(row=>row?.forEach((n,i)=>row[i]=remap[n]??n));
    moveRows(reordered.indices);moveRows(reordered.rows);
    Object.values(reordered.maps||{}).forEach(moveRows);
    const saved=reordered.palette;
    reordered.palette=order.map(i=>saved[i]);
    if(reordered.local?.background)reordered.local.background=backgroundColors(reordered.local.background,saved,reordered.palette,remap);
    reordered.fg=remap[spare.fg]??spare.fg;reordered.bg=remap[spare.bg]??spare.bg;
   }
   const apply=(colors,fg,bg,direction,set,ranges,front,rear)=>()=>{
    if(ranges){File.getCurrentFile().colorRange=structuredClone(ranges);Bus.trigger(EVENT.colorRangesChanged)}
    visit(layer=>{
     const record=edits.get(layer.id);if(!record)return;
     const {changes,prior,next}=record;
     File.setClassicIndices(direction===1?prior:next,layer);
     if(!changes.length)return;
     const ctx=layer.getContext(),{width,height}=ctx.canvas,image=ctx.getImageData(0,0,width,height);
     for(let k=0;k<changes.length;k+=3)image.data.set(colors[changes[k+direction]].slice(0,3),changes[k]);
     ctx.putImageData(image,0,0);layer.update();
    });
    const meta=File.getCurrentFile().classic??={version:2};
    if(bgBefore)meta.background=direction===1?bgBefore:bgAfter;
    if(indexedSpare)meta.spare=direction===1?spare:reordered;
    meta.colorSet=structuredClone(set);meta.previousPalette=structuredClone(P.get());
    P.set(structuredClone(colors));P.setColorIndex(Math.max(0,Math.min(fg,colors.length-1)));P.setBackIndex(Math.max(0,Math.min(bg,colors.length-1)));
    if(front)P.setColor(front,false,true);
    if(rear)P.setColor(rear,true,true);
    Bus.trigger(EVENT.layerContentChanged,{commit:true});Bus.trigger(EVENT.paletteChanged);
   };
   const before=apply(old,startFG,startBG,1,structuredClone(owner.classic?.colorSet||[]),structuredClone(P.getColorRanges()||[]),
    startFG<0?Color.fromString(startColors[0]):null,startBG<0?Color.fromString(startColors[1]):null);
   const after=apply(output,index<base?index:P.getDrawColorIndex(),remap[back]??0,2,palette.slice(0,256).map((c,i)=>i<base?null:c),imported?.ranges,index>=base&&owner.classic?.format?.colors==='HAM6'?palette[index]:null,customBack);
   const undo=()=>{before();File.getCurrentFile().classic.previousPalette=structuredClone(priorPalette)};
   after();
   if(live===true)rollback=undo;
   else{History.add(EVENT.paletteHistory,undo,after);File.autoSave();close()}
  };
  if(imported?.direct)return commit();
  const changed=()=>JSON.stringify(palette.slice(0,base))!==JSON.stringify(P.get())||palette.slice(base,256).some((c,i)=>JSON.stringify(c)!==JSON.stringify(owner.classic?.colorSet?.[i+base]??null));
  button(commands,'OK',()=>{if(arrange||rollback||changed())commit();else close()});
  button(commands,'Cancel',()=>{
   if(!arrange&&owner===File.getCurrentFile()){
    rollback?.();rollback=null;
    startFG<0?P.setColor(Color.fromString(startColors[0]),false,true):P.setColorIndex(startFG);
    startBG<0?P.setColor(Color.fromString(startColors[1]),true,true):P.setBackIndex(startBG);
   }
   close();
  });
  button(commands,'Ranges',()=>{if(rollback)commit();else close();ranges()});
  if(arrange){
   panel.style.display='none';
   for(const n of [-1,1])button(commands,n<0?'Up':'Down',()=>{}).onclick=e=>grid.scrollBy(0,n*rowStep()*(e.shiftKey?4:1));
   for(const b of commands.children)if(['RGB / HSV','12 / 24 bit'].includes(b.textContent))b.hidden=true;
  }
  refresh();resume();
  grid.children[index].scrollIntoView({block:'nearest'});
 }
 show.applyPalette=(colors,ranges)=>show(true,{direct:structuredClone(colors),ranges});
 show.dismiss=()=>{if(dlg.open)dlg.querySelector('[title="Cancel"]')?.click();dlg.close();owner=null};
 show.open=()=>dlg.open;
 return show;
}
