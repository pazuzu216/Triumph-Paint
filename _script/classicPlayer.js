import File from './image.js';
import Palette from './ui/palette.js';
import Detector from './fileformats/detect.js';
import {rotated} from './ranges.js';

function script(text,files){
 return text.split(/\r?\n/).map(line=>line.trim()).filter(line=>line&&!line.startsWith(';')).map(line=>{
  const match=/^(?:"([^"]+)"|(\S+))(?:\s+(\d+)(?:\s+(loops))?)?$/i.exec(line);
  if(!match)throw Error('Invalid playlist line '+line);
  const name=(match[1]||match[2]).split(/[\\/:]/).pop();
  const hits=files.filter(f=>f.name.toLowerCase()===name.toLowerCase());
  if(hits.length!==1)throw Error('Choose exactly one file named '+name);
  return {file:hits[0],amount:Number(match[3])||1,unit:match[4]?'Loops':match[3]?'Seconds':'Wait'};
 });
}
export function player({dialog,el,button}){
 const box=dialog('Animation Player');
 box.style.cssText='position:fixed;inset:0;margin:0;border:0;padding:0;max-width:none;max-height:none;width:100vw;height:100dvh;background:black;display:flex;flex-direction:column';
 box.replaceChildren();
 const bar=el(box,'div',''),canvas=el(box,'canvas',''),ctx=canvas.getContext('2d');
 bar.style.cssText='background:var(--paper);padding:3px;display:flex;flex-wrap:wrap;align-items:center;gap:3px';
 canvas.style.cssText='display:block;flex:1;min-height:0;width:100%;object-fit:contain;image-rendering:pixelated';
 button(bar,'Animate',()=>{box.append(popup);popup.style.display='flex'});
 const list=el(bar,'select',''),amount=el(bar,'input',''),unit=el(bar,'select','');
 list.setAttribute('aria-label','Playlist');list.style.maxWidth='27vw';
 amount.type='number';amount.min=1;amount.style.width='4em';amount.setAttribute('aria-label','Duration');
 unit.setAttribute('aria-label','Advance');for(const v of ['Loops','Seconds','Wait'])el(unit,'option','',v);
 let queue=[{unit:'Wait',amount:1}],item,frames=[],ticks=[],pal=[],ranges=[],frame=0,dir=1,mode='Loop',speed=1,loops=0,elapsed=0,acc=0,last=0,request,serial=0,cycle=false,phase='';
 const stop=()=>{cancelAnimationFrame(request);request=0};
 const message=el(bar,'span','');
 function paint(){
  const src=frames[frame];if(!src)return;
  const shifted=new Map();let stamp='';
  if(cycle)for(const r of ranges){
   if(!r.active||!r.fps)continue;
   const index=Math.floor(elapsed*r.fps/1000)*(r.reverse?-1:1);
   stamp+=','+index;
   for(const [id,rgb] of rotated({...r,index},pal))if(pal[id])shifted.set(pal[id].slice(0,3).join(),rgb);
  }
  if(phase===stamp+'/'+frame)return;phase=stamp+'/'+frame;
  canvas.width=src.width;canvas.height=src.height;ctx.drawImage(src,0,0);
  if(shifted.size){
   const im=ctx.getImageData(0,0,canvas.width,canvas.height),d=im.data;
   for(let i=0;i<d.length;i+=4){const c=shifted.get(d.subarray(i,i+3).join());if(c)d.set(c.slice(0,3),i)}
   ctx.putImageData(im,0,0);
  }
  message.textContent=(frame+1)+'/'+frames.length;
 }
 function advance(){
  stop();
  if(list.selectedIndex+1<queue.length){list.selectedIndex++;load()}
 }
 function tick(now){
  const dt=Math.min(1000,now-last);last=now;elapsed+=dt;acc+=dt*speed;
  if(item.unit==='Seconds'&&elapsed>=item.amount*1000)return advance();
  while(acc>=ticks[frame]){
   acc-=ticks[frame];
   if(frame+dir>=frames.length||frame+dir<0){
    if(mode==='Once'){paint();stop();return}
    if(mode==='Ping pong'&&frames.length>1){dir*=-1;if(dir>0)loops++}
    else loops++;
    if(item.unit==='Loops'&&loops>=item.amount)return advance();
   }
   frame=(frame+dir+frames.length)%frames.length;
  }
  paint();request=requestAnimationFrame(tick);
 }
 function play(next='Loop'){
  if(!frames.length)return;
  stop();mode=next;loops=elapsed=acc=0;last=performance.now();
  if(next==='Once'||frame===(dir===1?frames.length-1:0))frame=dir===1?0:frames.length-1;
  phase='';paint();canvas.focus();request=requestAnimationFrame(tick);
 }
 canvas.tabIndex=0;
 async function load(replacement){
  const replacing=Array.isArray(replacement);
  const entry=replacing?replacement[0]:queue[list.selectedIndex];
  const id=++serial;
  stop();
  try{
   const f=entry.file;
   if(f){
    const data=await Detector.detect(await f.arrayBuffer(),f.name);
    const images=[].concat(data?.image||await createImageBitmap(f));
    if(id!==serial||!box.open)return;
    const meta=data?.data||{};
    frames=images;ticks=frames.map((_,i)=>1000*(meta.frames?.[i]?.animHeader?.relTime/60||1/(meta.animFps||30)));
    pal=meta.palette||[];ranges=meta.colourRange||[];
   }else{
    frames=File.getBakedFrames();pal=Palette.get();ranges=Palette.getColorRanges()||[];
    ticks=frames.map((_,i)=>1000*(File.getCurrentFile().timeline.frameTicks?.[i]/60||1/File.getFps()));
   }
   if(replacing){
    queue=replacement;
    list.replaceChildren();for(const q of queue)el(list,'option','',q.file?.name||'Current project');
   }
   item=entry;list.selectedIndex=queue.indexOf(item);
   amount.value=item.amount;unit.value=item.unit;amount.disabled=item.unit==='Wait';
   frame=0;dir=speed=1;play();
  }catch(e){if(id===serial){list.selectedIndex=queue.indexOf(item);message.textContent='Cannot play file. '+e.message}}
 }
 function populate(){
  list.replaceChildren();for(const entry of queue)el(list,'option','',entry.file?.name||'Current project');
  list.selectedIndex=0;load();
 }
 list.onchange=load;amount.onchange=()=>{item.amount=Math.max(1,Math.floor(+amount.value)||1);amount.value=item.amount};
 unit.onchange=()=>{item.unit=unit.value;amount.disabled=item.unit==='Wait'};
 button(bar,'Load',()=>{
  const input=document.createElement('input');input.type='file';input.multiple=true;
  input.onchange=async()=>{
   const files=[...input.files],txt=files.find(f=>/\.(txt|script)$/i.test(f.name));
   try{
    const items=txt?script(await txt.text(),files):files.map(file=>({file,amount:/\.anim$/i.test(file.name)?1:5,unit:/\.anim$/i.test(file.name)?(files.length===1?'Wait':'Loops'):'Seconds'}));
    if(!items.length)throw Error('Empty playlist');
    if(box.open&&canvas.isConnected)await load(items)
   }catch(e){message.textContent=e.message}
  };input.click();
 });
 button(bar,'Play',()=>play());button(bar,'Stop',stop);
 button(bar,'About',()=>alert('Triumph Paint • Animation Player 1.0 RC2\n1 / 2 step · 4 loop · 5 once · 6 ping pong\nR reverse · Tab cycle · Arrows speed · Esc stop'));
 button(bar,'Quit',()=>box.close());
 canvas.onclick=()=>queue.length>1?advance():request?stop():play();
 const popup=document.createElement('div');popup.className='animateMenu';
 popup.style.cssText='position:absolute;top:0;left:0;display:none;flex-direction:column;background:var(--paper);border:2px solid black';
 el(popup,'strong','','Animate');
 for(const label of ['Load','Play','About','Quit'])button(popup,label,()=>{popup.remove();bar.querySelector('[title="'+label+'"]').click()});
 box.onpointerdown=e=>{if(!popup.contains(e.target))popup.remove()};
 box.oncontextmenu=e=>{e.preventDefault();if(e.clientX<innerWidth/3&&e.clientY<innerHeight/3){box.append(popup);popup.style.display='flex'}else bar.style.display=bar.style.display==='none'?'flex':'none'};
 box.onkeydown=e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
  if(e.target.matches('input,select')&&e.key!=='Escape')return;
  const k=e.key.toLowerCase();
  if(k==='escape'){if(request)stop();else box.close()}
  else if(k===' ')canvas.click();
  else if(k==='tab'){cycle=!cycle;phase='';paint()}
  else if(k==='r')dir*=-1;
  else if(k==='1'||k==='2'){stop();if(frames.length){frame=(frame+frames.length+(k==='1'?-1:1))%frames.length;paint()}}
  else if(['4','5','6'].includes(k))play(['Loop','Once','Ping pong'][+k-4]);
  else if(k==='arrowleft'||k==='arrowright')speed=Math.max(1/60,Math.min(Math.min(...ticks)*.06,speed*(k==='arrowleft'?.8:1.25)));
  else return;
  e.preventDefault();e.stopPropagation();
 };
 box.addEventListener('close',()=>{serial++;stop();if(!box.open){box.onkeydown=box.onpointerdown=box.oncontextmenu=null;box.replaceChildren()}},{once:true});
 populate();
}
