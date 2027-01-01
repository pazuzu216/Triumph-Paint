// Screen angles apply Z in the screen plane before Y and X tilts.
// Store the first two columns. Their cross product is the normal.
export function rotation(v){
 if(v.matrix)return v.matrix;
 const rad=Math.PI/180;
 const x=(v.xAngle||0)*rad,y=(v.yAngle||0)*rad,z=(v.angle||0)*rad;
 const X=Math.cos(x),Y=Math.cos(y),Z=Math.cos(z);
 const sx=Math.sin(x),sy=Math.sin(y),sz=Math.sin(z);
 return {a:Y*Z,c:-Y*sz,b:X*sz-sx*sy*Z,d:X*Z+sx*sy*sz,
  zx:sx*sz+X*sy*Z,zy:sx*Z-X*sy*sz};
}

// Apply a turn around the already rotated brush axes (right multiply).
export function composeRotation(current,turn){
 const {a,b,c,d,zx,zy}=rotation(current),r=rotation(turn);
 const nx=b*zy-d*zx,ny=c*zx-a*zy,nz=a*d-b*c;
 return {a:a*r.a+c*r.b+nx*r.zx,b:b*r.a+d*r.b+ny*r.zx,zx:zx*r.a+zy*r.b+nz*r.zx,
  c:a*r.c+c*r.d+nx*r.zy,d:b*r.c+d*r.d+ny*r.zy,zy:zx*r.c+zy*r.d+nz*r.zy};
}

export function screenAngles({a,b,c,d,zx,zy}){
 const deg=(y,x)=>Math.round(Math.atan2(y,x)*180/Math.PI)||0;
 const cosY=Math.hypot(a,c);
 // At a pole only the combined X/Z turn is observable.
 return {xAngle:cosY<1e-8?0:deg(a*zy-c*zx,a*d-b*c),
  yAngle:deg(d*zx-b*zy,cosY),angle:cosY<1e-8?deg(b,d):deg(-c,a)};
}

// Clip in camera coordinates before dividing by depth.
export function nearClip(points){
 const result=[];
 let prev=points.length===2?points[0]:points.at(-1);
 for(const next of points){
  if((prev[2]>=1)!==(next[2]>=1)){
   const f=(1-prev[2])/(next[2]-prev[2]);
   result.push([prev[0]+f*(next[0]-prev[0]),prev[1]+f*(next[1]-prev[1]),1]);
  }
  if(next[2]>=1)result.push(next);
  prev=next;
 }
 return result;
}

// Exact distance to the nearest outside pixel. The horizontal pass
// finds row distances. The vertical pass takes the lower envelope
// of squared-distance parabolas, in linear time per column.
export function distances(points,l,t,r,b){
 const w=r-l+3,h=b-t+3,field=new Float64Array(w*h);
 const index=(x,y)=>(y-t+1)*w+x-l+1;
 for(const {x,y} of points)field[index(x,y)]=Infinity;
 for(let y=1;y<h-1;y++){
  const start=y*w;
  for(let i=start+1;i<start+w-1;i++)if(field[i])field[i]=field[i-1]+1;
  for(let i=start+w-2;i>start;i--)field[i]=Math.min(field[i],field[i+1]+1);
 }
 const sites=new Int32Array(h),limits=new Float64Array(h),cost=new Float64Array(h);
 limits[0]=-Infinity;
 let depth=1;
 for(let x=1;x<w-1;x++){
  let k=0;
  for(let y=1;y<h;y++){
   cost[y]=field[x+w*y]**2;
   let cross;
   while(true){
    const p=sites[k];
    cross=(cost[y]-cost[p]+y*y-p*p)/(2*(y-p));
    if(cross>limits[k])break;
    k--;
   }
   sites[++k]=y;limits[k]=cross;
  }
  const last=k;
  k=0;
  for(let y=1;y<h-1;y++){
   while(k<last&&limits[k+1]<y)k++;
   const p=sites[k],d=Math.sqrt(cost[p]+(y-p)**2);
   field[x+w*y]=d;depth=Math.max(depth,d);
  }
 }
 return (x,y)=>(field[index(x,y)]-1)/Math.max(1,depth-1);
}

// Read only the original stroke. Accumulate premultiplied color to
// prevent transparent samples from darkening the fringe.
export function soften(data,w,entries,level,allowed,write){
 const edge=new Map();
 for(const i of entries.keys()){
  const weight=data[i+3]/255*(level===2?1/3:1/6);
  if(!weight)continue;
  const x=i/4%w;
  for(const j of [x?i-4:-1,x<w-1?i+4:-1,i-4*w,i+4*w]){
   if(j<0||j>=data.length||entries.has(j))continue;
   let sums=edge.get(j);
   if(!sums)edge.set(j,sums=[0,0,0,0]);
   for(let k=0;k<3;k++)sums[k]+=weight*data[i+k];
   sums[3]+=weight;
  }
 }
 for(const [j,sums] of edge){
  if(!allowed(j))continue;
  const a=Math.min(.75,sums[3]),back=data[j+3]/255*(1-a),opacity=a+back;
  const rgb=[0,1,2].map(k=>Math.round((sums[k]*a/sums[3]+data[j+k]*back)/opacity));
  write(j,rgb,opacity);
 }
}
