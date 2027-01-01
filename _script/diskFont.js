// Parse Amiga LoadSeg code/data hunks. Never execute its entry point.
export function diskFont(buffer){
 const file=new DataView(buffer);
 const fail=()=>{throw Error('Choose the numeric Amiga font size file, not the .font index')};
 let p=0;
 const next=()=>{p+=4;return file.getUint32(p-4)};
 if(next()!==1011)fail();
 for(let n=next();n;n=next())p+=4*n;
 const count=next(),first=next(),last=next();
 if(!count||last<first||last-first>=Math.min(count,256))fail();
 const sizes=[],offsets=[];
 let total=0;
 for(let i=first;i<=last;i++){
  offsets.push(total);
  const size=(next()&0x3fffffff)*4;
  total+=size;if(total>16*1024*1024)fail();
  sizes.push(size);
 }
 // Flatten segments in memory and apply only documented absolute RELOC32 references.
 const flat=new Uint8Array(total),view=new DataView(flat.buffer),size=total;
 for(let i=0;i<sizes.length;i++){
  const type=next()&0x3fffffff;
  if(![1001,1002,1003].includes(type)||(!i&&type===1003))fail();
  const length=next()*4;
  if(length>sizes[i])fail();
  if(type!==1003){flat.set(new Uint8Array(buffer,p,length),offsets[i]);p+=length}
  if(sizes.length===1)break;
  for(let tag=next();tag!==1010;tag=next()){
   if(tag===1009){const words=next();p+=words*4;continue}
   if(tag===1008){for(let words=next();words;words=next())p+=words*4+4;continue}
   if(tag!==1004)fail();
   for(let n=next();n;n=next()){
    const target=next()-first;
    if(target<0||target>=sizes.length)fail();
    while(n--){
     const off=next();
     if(off+4>length)fail();
     const at=offsets[i]+off,ptr=view.getUint32(at);
     if(ptr>=sizes[target])fail();
     view.setUint32(at,ptr+offsets[target]);
    }
   }
  }
 }
 const byte=i=>view.getUint8(i),word=i=>view.getUint16(i),ptr=i=>view.getUint32(i);
 // Four bytes of return code, then DiskFontHeader and embedded TextFont.
 if(word(18)!==0x0f80)fail();
 const tf=58,height=word(tf+20),base=word(tf+26),width=word(tf+24);
 const low=byte(tf+32),high=byte(tf+33),stride=word(tf+38);
 const loc=ptr(tf+40),space=ptr(tf+44),kern=ptr(tf+48);
 if(!height||height>256||!stride||low>high||!loc||base>=height)fail();
 const color=!!(byte(tf+22)&64),depth=color?byte(tf+54):1;
 if(!depth||depth>8)fail();
 const planes=Array.from({length:depth},(_,i)=>ptr(color?tf+64+i*4:tf+34));
 if(planes.some(off=>off+height*stride>size))fail();
 const table=color&&ptr(tf+60),palette=[];
 if(table){
  const start=ptr(table+4);
  for(let k=0;k<Math.min(1<<depth,word(table+2));k++){
   const c=word(start+2*k);palette.push('rgb('+[8,4,0].map(n=>((c>>n)&15)*17)+')');
  }
 }
 const glyphs=Array.from({length:high-low+2},(_,k)=>{
  const offset=word(loc+k*4),length=word(loc+k*4+2);
  if(offset+length>8*stride||length>512)fail();
  return {offset,length,advance:space?view.getInt16(space+k*2):width,kern:kern?view.getInt16(kern+k*2):0};
 });
 function draw(ctx,text,x,y,style){
  const scale=Number(style.size)/height,ink=ctx?.fillStyle;
  let pen=0;
  for(const ch of text){
   const id=ch.charCodeAt(0),g=glyphs[id>=low&&id<=high?id-low:glyphs.length-1];
   pen+=g.kern;
   if(ctx)for(let row=0;row<height;row++)for(let col=0;col<g.length;col++){
    const bit=g.offset+col;
    let index=0;
    for(let k=0;k<depth;k++)if(byte(planes[k]+row*stride+(bit>>3))&(128>>(bit%8)))index|=1<<k;
    if(!index)continue;
    ctx.fillStyle=palette[index]||ink;
    const dx=pen+col+(style.Italic==='On'?Math.floor((height-row)/4):0);
    const a=Math.round(dx*scale),b=Math.round((row-base)*scale);
    ctx.fillRect(x+a,y+b,Math.round((dx+1)*scale)-a+Number(style.Bold==='On'),Math.round((row+1-base)*scale)-b);
   }
   pen+=g.advance;
  }
  if(ctx){ctx.fillStyle=ink;if(style.Underline==='On')ctx.fillRect(x,y+1,Math.round(pen*scale),1)}
  return Math.round(pen*scale);
 }
 return {height,draw};
}
