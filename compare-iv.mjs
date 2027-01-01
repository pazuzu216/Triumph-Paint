// Compare independent indexed ILBM exports, ignoring compression and chunk order.
import {crc32,deflateSync} from 'node:zlib';
import {readFileSync,writeFileSync} from 'node:fs';
import {readILBM} from './_script/classicILBM.js';
import {readPerspective} from './_script/classicPerspective.js';

function chunks(file){
 if(file.toString('ascii',0,4)!=='FORM')throw Error('Expected FORM');
 const end=file.readUInt32BE(4)+8;
 if(end>file.length)throw Error('Truncated FORM');
 const items=[];
 for(let i=12;i<end;){
  const size=file.readUInt32BE(i+4),name=file.toString('ascii',i,i+4);
  if(i+8+size>end)throw Error('Truncated '+name);
  items.push([name,file.subarray(i+(name==='FORM'?0:8),i+8+size)]);
  i+=8+size+(size&1);
 }
 return items;
}
function screen(image,camg){
 const flags=camg.readUInt32BE(0);
 image.mode=flags&0x880;
 image.screen={monitor:flags>>>16,hires:!!(flags&0x8000),lace:!!(flags&4)};
}
function bitmap(file){
 const image=readILBM(file.buffer.slice(file.byteOffset,file.byteOffset+file.length));
 const end=8+file.readUInt32BE(4);
 for(let i=12;i+8<=end;){
  const size=file.readUInt32BE(i+4),name=file.toString('ascii',i,i+4);
  if(name==='DPPV'){
   image.plane=readPerspective(file.subarray(i+8,i+8+size));
   if(!image.plane)throw Error('Invalid DPPV size');
  }
  if(name==='CAMG')screen(image,file.subarray(i+8,i+8+size));
  i+=8+size+(size&1);
 }
 const parts=Object.fromEntries(chunks(file));
 image.planes=parts.BMHD[8];image.mask=parts.BMHD[9];image.bg=parts.BMHD.readUInt16BE(12);
 image.ticks=parts.ANHD?.readUInt32BE(14);
 if(image.mode)render(image);
 return image;
}
function render(frame){
 const {width,meta,mode,planes,data}=frame;
 const bits=planes-2,mask=(1<<bits)-1;
 if(mode===0x800&&![6,8].includes(planes))throw Error('Unsupported HAM depth');
 meta.indexRows.forEach((row,y)=>{
  let rgb=meta.palette[0];
  row.forEach((id,x)=>{
   const op=id>>bits;
   if(mode===0x800&&op){
    rgb=rgb.slice();
    const channel=[0,2,0,1][op];
    rgb[channel]=bits===4?(id&mask)*17:((id&mask)<<2)|(rgb[channel]&3);
   }else if(mode===0x80&&id>=32)rgb=meta.palette[id-32].map(v=>v>>1);
   else rgb=meta.palette[id];
   const i=4*(y*width+x);data.set(rgb,i);
   if(frame.mask===2)data[i+3]=id===frame.bg?0:255;
  });
 });
}

const logical=process.argv.includes('--logical');
if(logical)process.argv.splice(process.argv.indexOf('--logical'),1);
function* frames(path){
 const file=readFileSync(path);
 if(file.toString('ascii',8,12)==='ILBM'){yield bitmap(file);return}
 if(file.toString('ascii',8,12)!=='ANIM')throw Error('Expected ILBM or ANIM');
 const history=[];let count=0,limit=Infinity;
 for(const [tag,data] of chunks(file)){
  if(tag!=='FORM')continue;
  const {ANHD:h,DLTA:d,CMAP:map,BODY,DPPV,DPAN,CAMG}=Object.fromEntries(chunks(data));
  if(logical&&count===0&&DPAN)limit=DPAN.readUInt16BE(2)||Infinity;
  if(count>=limit)break;
  count++;
  if(BODY){history.push(bitmap(data));if(history.length>255)history.shift();yield history.at(-1);continue}
  if(!d||h?.[0]!==5)throw Error('Only ANIM-5 vertical deltas supported');
  const source=history[Math.max(0,history.length-(h[18]||2))];
  const frame=structuredClone(source),{width,height,meta}=frame;
  frame.ticks=h.readUInt32BE(14);
  if(CAMG)screen(frame,CAMG);
  if(DPPV){frame.plane=readPerspective(DPPV);if(!frame.plane)throw Error('Invalid DPPV size')}
  if(map)meta.palette=Array.from({length:map.length/3},(_,i)=>[...map.subarray(i*3,i*3+3)]);
  for(let plane=0;plane<frame.planes;plane++){
   let pos=d.readUInt32BE(plane*4);if(!pos)continue;
   for(let x=0;x<Math.ceil(width/16)*2;x++){
    let y=0;
    for(let ops=d.readUInt8(pos++);ops;ops--){
     const op=d.readUInt8(pos++);
     if(op&&op<128){y+=op;continue}
     const count=op?op&127:d.readUInt8(pos++),repeat=op?null:d.readUInt8(pos++);
     for(let n=0;n<count;n++,y++){
      if(y>=height)throw Error('Delta exceeds image');
      const bits=repeat??d.readUInt8(pos++);
      for(let k=0;k<8&&x*8+k<width;k++){
       const u=x*8+k,bit=bits&(128>>k)?1<<plane:0,old=meta.indexRows[y][u];
       meta.indexRows[y][u]=(h.readUInt32BE(20)&4)?old^bit:(old&~(1<<plane))|bit;
      }
     }
    }
   }
  }
  render(frame);
  history.push(frame);if(history.length>255)history.shift();yield frame;
 }
 if(logical&&Number.isFinite(limit)&&count!==limit)throw Error('Truncated animation');
 if(!history.length)throw Error('No frames');
}

