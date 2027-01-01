import {createServer} from 'node:http';
import {readFileSync,statSync} from 'node:fs';
import {resolve,sep,extname} from 'node:path';
const types={'.md':'text/plain; charset=utf-8','.js':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.png':'image/png','.svg':'image/svg+xml','.otf':'font/otf','.woff2':'font/woff2','.wasm':'application/wasm'};
export function serve(root='dist',port=4398){
 return createServer((req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost');
 if(!url.pathname.startsWith('/dpaint/')) throw Error();
 const file=resolve(root,decodeURIComponent(url.pathname.slice(8)||'index.html'));
 if(!file.startsWith(resolve(root)+sep)||!statSync(file).isFile())throw Error();
 res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');
 res.setHeader('Cache-Control','no-cache');
 res.end(readFileSync(file));
 }catch{res.writeHead(404).end()}
 }).listen(port,'127.0.0.1');
}
if(process.argv[1]?.endsWith('serve.mjs')){
 const dashboard=process.argv.includes('--iv');
 const port=dashboard?4397:4398;
 serve(dashboard?'docs':'dist',port).on('listening',()=>console.log('http://127.0.0.1:'+port+'/dpaint/'+(dashboard?'IV-index.html':'')));
}

