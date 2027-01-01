import {cpSync,readFileSync,writeFileSync,readdirSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
for(const path of ['_data/palettes','_img/brushes','_font/amiga-topaz.otf','_font/licence.txt','license.txt','THIRD-PARTY.txt'])
 cpSync(path,'dist/'+path,{recursive:true});
function list(dir=''){
 return readdirSync('dist/'+dir).flatMap(f=>{
   const path=dir+f;
   return statSync('dist/'+path).isDirectory()?list(path+'/'):[path];
 });
}
const files=list().filter(f=>f!=='sw.js'&&!f.endsWith('.map')).sort();
const template=readFileSync('worker.js','utf8');
const hash=createHash('sha256').update(template);
const entries=files.map(file=>[file,createHash('sha256').update(readFileSync('dist/'+file)).digest('base64')]);
const id=hash.update(JSON.stringify(entries)).digest('hex').slice(0,16);
writeFileSync('dist/sw.js',template.replace('__FILES__',JSON.stringify(entries)).replace('__ID__',id));
console.log('Triumph Paint RC2',id,files.length,'files');
