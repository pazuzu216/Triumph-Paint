import Icon from './fileformats/amigaIcon.js';
import File from './image.js';
import {zipSync} from 'fflate';
import {download} from './classicEffects.js';
import storage from './util/storage.js';

const prefix='workbench/';
const plain=name=>name&&name!=='.'&&name!=='..'&&!/[\\/\0]/.test(name);
export const noIcons=()=>localStorage['tp.noIcons']!=='0';
export function projectIcon(src){
 const width=48,height=32,c=document.createElement('canvas');
 c.width=width;c.height=height;
 const ctx=c.getContext('2d'),scale=Math.min(width/src.width,height/src.height);
 const w=src.width*scale,h=src.height*scale;
 ctx.drawImage(src,(width-w)/2,(height-h)/2,w,h);
 const data=ctx.getImageData(0,0,width,height).data;
 const icon=Icon.create(width,height);
 Object.assign(icon,{width,height,colorIcon:undefined,currentX:-2147483648,currentY:-2147483648});
 for(const image of [icon.img,icon.img2]){
  const pixels=[];
  for(let i=0;i<data.length;i+=4){
   const [r,g,b,a]=data.subarray(i,i+4);
   const n=!a?0:b>r+35?3:r+g+b>400?2:1;
   pixels.push(image===icon.img?n:[0,2,1,3][n]);
  }
  Object.assign(image,{width,height,depth:2,planePick:3,pixels});
 }
 return new Uint8Array(Icon.write(icon));
}

async function local(mode,fn){
 const db=await storage.openDb();
 if(!db)throw Error('Local storage unavailable');
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('files',mode);
  const req=fn(tx.objectStore('files'));
  tx.oncomplete=()=>resolve(req?.result);
  tx.onabort=()=>reject(tx.error||Error('Storage aborted'));
 });
}
export function workbench({dialog,dlg,button,el},menus,loadFiles){
 let folder;
 const attempt=fn=>async()=>{try{await fn()}catch(error){if(error.name!=='AbortError')alert(error.message)}};
 async function write(name,blob,icon){
  if(!plain(name))throw Error('Enter a file name without folders');
  const dir=folder,entries=[[name,blob]];
  if(icon)entries.push([name+'.info',new Blob([icon])]);
  const existing=dir?await Array.fromAsync(dir.keys()):(await local('readonly',s=>s.getAllKeys())).filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length));
  const replace=entries.filter(([n])=>existing.some(k=>k.toLowerCase()===n.toLowerCase()));
  if(replace.length&&!confirm('Replace '+replace.map(([n])=>n).join(', ')+'?'))return false;
  if(dir){
   for(const [n,b] of entries){
    const handle=await dir.getFileHandle(n,{create:true});
    const out=await handle.createWritable();
    try{await out.write(b);await out.close()}catch(error){await out.abort().catch(()=>{});throw error}
   }
  }else await local('readwrite',s=>{for(const [n,content] of entries)s.put({path:prefix+n,content})});
  return true;
 }
 const save=async(name,blob,src=File.getCanvas())=>{
  try{
   const icon=noIcons()?null:projectIcon(src);
   if(folder)await write(name,blob,icon);
   else if(icon)download(name+'.zip',new Blob([zipSync({[name]:new Uint8Array(await blob.arrayBuffer()),[name+'.info']:icon})],{type:'application/zip'}));
   else download(name,blob);
  }catch(error){alert('Save failed. '+error.message)}
 };
 const show=attempt(async()=>{
  dialog('Workbench');
  const dir=folder;
  const caption=el(dlg,'p','',dir?'Save folder / '+dir.name:'Local files in this browser');
  const list=el(dlg,'select','');list.size=7;list.setAttribute('aria-label','Files');list.style.cssText='display:block;width:100%;max-width:100%;height:10em';
  const items=new Map();
  const add=(name,h,label)=>{const opt=el(list,'option','',label);opt.value=name;items.set(name,h)};
  if(dir){
   for await(const [name,h] of dir.entries())if(h.kind==='file')add(name,h,name);
  }else{
   for(const key of await local('readonly',s=>s.getAllKeys()))if(key.startsWith(prefix))add(key.slice(prefix.length),null,key.slice(prefix.length));
  }
  if(!caption.isConnected)return;
  if(window.showDirectoryPicker)button(dlg,'Choose folder',attempt(async()=>{folder=await window.showDirectoryPicker({mode:'readwrite'});show()}));
  if(dir)button(dlg,'Use local files',()=>{folder=null;show()});
  const selected=fn=>attempt(async()=>{
   const name=list.value;if(!items.has(name)||!plain(name))throw Error('Select one file');
   await fn(name,items.get(name));
  });
  const read=async(name,h)=>h?h.getFile():(await local('readonly',s=>s.get(prefix+name))).content;
  const open=selected(async(name,h)=>{
   const data=await read(name,h);
   dlg.close();loadFiles([new window.File([data],name)],/\.anim$/i.test(name));
  });
  button(dlg,'Open',open);list.ondblclick=open;
  button(dlg,'Download',selected(async(name,h)=>download(name,await read(name,h))));
  button(dlg,'Delete',selected(async(name,h)=>{
   if(!confirm('Delete '+(dir?dir.name:'Local')+' / '+name+'?'))return;
   if(dir){
    const current=await dir.getFileHandle(name);
    if(!await current.isSameEntry(h))throw Error('File changed');
    await dir.removeEntry(name);
   }else await local('readwrite',s=>s.delete(prefix+name));
   show();
  }));
  button(dlg,'Save project',attempt(async()=>{
   const name=prompt('Project name','picture.json');
   if(name&&await write(/\.json$/i.test(name)?name:name+'.json',new Blob([JSON.stringify(File.clone())])))show();
  }));
  button(dlg,'Import copy',()=>{
   const input=document.createElement('input');input.type='file';
   input.onchange=attempt(async()=>{const f=input.files[0];if(f&&await write(f.name,f))show()});input.click();
  });
  button(dlg,'Close',()=>dlg.close());
 });
 menus.Picture.push(['Delete',show]);
 menus.Prefs.push(['Workbench',show],['No Icons',()=>localStorage['tp.noIcons']=+!noIcons(),noIcons]);
 return save;
}
