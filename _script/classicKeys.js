// Menu paths distinguish identically named actions in different submenus.
export function classicKeys({el,button,modes,update,close,showMemory,hideBar,hideBoth,togglePanels}){
 const mac=/Mac|iPhone|iPad/.test(navigator.userAgentData?.platform||navigator.platform);
 const label=key=>mac?key.replace('Alt+','Option+'):key;
 const bindings=new Map(),direct=new Map(),sequences=new Map();
 function define(id,key,sequence,title,run){
  const entry={id,key,sequence,title:title||id.split('>').pop(),run};
  bindings.set(id,entry);
  if(sequence)sequences.set(sequence,entry);
  if(key)direct.set(key,entry);
  return entry;
 }
 define('Extras>New',null,'N','New picture');
 define('Picture>Load',null,'O','Load picture');
 const save=define('Picture>Save',mac?'Cmd+S':'Ctrl+Shift+S','S','Save picture');
 direct.set('Ctrl+Shift+S',save);
 define('Color>Ranges',null,'R');
 define('Effect>Translucency>Settings',null,'T','Translucency');
 define('Picture>Spare>Copy page',null,'J');
 define('memory',null,'A','Memory',showMemory);
 define('Extras>Animation>Duplicate frame',null,'D');
 define('Effect>Perspective>Settings',null,'P','Perspective');
 modes.slice(0,8).forEach((name,i)=>define('Mode>'+name,[1,7].includes(i)?'F'+(i+1):null,String(i+1)));
 define('bar','F9','9','Title bar',hideBar);
 define('both',null,'0','Title & tools',hideBoth);
 define('panels',null,'H','Hide / restore panels',togglePanels);
 for(const [i,name] of ['Two Back','Previous','Next','Spare'].entries())define('Effect>LightTable>'+name,null,'L '+(i+1));
 const keys={
  'Picture>Show Page':'Shift+S','Picture>Spare>Swap page':'J','Picture>About':'?','Picture>Quit':'Shift+Q',
  'Effect>Stencil>Paint':'Ctrl+S','Effect>Process>On/Off':'Alt+P','Effect>Translucency>On/Off':'Alt+T',
  'Extras>Undo':mac?'Cmd+Z':'Ctrl+Z','Extras>Redo':mac?'Cmd+Shift+Z':'Ctrl+Shift+Z',
  'Brush>Spare>Copy':'Alt+N','Brush>Spare>Swap':'Alt+B','Brush>Spare>Metamorphosis':'Alt+M',
  'Brush>Handle>Center':'Alt+S','Brush>Handle>Place':'Alt+Z','Brush>Rotate>90 degrees':'Z',
  'Brush>Size>Double Horiz':'Shift+X','Brush>Size>Double Vert':'Shift+Y',
  'Brush>Size>Stretch':'Shift+Z','Brush>Size>Halve':'H','Brush>Size>Double':'Shift+H',
  'Brush>Flip>Flip X':'X','Brush>Flip>Flip Y':'Y','Brush>Edge>Outline':'O','Brush>Edge>Trim':'Shift+O',
  'Anim>Move':'Shift+M','Anim>Control>Control Panel':'Alt+A','Color>Palette>Mixer':'P',
  'Color>Palette>Arrange':'Shift+P','Color>Cycle':'Tab','Extras>Color tools>Pick':',',
  'Extras>Tools>Magnify':'M','Extras>Tools>Pick up':'B','Extras>Tools>Polygon pickup':'B B'
 };
 for(const [id,key] of Object.entries(keys))define(id,key);
 // Contextual shortcuts use their tool handlers, not the generic menu callback.
 for(const key of ['B','B B','M','X','Y','H','Shift+H','Shift+X','Shift+Y','O','Shift+O','Alt+Z'])direct.delete(key);
 ['Previous','Next','Go to frame','Play','Play Once','Ping-pong'].forEach((name,i)=>{
  const entry=define('Anim>Control>'+name,null);entry.key=String(i+1);
 });
 const box=el(document.body,'dialog','iv keyboard');
 let prefix='';
 function show(light=false){
  prefix=light?'L ':'';
  box.replaceChildren();
  el(box,'h2','',light?'K L   LightTable':'K   Keyboard Shortcuts');
  const grid=el(box,'div','keyGrid');
  const add=(key,text,action,disabled)=>{
   const b=button(grid,text,action);
   b.dataset.letter=key;b.disabled=!!disabled;
   b.setAttribute('aria-label',key+' '+text);
  };
  for(const [seq,item] of sequences){
   if(!seq.startsWith(prefix)||seq.length!==prefix.length+1)continue;
   add(seq.slice(-1),item.title,()=>choose(item),!item.run||item.disabled?.());
  }
  if(!light)add('L','LightTable',()=>show(true));
  button(box,'Cancel',()=>box.close());
  if(!box.open)box.showModal();
  grid.querySelector('button:enabled')?.focus();
 }
 function choose(item){
  if(!item?.run||item.disabled?.())return;
  box.close();item.run();update();
 }
 box.onkeydown=e=>{
  if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();box.close();return}
  if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.key.length!==1||e.key===' ')return;
  e.preventDefault();e.stopPropagation();
  if(e.repeat)return;
  const key=e.key.toUpperCase();
  if(!prefix&&key==='L')show(true);else choose(sequences.get(prefix+key));
 };
 define('Extras>Keyboard Shortcuts','K');
 return {
  open:()=>show(),
  bind(id,b,run,disabled){
   const item=bindings.get(id);
   if(!item)return;
   item.run=run;item.disabled=disabled;
   b.dataset.key=label(item.key||'K '+item.sequence);
   b.dataset.command=id;
  },
  handle(e){
   const alt=e.altKey,letter=alt&&/^Key[A-Z]$/.test(e.code)?e.code.slice(-1):e.key.toUpperCase();
   const key=(e.metaKey?'Cmd+':'')+(e.ctrlKey?'Ctrl+':'')+(alt?'Alt+':'')+
    (e.shiftKey&&!['?',','].includes(letter)?'Shift+':'')+letter;
   const item=direct.get(key==='TAB'?'Tab':key);
   if(!item?.run||item.disabled?.())return false;
   e.preventDefault();e.stopImmediatePropagation();
   if(!e.repeat){close();item.run();update()}
   return true;
  }
 };
}
