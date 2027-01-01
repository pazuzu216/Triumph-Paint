import {serve} from './serve.mjs';
import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
const server=serve('dist',4476);
try{
 for(const engine of process.argv.slice(2).length?process.argv.slice(2):['chromium']){
  const browser=await ({chromium,firefox,webkit})[engine].launch();
  try{
   for(const mac of [false,true]){
    const p=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(mac=>{
     Object.defineProperty(navigator,'platform',{value:mac?'MacIntel':'Win32'});
     Object.defineProperty(navigator,'userAgentData',{value:undefined});
    },mac);
    p.setDefaultTimeout(15000);
    await p.goto('http://127.0.0.1:4476/dpaint/');
    await p.waitForFunction(()=>document.querySelector('header .mode')?.textContent);
    const dlg=p.locator('dialog[open]'),pause=()=>p.waitForTimeout(200);
    const key=async k=>{
     await p.keyboard.press(k);
     if(k==='Escape')await dlg.waitFor({state:'hidden'});
    };
    const seq=async k=>{await key('k');await key(k)};
    const send=(key,code,opts={})=>p.evaluate(args=>!document.body.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,...args})),{key,code,...opts});
    const bindings=await p.evaluate(()=>Object.fromEntries(Array.from(document.querySelectorAll('nav [data-command]'),b=>[b.dataset.command,b.dataset.key])));
    assert.equal(bindings['Picture>Save'],mac?'Cmd+S':'Ctrl+Shift+S');
    assert.equal(bindings['Brush>Spare>Swap'],mac?'Option+B':'Alt+B');
    assert.equal(bindings['Anim>AnimBrush>Pick up'],undefined);
    assert.equal(bindings['Anim>Frames>Add Frames'],undefined);
    assert.equal(bindings['Extras>Animation>Duplicate frame'],'K D');
    assert.ok(Object.keys(bindings).length>=48);
    for(const [k,code,opts] of [['r','KeyR',{ctrlKey:true}],['N','KeyN',{ctrlKey:true,shiftKey:true}],['t','KeyT',{ctrlKey:true}],['p','KeyP',{metaKey:true}],['r','KeyR',{metaKey:true}],['F5','F5',{}],['Backspace','Backspace',{}],['k','KeyK',{isComposing:true}],['ArrowLeft','ArrowLeft',{altKey:true}]]){
     assert.equal(await send(k,code,opts),false,k);
     assert.equal(await dlg.count(),0);
    }
    await send('s','KeyS',mac?{metaKey:true}:{ctrlKey:true,shiftKey:true});
    await dlg.getByText('Save Picture',{exact:true}).waitFor();
    const input=dlg.locator('input').first();await input.fill('');await input.pressSequentially('krt');
    assert.equal(await input.inputValue(),'krt');await key('Escape');await pause();
    await key('Control+s');await key('Control+s');
    assert.ok(await p.evaluate(()=>ImageFile.getCurrentFile().classic.stencil.on));
    await seq('n');await dlg.getByText('OK',{exact:true}).click();await pause();
    await key('t');await p.mouse.click(420,230);
    const text=p.getByLabel('Canvas text');await text.waitFor();
    await p.keyboard.insertText('ÆØÅ æøå é');await key('k');await key('Enter');await key('s');
    assert.equal(await text.inputValue(),'ÆØÅ æøå ék\ns');await key('Escape');
    await seq('n');await dlg.getByText('OK',{exact:true}).click();await pause();
    if(engine==='chromium'){
     await p.evaluate(()=>{
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{write:async()=>{window.copied=true;if(window.deny)throw Error('denied')}}});
      const ctx=ImageFile.getActiveContext();ctx.fillStyle='red';ctx.fillRect(1,1,4,4);window.deny=true;
     });
     const red=()=>p.evaluate(()=>ImageFile.getActiveContext().getImageData(2,2,1,1).data[0]);
     p.once('dialog',d=>d.accept());await key(mac?'Meta+x':'Control+x');await pause();
     assert.equal(await red(),255);
     await p.evaluate(()=>window.deny=false);await key(mac?'Meta+x':'Control+x');await pause();
     assert.equal(await red(),0);await key(mac?'Meta+z':'Control+z');await pause();assert.equal(await red(),255);
    }
    const index=()=>p.evaluate(()=>Palette.getDrawColorIndex());
    const old=await index();assert.ok(await send(']','Digit9',{ctrlKey:true,altKey:true}));assert.equal(await index(),(old+1)%32);
    assert.ok(await send('/','Digit7',{shiftKey:true}));assert.ok(await p.locator('aside [aria-label="Symmetry"]').evaluate(el=>el.classList.contains('selected')||el.classList.contains('checked')||document.querySelector('header .mode').textContent!=='Color'));
    await send('/','Digit7',{shiftKey:true});
    const picker=p.waitForEvent('filechooser');await seq('o');await (await picker).setFiles([]);
    await seq('t');await dlg.waitFor();await key('Escape');
    await seq('r');await dlg.getByLabel('Range',{exact:true}).waitFor();await key('Escape');
    await seq('l');await key('1');assert.equal(await dlg.count(),0);
    for(const [i,name] of ['Matte','Color','Replc','Smear','Shade','Blend','Cycle','Smooth'].entries()){
     await seq(String(i+1));assert.ok((await p.locator('header .mode').textContent()).startsWith(name),name);
    }
    await key('k');assert.equal(await dlg.locator('.keyGrid button:disabled').count(),1);
    await dlg.locator('[data-letter=S]').click();await dlg.getByText('Save Picture',{exact:true}).waitFor();await key('Escape');
    await key('b');await p.mouse.move(370,180);await p.mouse.down();await p.mouse.move(400,210);await p.mouse.up();await p.waitForFunction(()=>ImageFile.getCurrentFile().classic?.brush?.frames?.length>0);
    await seq('p');await dlg.getByLabel('X + Step').click();assert.equal(await dlg.getByLabel('X angle').inputValue(),'90');
    await dlg.getByLabel('X Reset').click();assert.equal(await dlg.getByLabel('X angle').inputValue(),'0');await key('Escape');
    await dlg.waitFor({state:'hidden'});await pause();await seq('d');await p.waitForFunction(()=>ImageFile.getFrameCount()===2);
    await key('k');await key('Escape');await dlg.waitFor({state:'hidden'});
    for(const [width,height] of [[1366,768],[390,740],[320,256]]){
     await p.setViewportSize({width,height});await pause();await key('k');
     assert.ok(await dlg.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().width<=innerWidth+1),String(width));
     await key('Escape');await p.locator('header strong').click();
     for(const group of await p.locator('nav .group>button').all()){
      await group.hover();
      const failures=await p.locator('nav .over .list').evaluate(list=>{
       const bad=[];
       for(const button of list.querySelectorAll('button')){
        const sub=button.hasAttribute('aria-haspopup'),checked=button.classList.contains('checked');
        for(const side of [...(sub?['::after']:[]),...(checked?['::before']:[])]){
         const style=getComputedStyle(button,side);
         if(style.content!=='""'||style.clipPath==='none')bad.push(button.title);
        }
        if(button.offsetWidth&&button.scrollWidth>button.clientWidth+2)bad.push('width '+button.title);
       }
       return bad;
      });assert.deepEqual(failures,[]);
     }
     await key('Escape');
    }
    assert.deepEqual(errors,[]);if(process.env.IV_RECORD&&mac)console.log(JSON.stringify({ivPassed:['KEYBOARD']}));console.log(engine,mac?'Mac':'PC',Object.keys(bindings).length,'hints, K sequences, symbols and browser passthrough passed');
    await p.close();
   }
  }finally{await browser.close()}
 }
}finally{server.close()}
