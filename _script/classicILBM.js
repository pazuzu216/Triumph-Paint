// ILBM scanlines are padded to words, including the optional mask plane.
const ascii=s=>Array.from(s,c=>c.charCodeAt(0));
const word=x=>[x>>8&255,x&255],long=x=>[...word(x>>>16),...word(x)];
function chunk(id,data){
 return new Uint8Array([...ascii(id),...long(data.length),...data,...(data.length%2?[0]:[])]);
}
function form(parts){
 const length=parts.reduce((n,p)=>n+p.length,4);
 const bytes=new Uint8Array(length+8);
 bytes.set([...ascii('FORM'),...long(length),...ascii('ILBM')]);
 let pos=12;
 for(const part of parts){bytes.set(part,pos);pos+=part.length}
 return bytes;
}
function cycleChunk(r){
 const rate=word(Math.round((r.fps||0)*16384/60)),flags=word(+!!r.active+2*!!r.reverse);
 if(!r.stops?.length)return chunk('CRNG',[0,0,...rate,...flags,r.low,r.high]);
 const rgb=[],ids=[];
 r.stops.forEach((p,i)=>p.rgb?rgb.push(i,...p.rgb.slice(0,3)):ids.push(i,p.index));
 return chunk('DRNG',[0,r.stops.length-1,...rate,...flags,rgb.length/4,ids.length/2,...rgb,...ids]);
}
function readCycle(tag,view){
 const flags=view.getUint16(4),r={fps:view.getUint16(2)*60/16384,active:!!(flags&1),reverse:!!(flags&2)};
 const b=i=>view.getUint8(i);
 if(tag==='CRNG')return {...r,low:b(6),high:b(7)};
 const stops=[],at=i=>100*(b(i)-b(0))/Math.max(1,b(1)-b(0));
 let pos=8;
 for(let i=0;i<b(6);i++,pos+=4)stops.push({at:at(pos),rgb:[b(pos+1),b(pos+2),b(pos+3)]});
 const ids=[];
 for(let i=0;i<b(7);i++,pos+=2){ids.push(b(pos+1));stops.push({at:at(pos),index:b(pos+1)})}
 if(ids.length)return {...r,stops:stops.sort((a,b)=>a.at-b.at),low:Math.min(...ids),high:Math.max(...ids)};
}
const cmap=palette=>chunk('CMAP',palette.flatMap(c=>c.slice(0,3)));
// IV color sets store a zero-sized bitmap and a CMAP. OCS colors
// occupy the upper nibble. AGA sets may use all eight bits.
export function setFile(colors,camg=0x11000,aga=false){
 if(!colors.length||colors.length>256)throw Error('Expected 1 to 256 colors');
 const palette=aga?colors:colors.map(c=>c.map(n=>Math.round(n/17)<<4));
 return form([chunk('BMHD',new Uint8Array(20)),cmap(palette),chunk('CAMG',long(camg))]);
}
function packRow(bytes,output){
 let pos=0;
 const run=i=>{
  let n=1;
  while(n<128&&i+n<bytes.length&&bytes[i+n]===bytes[i])n++;
  return n;
 };
 while(pos<bytes.length){
  const n=run(pos);
  if(n>=2){output.push(257-n,bytes[pos]);pos+=n;continue}
  const first=pos++;
  while(pos<bytes.length&&pos-first<128&&run(pos)<3)pos++;
  output.push(pos-first-1,...bytes.subarray(first,pos));
 }
}
// IV .msk stores no image planes. A cleared mask bit protects a pixel.
export function maskFile({width,height,bytes,invert},camg=0x4000){
 const bits=atob(bytes),row=new Uint8Array(Math.ceil(width/16)*2),body=[];
 if(!width||!height||bits.length!==width*height)throw Error('Wrong stencil size');
 for(let y=0;y<height;y++){
  row.fill(0);
  for(let x=0;x<width;x++)if(!!bits.charCodeAt(y*width+x)===!!invert)row[x>>3]|=128>>(x%8);
  packRow(row,body);
 }
 const header=[...word(width),...word(height),0,0,0,0,0,1,1,0,0,0,10,11,...word(width),...word(height)];
 return form([chunk('BMHD',header),chunk('CAMG',long(camg)),chunk('BODY',body)]);
}
export function colorFile(palette){return form([cmap(palette)])}
export function brushFile({width:w,height:h,data},meta){
 const palette=meta.palette.slice(0,256).map(c=>c.slice(0,3)),indices=new Uint8Array(w*h);
 const table=new Map(palette.map((c,i)=>[c.join(),i]));
 const mask=new Uint8Array(indices.length);
 for(let i=0;i<indices.length;i++){
  const rgb=data.subarray(i*4,i*4+3),key=rgb.join();
  if(!data[i*4+3]||key===meta.background?.slice(0,3).join())continue;
  mask[i]=1;
  if(!table.has(key)){
   if(palette.length>=256)throw Error('Brush needs more than 256 colors');
   table.set(key,palette.length);palette.push([...rgb]);
  }
  const hint=meta.indexRows?.[Math.floor(i/w)]?.[i%w];
  indices[i]=palette[hint]?.join()===key?hint:table.get(key);
 }
 const planes=Math.max(1,Math.ceil(Math.log2(palette.length))),stride=Math.ceil(w/16)*2;
 const body=new Uint8Array(stride*h*(planes+1));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;
  for(let p=0;p<=planes;p++)if(p===planes?mask[i]:indices[i]&(1<<p))
   body[(y*(planes+1)+p)*stride+(x>>3)]|=128>>(x%8);
 }
 const grab=meta.handle||{x:w>>1,y:h>>1};
 const header=[...word(w),...word(h),0,0,0,0,planes,1,0,0,0,0,1,1,...word(w),...word(h)];
 const tail=new Uint8Array(8+body.length);tail.set([...ascii('BODY'),...long(body.length)]);tail.set(body,8);
 return form([chunk('BMHD',header),cmap(palette),...(meta.ranges||[]).map(cycleChunk),chunk('GRAB',[...word(grab.x),...word(grab.y)]),tail]);
}
// A standalone stencil uses index 1 for protected pixels, independent
// of the display palette. Bake inversion into the exported plane.
export function stencilFile({width,height,bytes,invert}){
 const bits=atob(bytes),stride=Math.ceil(width/16)*2;
 if(bits.length!==width*height)throw Error('Wrong stencil size');
 const body=new Uint8Array(stride*height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  if(!!bits.charCodeAt(y*width+x)!==!!invert)body[y*stride+(x>>3)]|=128>>(x%8);
 }
 const header=[...word(width),...word(height),0,0,0,0,1,0,0,0,0,0,1,1,...word(width),...word(height)];
 const payload=new Uint8Array(8+body.length);
 payload.set([...ascii('BODY'),...long(body.length)]);payload.set(body,8);
 return form([chunk('BMHD',header),cmap([[0,0,0],[255,255,255]]),payload]);
}
export function readILBM(buffer,colorsOnly=false,stencil=false){
 const stream=new DataView(buffer),str=i=>String.fromCharCode(...new Uint8Array(buffer,i,4)),end=8+stream.getUint32(4);
 if(str(0)!=='FORM'||str(8)!=='ILBM'||end>buffer.byteLength)throw Error('Expected ILBM');
 const parts=new Map(),ranges=[];
 for(let i=12;i+8<=end;){
  const length=stream.getUint32(i+4);
  if(i+8+length>end)throw Error('Invalid chunk');
  parts.set(str(i),new DataView(buffer,i+8,length));
  if(['CRNG','DRNG'].includes(str(i))){
   const range=readCycle(str(i),parts.get(str(i)));if(range&&(range.high>range.low||range.stops?.length>1))ranges.push(range);
  }
  i+=8+length+(length&1);
 }
 const map=parts.get('CMAP'),palette=[];
 for(let i=0;map&&i+2<map.byteLength&&palette.length<256;i+=3)palette.push([0,1,2].map(k=>map.getUint8(i+k)));
 if(!palette.length&&!stencil)throw Error('Missing palette');
 if(colorsOnly){
  const bm=parts.get('BMHD');
  if(bm?.byteLength===20&&!bm.getUint32(0)&&!parts.has('BODY')){
   if(map.byteLength%3||map.byteLength>768)throw Error('Invalid color set');
   const ocs=palette.every(rgb=>rgb.every(n=>(n&15)===0));
   if(ocs)for(const rgb of palette)for(let k=0;k<3;k++)rgb[k]|=rgb[k]>>4;
   Object.defineProperties(palette,{camg:{value:parts.get('CAMG')?.getUint32(0)},aga:{value:!ocs}});
  }
  return palette;
 }
 const header=parts.get('BMHD'),body=parts.get('BODY'),grab=parts.get('GRAB');
 const width=header.getUint16(0),height=header.getUint16(2),planes=header.getUint8(8),mask=header.getUint8(9),compression=header.getUint8(10),bg=header.getUint16(12);
 if(!width||!height||width*height>16777216||(!planes&&!(stencil&&mask===1))||planes>8||mask>2||compression>1)throw Error('Unsupported brush');
 if(stencil&&planes!==1&&mask!==1)throw Error('Expected one plane or a mask');
 const data=stencil?new Uint8Array(width*height):new Uint8ClampedArray(width*height*4),stride=Math.ceil(width/16)*2,row=new Uint8Array(stride),indexRows=[];
 let pos=0;
 function unpack(){
  for(let i=0;i<stride;){
   const code=compression?body.getInt8(pos++):stride-1;
   if(compression&&code===-128)continue;
   const n=1+Math.abs(code);
   if(i+n>stride)throw Error('Invalid scanline');
   if(code<0)row.fill(body.getUint8(pos++),i,i+n);
   else for(let k=0;k<n;k++)row[i+k]=body.getUint8(pos++);
   i+=n;
  }
 }
 for(let y=0;y<height;y++){
  const ids=Array(width).fill(0);if(!stencil)indexRows.push(ids);
  for(let p=0;p<planes;p++){
   unpack();
   for(let x=0;x<width;x++)if(row[x>>3]&(128>>(x%8)))ids[x]|=1<<p;
  }
  if(mask===1)unpack();
  for(let x=0;x<width;x++){
   if(stencil){
    data[x+width*y]=mask===1?+!(row[x>>3]&(128>>(x%8))):ids[x];
    continue;
   }
   const j=4*(x+width*y);
   data.set(palette[ids[x]]||[0,0,0],j);
   data[j+3]=mask===1?row[x>>3]&(128>>(x%8))?255:0:mask===2&&ids[x]===bg?0:255;
  }
 }
 return {width,height,data,meta:{palette,ranges,indexRows,background:null,handle:grab?{x:grab.getInt16(0),y:grab.getInt16(2)}:null}};
}
