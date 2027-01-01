export function encodeBytes(bytes){
 let s='';
 for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(s);
}
export function resizeMask(item,width,height,stride=1){
 if(!item||item.width===width&&item.height===height)return;
 const translate=(value,n,fill=0)=>{
  const raw=atob(value),out=new Uint8Array(width*height*n).fill(fill);
  for(let y=0;y<Math.min(height,item.height);y++)
   for(let x=0;x<Math.min(width,item.width)*n;x++)out[y*width*n+x]=raw.charCodeAt(y*item.width*n+x);
  return encodeBytes(out);
 };
 item.bytes=translate(item.bytes,stride,item.invert?1:0);
 if(item.lock)item.lock=translate(item.lock,1);
 if(item.rows)item.rows=item.rows.slice(0,height).map(r=>r?.slice(0,width));
 Object.assign(item,{width,height});
}
export function backgroundColors(item,old,pal,remap=[]){
 if(!item)return item;
 const bytes=Uint8Array.from(atob(item.bytes),c=>c.charCodeAt(0)),rows=[];
 const lookup=new Map(old.map((c,i)=>[c.slice(0,3).join(),i]));
 for(let y=0;y<item.height;y++){
  const row=rows[y]=[];
  for(let x=0;x<item.width;x++){
   const j=4*(y*item.width+x);
   if(!bytes[j+3])continue;
   const rgb=bytes.subarray(j,j+3).join(),hint=item.rows?.[y]?.[x];
   const i=old[hint]?.slice(0,3).join()===rgb?hint:lookup.get(rgb);
   const id=remap[i]??i;
   if(pal[id]){row[x]=id;bytes.set(pal[id].slice(0,3),j)}
  }
 }
 return {...item,rows,bytes:encodeBytes(bytes)};
}
