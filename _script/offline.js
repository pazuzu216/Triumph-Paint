export async function install(){
 const prompt=window.paintInstall;
 if(prompt){await prompt.prompt();window.paintInstall=null;dispatchEvent(new Event('paintinstall'))}
}
export async function offline(status){
 if(!import.meta.env.PROD){status.textContent='Development';return}
 const set=text=>{status.hidden=text==='Ready offline';status.textContent=status.title=text};
 const update='Update ready. Save your work, then close all DPaint windows to update.';
 const error='Offline setup failed. Click to retry.';
 try{
   set('Preparing offline files...');
   const sw=navigator.serviceWorker;
   sw.onmessage=e=>{if(e.data?.paintBuild)status.dataset.build=e.data.paintBuild};
   const reg=await sw.register('./sw.js',{scope:'./',updateViaCache:'none'});
   function watch(){
     const worker=reg.installing;
     if(worker)worker.onstatechange=()=>{
       if(worker.state==='installed'&&reg.active)set(update);
       if(worker.state==='redundant')set(error);
     }
   }
   reg.onupdatefound=watch;watch();
   await sw.ready;
   reg.active?.postMessage('version');
   if(status.textContent!==error)set(reg.waiting?update:'Ready offline');
 }catch{set(error)}
}
