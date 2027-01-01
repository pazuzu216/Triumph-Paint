// Keep real text nodes for selection and accessible names. The canvas is only ink.
export async function bitmapHeader(header){
 await document.fonts.load('8px IV','Triumph Paint æøåÆØÅ');
 const atlas=document.createElement('canvas');
 const chars=Array.from({length:224},(_,i)=>String.fromCharCode(i+32));
 atlas.width=chars.length*8;atlas.height=8;
 const ink=atlas.getContext('2d',{willReadFrequently:true});
 ink.font='8px IV';ink.textBaseline='alphabetic';
 chars.forEach((c,i)=>ink.fillText(c,i*8,7,8));
 const bits=ink.getImageData(0,0,atlas.width,8);
 for(let i=3;i<bits.data.length;i+=4)bits.data[i]=bits.data[i]>=128?255:0;
 ink.putImageData(bits,0,0);
 // Five-bit rows for the small readout, where font hinting can merge stems.
 const glyphs={
  A:[14,17,17,31,17,17,17],D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
  G:[14,17,16,23,17,17,14],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],J:[7,2,2,2,2,18,12],
  K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
  Q:[14,17,17,17,21,18,13],U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],
  X:[17,17,10,4,10,17,17],Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
  b:[16,16,30,17,17,17,30],f:[6,9,8,30,8,8,8],g:[0,0,15,17,17,15,1,14],j:[2,0,6,2,2,2,18,12],
  k:[16,16,18,20,24,20,18],q:[0,0,15,17,17,15,1,1],s:[0,0,15,16,14,1,30],v:[0,0,17,17,17,10,4],
  w:[0,0,17,17,21,21,10],x:[0,0,17,10,4,10,17],z:[0,0,31,2,4,8,31],'/':[1,1,2,4,8,16,16],'-':[0,0,0,14,0,0,0],
  T:[31,21,4,4,4,4,14],P:[30,17,17,30,16,16,16],M:[17,27,21,21,17,17,17],
  C:[14,17,16,16,16,17,14],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],B:[30,17,17,30,17,17,30],
  a:[0,0,14,1,15,17,15],c:[0,0,15,16,16,16,15],d:[1,1,15,17,17,17,15],e:[0,0,14,17,31,16,15],
  h:[16,16,30,17,17,17,17],i:[4,0,12,4,4,4,14],l:[12,4,4,4,4,4,14],m:[0,0,26,21,21,21,21],
  n:[0,0,30,17,17,17,17],o:[0,0,14,17,17,17,14],p:[0,0,30,17,17,30,16,16],
  r:[0,0,22,25,16,16,16],t:[8,8,30,8,8,9,6],u:[0,0,17,17,17,19,13],y:[0,0,17,17,17,15,1,14],
  '.':[0,0,0,0,0,6,6],0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],3:[30,1,1,14,1,1,30],
  4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],
  8:[14,17,17,14,17,17,14],9:[14,17,17,15,1,1,14],',':[0,0,0,0,0,6,4,8],'#':[10,10,31,10,31,10,10]
 };
 for(const [c,rows] of Object.entries(glyphs)){
  const left=chars.indexOf(c)*8;
  ink.clearRect(left,0,8,8);
  rows.forEach((row,y)=>{for(let x=0;x<5;x++)if(row&(16>>x))ink.fillRect(left+x,y,1,1)});
 }
 // Keep text selectable and accessible under the one-bit ink.
 const cache=new Map();
 function label(node){
  if(!node.matches?.('header.iv nav button,dialog.iv h2,dialog.iv button,dialog.iv label.field'))return;
  const text=node.firstChild;
  if(text?.nodeType!==3||!text.data.trim())return;
  const value=text.data;
  if(!cache.has(value)){
   const pad=document.createElement('canvas');pad.width=value.length*6;pad.height=9;
   const d=pad.getContext('2d');d.font='8px IV';
   for(let i=0;i<value.length;i++)d.drawImage(atlas,chars.indexOf(value[i])*8,0,6,8,i*6,0,6,8);
   const bits=d.getImageData(0,0,pad.width,9);
   for(let i=3;i<bits.data.length;i+=4)bits.data[i]=bits.data[i]>92?255:0;
   d.putImageData(bits,0,0);cache.set(value,'url('+pad.toDataURL()+')');
  }
  const span=document.createElement('span');span.className='ivInk';
  span.style.setProperty('--ink',cache.get(value));text.replaceWith(span);span.append(text);
 }
 const scan=n=>{label(n);n.querySelectorAll?.('button,h2,label.field').forEach(label)};
 scan(header);document.querySelectorAll('dialog.iv').forEach(scan);
 new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1&&!n.matches('.ivInk'))scan(n)}).observe(document.body,{childList:true,subtree:true});
 const render=node=>{
  const label=node.textContent;
  if(!label||[...label].some(c=>!chars.includes(c)))return;
  const canvas=document.createElement('canvas');
  canvas.width=label.length*6;canvas.height=8;
  canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');
  for(let i=0;i<label.length;i++)ctx.drawImage(atlas,chars.indexOf(label[i])*8,0,6,8,i*6,0,6,8);
  ctx.globalCompositeOperation='source-in';
  ctx.fillStyle=getComputedStyle(header).color;ctx.fillRect(0,0,canvas.width,8);
  node.classList.add('bitmap');
  node.style.width='calc('+canvas.width+' * var(--u))';
  node.append(canvas);
 };
 new MutationObserver(()=>{for(const node of nodes)renderInk(node)}).observe(document.body,{attributes:true,attributeFilter:['style']});
 function renderInk(node){
  const canvas=node.querySelector('canvas');if(!canvas)return;
  const ctx=canvas.getContext('2d');ctx.fillStyle=getComputedStyle(header).color;ctx.fillRect(0,0,canvas.width,8);
 }
 const nodes=[...header.querySelectorAll('strong,.mode,.ivVersion')];
 const observer=new MutationObserver(records=>{
  for(const node of new Set(records.map(r=>r.target)))if(!node.children.length)render(node);
 });
 for(const n of nodes){render(n);observer.observe(n,{childList:true})}
}
