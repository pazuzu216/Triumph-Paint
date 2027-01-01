// Resolve one scanline at a time. A HAM6 pixel selects one of 16 base
// registers or changes one 4-bit channel of the color to its left.
export function resolveHAM(image,palette,rows,codes){
 const {width,height,data}=image;
 const distance=(c,i)=>(data[i]-c[0])**2+(data[i+1]-c[1])**2+(data[i+2]-c[2])**2;
 for(const y of rows||Array.from({length:height},(_,i)=>i)){
  let held=palette[0];
  for(let x=0;x<width;x++){
   const i=4*(y*width+x);
   if(!data[i+3]){held=palette[0];continue}
   let code=0,best=palette[0],error=distance(best,i);
   for(let n=1;n<Math.min(palette.length,16)&&error;n++){
    const e=distance(palette[n],i);
    if(e<error){error=e;best=palette[n];code=n}
   }
   // Break equal-error choices using the next pixel on this scanline.
   const next=i+4;
   function residual(c){
    if(x+1===width||!data[next+3])return 0;
    const a=(data[next]-c[0])**2,b=(data[next+1]-c[1])**2,d=(data[next+2]-c[2])**2;
    return a+b+d-Math.max(a,b,d);
   }
   for(let k=0;k<3&&error;k++){
    const c=held.slice(0,3);c[k]=Math.round(data[i+k]/17)*17;
    const e=distance(c,i);if(e<error||e===error&&residual(c)<residual(best)){best=c;error=e;code=([32,48,16][k]|Math.round(c[k]/17))}
   }
   if(codes)codes[y*width+x]=code;
   data.set(best.slice(0,3),i);held=best;
  }
 }
}