function saveDiff(path,w,h,data){
 const long=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b};
 function chunk(name,data){
  const bytes=Buffer.concat([Buffer.from(name),data]);
  return Buffer.concat([long(data.length),bytes,long(crc32(bytes))]);
 }
 writeFileSync(path,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',Buffer.concat([long(w),long(h),Buffer.from([8,2,0,0,0])])),
  chunk('IDAT',deflateSync(data)),chunk('IEND',Buffer.alloc(0))]));
}

function compare(a,b,frame){
 const diff=Buffer.alloc((a.width*3+1)*a.height);
 let mask=0;
 const base=f=>f.mode===0x800?1<<(f.planes-2):1<<f.planes;
 const extras=f=>f.meta.palette.slice(base(f));
 const colorSet=JSON.stringify(extras(a))!==JSON.stringify(extras(b));
 const palette=(a.mode||0)!==(b.mode||0)||a.planes!==b.planes||JSON.stringify(a.meta.palette)!==JSON.stringify(b.meta.palette);
 const handle=JSON.stringify(a.meta.handle)!==JSON.stringify(b.meta.handle);
 const timing=a.ticks!==b.ticks,maskMode=a.mask!==b.mask;
 if(a.width!==b.width||a.height!==b.height)throw Error('Image dimensions differ');
 let pixels=0,indices=0,first=null;
 for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){
  const i=4*(x+y*a.width);
  const changed=a.meta.indexRows[y][x]!==b.meta.indexRows[y][x];
  const rgba=a.data.subarray(i,i+4).some((n,k)=>n!==b.data[i+k]);
  const alpha=a.data[i+3]!==b.data[i+3];
  if(alpha)mask++;
  if(changed||rgba)diff.set([rgba?255:0,changed?255:0,alpha?255:0],1+3*x+y*(a.width*3+1));
  if(changed)indices++;
  if(rgba)pixels++;
  if(changed||rgba)first??={x,y};
 }
 const fields={};
 for(const k of ['monitor','hires','lace']){
  const ref=a.screen?.[k]??null,actual=b.screen?.[k]??null;
  if(ref!==actual)fields[k]={ref,actual};
 }
 for(const k of Object.keys(a.plane||b.plane||{})){
  const ref=a.plane?.[k]??null,actual=b.plane?.[k]??null;
  if(ref!==actual)fields[k]={ref,actual};
 }
 if(process.argv[4])saveDiff(process.argv[4]+'-'+frame+'.png',a.width,a.height,diff);
 console.log(JSON.stringify({frame,maskMode,mask,palette,colorSet,handle,timing,pixels,indices,first,dppv:[!!a.plane,!!b.plane],fields},null,2));
 if(maskMode||palette||colorSet||handle||timing||pixels||indices||Object.keys(fields).length)process.exitCode=1;
}

if(![4,5].includes(process.argv.length))throw Error('Usage: node compare-iv.mjs reference.iff triumph.iff [diff-prefix] [--logical]');
const a=frames(process.argv[2]),b=frames(process.argv[3]);
for(let i=1;;i++){
 const x=a.next(),y=b.next();
 if(x.done!==y.done)throw Error('Frame count differs at '+i);
 if(x.done)break;
 compare(x.value,y.value,i);
}
