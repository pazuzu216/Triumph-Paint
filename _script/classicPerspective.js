import {rotation,screenAngles} from './classicGeometry.js';

// EA PerspState. Words and signed 16.16 coordinates are big endian.
// Keep the original 104 bytes until the user actually edits a field.
const words=['kind','xAngle','yAngle','angle',null,null,'centerX','centerY','fixed','step'];
const fractions=['gridX','gridY','gridZ','resetX','resetY','resetZ','refX','refY','refZ',
 'brushX','brushY','brushZ','m11','m12','m13','m21','m22','m23','m31','m32','m33'];
export function readPerspective(bytes){
 if(bytes?.length!==104)return null;
 const d=new DataView(Uint8Array.from(bytes).buffer);
 const v={distance:d.getInt32(8)/65536};
 words.forEach((key,i)=>{if(key)v[key]=d.getInt16(2*i)});
 fractions.forEach((key,i)=>v[key]=d.getInt32(20+4*i)/65536);
 return v;
}
export function writePerspective(bytes,values){
 const raw=bytes?.length===104?Uint8Array.from(bytes):new Uint8Array(104);
 const d=new DataView(raw.buffer);
 function put(key,offset,fraction){
  if(values[key]==null)return;
  const n=Math.round(values[key]*(fraction?65536:1)),bound=fraction?2147483648:32768;
  if(!Number.isFinite(n)||n < -bound||n>=bound)throw Error('Invalid DPPV '+key);
  if(fraction)d.setInt32(offset,n);else d.setInt16(offset,n);
 }
 words.forEach((key,i)=>{if(key)put(key,2*i,false)});
 put('distance',8,true);
 fractions.forEach((key,i)=>put(key,20+4*i,true));
 return Array.from(raw);
}
export function matrixFor(v){
 const {a,b,c,d,zx,zy}=rotation(v);
 return {m11:a,m12:c,m13:b*zy-d*zx,m21:b,m22:d,m23:c*zx-a*zy,m31:zx,m32:zy,m33:a*d-b*c};
}
export function perspectiveScale(format){
 return [format?.mode==='High Res'?1:2,format?.lace==='On'?1:2];
}
export function poseFrom(v,format){
 if(!v||![0,1].includes(v.kind))return {};
 const [sx,sy]=perspectiveScale(format);
 const pose={angle:v.angle,xAngle:v.xAngle,yAngle:v.yAngle,local:v.kind===1,
  lock:['xAngle','yAngle','angle'][v.fixed]||'angle'};
 if(v.step>0)pose.step=v.step;
 for(const [key,scale] of [['distance',sx],['gridX',sx],['gridY',sy],['gridZ',sy]]){
  if(v[key]>0)pose[key]=v[key]/scale;
 }
 if(v.kind===1){
  pose.matrix={a:v.m11,c:v.m12,b:v.m21,d:v.m22,zx:v.m31,zy:v.m32};
  Object.assign(pose,screenAngles(pose.matrix));
 }
 return pose;
}
export function poseFields(pose,center,format,old){
 const [sx,sy]=perspectiveScale(format);
 const v={kind:+!!pose.local,angle:pose.angle||0,xAngle:pose.xAngle||0,yAngle:pose.yAngle||0,
  step:pose.step||90,centerX:center.x*sx,centerY:center.y*sy,
  fixed:['xAngle','yAngle','angle'].indexOf(pose.lock||'angle')};
 for(const [key,scale] of [['distance',sx],['gridX',sx],['gridY',sy],['gridZ',sy]]){
  if(pose[key]!=null)v[key]=pose[key]*scale;
 }
 if(pose.matrix||!old||['kind','angle','xAngle','yAngle'].some(k=>v[k]!==old[k]))Object.assign(v,matrixFor(pose));
 return v;
}
