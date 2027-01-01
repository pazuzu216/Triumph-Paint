// Static inspection locates implementations for manual testers. It never proves behavior.
import {readFileSync} from 'node:fs';
import {rows} from './ivRegister.mjs';
const paths={a:'Animation',b:'Brush',c:'',e:'Effects',f:'Files',h:'HAM',k:'Keys',m:'Mixer',n:'Memory',p:'Player',r:'Raster',s:'Studio',v:'View',x:'Format',w:'Workbench'};
const sources=new Map();
export const traces=new Map();
// Ordered alongside the named reference actions. Bind by full ID on output.
function map(code,file,patterns){
 const list=rows.filter(r=>r.id.startsWith(code+'-'));
 const patternsByIndex=patterns.split('|');
 if(list.length!==patternsByIndex.length)throw Error(code+' Expected '+list.length+' received '+patternsByIndex.length);
 for(const [i,r] of list.entries()){
  const pattern=patternsByIndex[i];
  if(pattern==='?')continue;
  const [key,token]=pattern[1]===':'?[pattern[0],pattern.slice(2)]:[file,pattern];
  const path='_script/classic'+paths[key]+'.js';
  if(!sources.has(path))sources.set(path,readFileSync(path,'utf8').split(/\r?\n/));
  const line=sources.get(path).findIndex(l=>l.includes(token));
  if(line!==-1)traces.set(r.id,path+'#L'+(line+1));
 }
}
map('TOUR','c','function preset|v:s.square(|b:function capture|Swap|f:Load Picture');
map('BR','b','function capture|if(cut|autoTransp|Transparency|k:Title & tools|s:async function swap|v:function scroll|x:Resolution|c:function spacing');
map('MIX','m',"input.max|RGB / HSV|action==='Copy'|ctx.fillRect|action==='Ex'|action==='Spread'|pickImage(|customBack|Delete'|Math.min(index,i)|'Undo'|'Revert'|hiddenRevision|samples.delete|rowStep()|e.shiftKey");
map('RANGE','s',"stops.push|lifted|p!==lifted|'Clear'|'Reverse'|'Show'|fpsAt|'Random'|dither.disabled|undoRange|?|number.oninput|k:Color>Cycle|?");
map('HAM','c','ABCDEFGHIJKLMNOP|ABCDEFGHIJKLMNOP|e:function ham|HAM6|v:fastAdjust|e:function recompute|fastAdjust|fastAdjust');
map('MASK','s',"choosePoint|c:s.maskPick|selected.has(i)|'Invert'|'Clear'|function show|e:Remake|b:stencil|e:m.frame!==|e:function paint|e:e.button!==2|Fine Tune|tolerance.value|max:48|e:Load stencil");
map('PER','b','X angle|Y angle|Z angle|Angle Step|handle.x|Screen|Brush|Depth|showPlane|setCenter|function fillScreen|From Brush|resetPerspective|function setCenter|Observer|Pos|Angle|Tile');
map('MOVE','a','Move X|Move Y|Depth|X angle|Y angle|Z angle|Rotate axes|Record|Preview|Trails|Fill|Draw|Go Back|motion|Cyclic|Ease-In|Ease-Out|Forward|Load Move|Save Move|Exit|Create Animation');
map('ANIM','b','Pick up AnimBrush|setDuration|Current|Forward|Reverse|Ping pong|stepCel|a:morphFrames|a:drawLight|a:stepCel|a:stepCel');
map('TOOLS','c',"Options.dotted|Freehand|LINE|ARC|FLOOD|SPRAY|SQUARE|CIRCLE|Ellipse|Options.polygon|brush.capture|b:Polygon pickup|TEXT|TOGGLEGRID|function symmetry|v:function magnify|v:function scale|compareLast|function clear");
for(const shape of ['Frihånd','Rektangel','Sirkel','Ellipse','Polygon'])
 map('SHAPE-'+shape,'c','Options.setFill|half=divided|s.outline=|v:raster(s,e.button===2)|v:function cancel');
map('SPACING','r','c:Continuous|N Total|Every Nth|Airbrush');
map('FILL','r',"Solid|s.fill==='Pattern'|Wrap|Pattern|Perspective|Horizontal|s:Vertical|Horizontal Line|s.fill==='Line'|s.fill==='Shape'|Circular|Contours|Highlight|HBrite|s:From Brush|s.random|s.dither|s.iHeld|a:fillPoint&&alt");
map('DIALOG','c','Choose Font|Bold|Italic|Underline|Font sizes|s.gx|s.gy|Adjust|Cyclic|Mirror|Order|Place|Tile width|Tile height|v:function scale|v:function scale');
map('PAGE','f','Picture Series|all.length|Pattern|w:Delete|function print|c:Flip horizontal|c:Flip vertical|s:function copyPage|s:Merge front|s:Merge back|s:Delete This Page|c:Set Page Size|v:pageKey|v:pageKey|x:Keep current|x:Screen|x:Std|x:Max|x:NTSC|x:PAL');
map('BRUSH','b','Restore|copySpare|swapSpare|Stretch|Halve|Double|Double Horiz|Double Vert|Outline|Trim|c:Flip X|c:Flip Y|c:90 degrees|Any Angle|Shear|Bend horizontal|Bend vertical|handle(null)|oldHandle|q.x-p.x');
map('PAINT','r','mode===0|c:Color|mode===2|mode===3|mode===4|mode===5|mode===6|mode===7|mode===8|mode===9');
map('CTRL','a','function addFrames|function deleteFrames|function overwrite|function lengthDialog|endButton|Last frame|step(-1)|step(1)|function go|lastGo|function play|Once|Ping pong|Set Range|Set Rate|memory.set(false)|memory.set(true)');
map('SET','e','b:function brushPalette|Restore Palette|Default Palette|data.base|select(256)|None|Overwrite|Overwrite|remapFrames|b:Remap|BG to FG|Exchange BG/FG|c:Change Transparency');
map('EFFECT','a',"Two Back|sources.has|drawLight|spareImage|!dim|function merge|s:background|s:Free background|e:Lock FG|e:AntiAlias|e:AntiAlias|c:Tint|c:Hue|c:Value|e:Translucency");
map('PREF','c','s.coords|Fast FB|multi|squarePixels|b:s.excl|b:s.excl|b:autoTransp|w:noIcons|b:autoGrid|s.originUL|v:fastAdjust');
map('TITLE','c',"modes[s.mode]|sample.hidden|s.aa===2|s.aa===2|background&&|process&&|pageStencil|showingStencil|translucency&&|s.position|s.coords|showMemory");
map('MEM','n','s:Delete This Page|b:delete state().brush|s:Free stencil|packRaster|?');
map('KEY','c',"compareLast|key==='k'|k:Shift+S|k:Ctrl+S|k:Swap page|k:F9|k:Shift+Q|repeat?.()|abortStroke|key==='escape'|v:g.axis|v:g.trace|k:tools>Pick|changeRange(0)|k:Color>Cycle|b:k==='x'|b:k==='y'|k:Handle>Place|k:Spare>Copy|k:Spare>Swap|k:Metamorphosis|k:Anim>Move|k:Control Panel|ivNoArrow|code==='Help'|root.style.translate|d.matches(':hover')");
map('PLAYER','p','oncontextmenu|Load|play(|About|Quit|arrowleft|arrowright|dir*=-1|stop()|frames.length+|frames.length+|Once|Ping pong|Seconds|Loops|advance()');




