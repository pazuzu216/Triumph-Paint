// ANHD operations as documented in the Amiga IFF CEL specification.
// All cursors are bounded to the current chunk, even for split opcode streams.
export function decodeDelta(bytes,header,planes,width,height,frame,compression=0){
 const {compression:op,bits=0}=header;
 const fail=()=>{throw Error('Invalid or unsupported ANIM operation '+op+' at frame '+frame)};
 const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const stride=Math.ceil(width/16)*2;
 const cursor=pos=>n=>{
  if(pos+n>bytes.length||pos<0)fail();
  const value=n===4?data.getUint32(pos):n===2?data.getUint16(pos):data.getUint8(pos);
  pos+=n;return value;
 };
 const xor=op===1||op===4&&!!(bits&2)||[5,6].includes(op)&&!!(bits&4);
 let budget=stride*height*planes.length*4+bytes.length;
 function write(plane,at,value,size){
  if(at<0||at+size>stride*height||(budget-=size)<0)fail();
  for(let j=0;j<size;j++){
   const row=plane[Math.floor((at+j)/stride)],x=(at+j)%stride*8;
   for(let b=0;b<8&&x+b<width;b++){
    const bit=value>>>((size-j)*8-b-1)&1;
    row[x+b]=xor?row[x+b]^bit:bit;
   }
  }
 }
 if(op===1){
  const read=cursor(0),w=header.width||width,h=header.height||height,x=header.x||0,y=header.y||0;
  if(x+w>width||y+h>height||compression>1)fail();
  for(let j=0;j<h;j++)for(let k=0;k<planes.length;k++){
   if(header.mask&&!(header.mask&(1<<k)))continue;
   const line=Math.ceil(w/16)*2;
   for(let col=0;col<line;){
    const tag=compression?read(1):line-1;
    if(compression&&tag===128)continue;
    const same=compression&&tag>128,n=same?257-tag:tag+1,run=same?read(1):0;
    if(col+n>line)fail();
    for(let i=0;i<n;i++,col++){
     const value=same?run:read(1);
     for(let b=0;b<8&&col*8+b<w;b++)planes[k][y+j][x+col*8+b]^=value>>>(7-b)&1;
    }
   }
  }
  return;
 }
 if(![2,3,4,5,6,7].includes(op))fail();
 const table=op===4||op===7?64:32;
 if(bytes.length<table)fail();
 const stream=at=>{if(at<table||at>=bytes.length)fail();return cursor(at)};
 for(let k=0;k<Math.min(8,planes.length);k++){
  const plane=planes[k],offset=cursor(k*4)(4);
  if(!offset)continue;
  const size=op===2?4:op===3?2:op===5||op===6?1:bits&1?4:2;
  if(op===2||op===3){
   const read=stream(offset);let pos=0;
   for(;;){
    const n=read(2)<<16>>16;if(n===-1)break;
    pos+=n<0?-n-2:n;
    const count=n<0?read(2):1;
    for(let j=0;j<count;j++)write(plane,(pos+j)*size,read(size),size);
    pos+=Math.max(0,count-1);
   }
  }else if(op===4){
   const read=stream(offset*2),info=stream(cursor(32+(bits&4?0:k*4))(4)*2);
   const len=bits&32?4:2;
   for(;;){
    const start=info(len);if(start===(len===2?65535:4294967295))break;
    const count=info(2)<<16>>16,run=count<0?read(size):0;
    for(let j=0;j<Math.abs(count);j++)write(plane,start*size+j*(bits&16?stride:size),count<0?run:read(size),size);
   }
  }else{
   const read=stream(offset),values=op===7?stream(cursor(32+4*k)(4)):read;
   for(let x=0;x<stride;x+=size){
    const n=read(1);let row=0;
    for(let j=0;j<n;j++){
     const code=read(1);
     if(code&&code<128){row+=code;if(row>height)fail();continue}
     const count=code?code&127:read(1),run=code?0:values(size);
     for(let i=0;i<count;i++)write(plane,row++*stride+x,code?values(size):run,size);
    }
   }
  }
 }
}
