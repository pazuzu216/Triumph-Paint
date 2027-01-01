import {suites} from './ivSuites.mjs';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {scan} from './ivSurface.mjs';
import {chromium} from 'playwright';
import {serve} from './serve.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {probe} from './ivAuditCases.mjs';
const args=process.argv.slice(2);
const suite=suites.find(s=>'--'+s.name===args[0]);
const partial=args.length&&!suite;
const {first=0,last=17,parallel:parallelism=1,port=4489}=suite||{};
const ids=partial?args.map(k=>k==='IV-17'?0:Number(k.replace(/^IV-/,''))):Array.from({length:last-first+1},(_,i)=>first+i);
if(ids.some(id=>!Number.isInteger(id)||id<0||id>suites.at(-1).last))throw Error('Unknown scenario '+args.join(' '));
const caseHash=suite?.signed?createHash('sha256').update(readFileSync(suite.file)).digest('hex'):undefined;
const dir='dist_test/iv'+(suite?'-'+suite.name:partial?'-partial':'');
await mkdir(dir,{recursive:true});
const server=serve('dist',port);
const browser=await chromium.launch();
const cases={},ui={};
let build;
try{
 for(let start=0;start<ids.length;start+=parallelism){
  await Promise.all(ids.slice(start,start+parallelism).map(async id=>{
   const p=await browser.newPage({viewport:{width:1366,height:768}});
   p.setDefaultTimeout(12000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   try{
    await p.goto('http://127.0.0.1:'+port+'/dpaint/');
    await p.waitForFunction(()=>document.querySelector('.status')?.dataset.build);
    const current=await p.locator('.status').getAttribute('data-build');
    if(build&&build!==current)throw Error('Build changed');
    build=current;
    if(id===0)Object.assign(ui,await scan(p,dir));else cases[id]=await probe(p,id);
    if(errors.length)throw Error(errors.join(', '));
   }catch(e){cases[id]={error:e.message};process.exitCode=2}
   await p.screenshot({timeout:30000,path:dir+'/'+id+'.png'});
   console.log(id,cases[id]?.error??(id>=17?cases[id].filter(x=>!x.pass):cases[id]?.pass?'OK':id?'Deviation':'UI'));await p.close();
  }));
  }
 await writeFile(dir+'/result.json',JSON.stringify({build,cases,ui,caseHash},null,2));
}finally{await browser.close();server.close()}
