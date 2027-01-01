import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {rows} from './ivRegister.mjs';
import {metrics,validateCatalog,groups,percent} from './ivMetrics.mjs';
import {index} from './ivIndex.mjs';
import {readHistory} from './ivGuard.mjs';

const json=file=>JSON.parse(readFileSync(file,'utf8'));
const {build,metrics:summary,results}=json('docs/IV-results.json');
const ids=new Set(rows.filter(r=>r.kind==='handling').map(r=>r.id));
validateCatalog(results);
for(const id of ['START-Start_fra_Workbench','START-Start_fra_Shell']){
 const item=results.find(r=>r.id===id);
 assert.equal(ids.has(id),false);
 assert.equal(item.kind,'valg');
 assert.equal(item.status,'Valgt');
 assert.equal(metrics([item]).adaptations.total,1);
 assert.equal(metrics([item]).functional.total,0);
}
for(const id of ['START-Velg_skjermformat','START-Velg_minnemodell','START-Åpne_bilde_ved_oppstart'])assert.ok(ids.has(id),id);
assert.throws(()=>validateCatalog([...results,results[0]]),/Duplikat/);
assert.throws(()=>validateCatalog(results.filter(r=>r.id!=='BRUSH-Stretch')),/Handling mangler/);
assert.deepEqual(metrics(results),summary);
assert.equal(summary.functional.total,ids.size);
assert.equal(summary.functional.tested,results.filter(r=>ids.has(r.id)&&['Bestått','Feil','Mangler'].includes(r.status)).length);
assert.equal(Object.keys(groups).reduce((sum,k)=>sum+summary[k].total,0),results.length);
for(const key of Object.keys(groups)){
 const s=summary[key];
 for(const field of ['total','tested','passed','failed','untested']){
  assert.equal(s.areas.reduce((n,a)=>n+a[field],0),s[field]);
 }
}
const example=[
 {id:'BRUSH-Halve',status:'Bestått',kind:'handling',area:'Brush'},
 {id:'BRUSH-Double',status:'Feil',kind:'handling',area:'Brush',amigaReference:{source:'fixture',scope:'size'}},
 {id:'BRUSH-Stretch',status:'Kodefunn',kind:'handling',area:'Brush'},
 {id:'IV-99',status:'Bestått',area:'Brush'},
 {id:'x',status:'Funnet',kind:'meny',area:'Brush'},
 {id:'y',status:'Uavklart',kind:'original',area:'Filer'}
];
const f=metrics(example).functional;
assert.deepEqual([f.total,f.tested,f.passed,f.failed,f.coverage,f.passRate],[3,2,1,1,2/3,0.5]);
assert.equal(f.reference.tested,1);
assert.equal(f.reference.passRate,0);
assert.equal(metrics([]).functional.passRate,null);
assert.equal(percent(null),'–');

const temp=mkdtempSync(join(tmpdir(),'iv-dashboard-'));
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(4000);
 const url=pathToFileURL('docs/IV-index.html').href;
 await p.goto(url);
 const payload=await p.locator('#data').evaluate(e=>JSON.parse(e.textContent));
 assert.equal(payload.build,build);
 assert.deepEqual(payload.history,readHistory());
 assert.deepEqual(payload.stats,summary);
 const count=async n=>p.waitForFunction(n=>document.querySelector('output').textContent.startsWith(n+' av '),n);
 const goto=async page=>{await p.click('nav a[href="#'+page+'"]');await p.waitForSelector('[data-page="'+page+'"]:visible')};
 const firstSelection=summary.functional.untested?'untested':'tested';
 await p.click('#coverage a[href*="selection='+firstSelection+'"]');
 await count(summary.functional[firstSelection]);
 for(const filter of ['shared','exercises']){
  const subset=results.filter(r=>filter==='shared'?r.sharedProbe:r.id.startsWith('FX-')&&['Bestått','Feil'].includes(r.status));
  if(!subset.length)continue;
  await p.selectOption('#selection',filter);await count(subset.length);
  await p.locator('summary').first().click();
  assert.match(await p.locator('details[open]').innerText(),filter==='shared'?/Delt måling/:/Eget testmotiv/);
 }
 await p.selectOption('#selection','untested');await count(summary.functional.untested);
 const area=summary.functional.areas[0];
 const n=area.untested||area.total;
 if(!area.untested)await p.selectOption('#selection','');
 await p.fill('#query',area.name);
 assert.ok(await p.locator('details').count()>0);
 await p.fill('#query','');
 await p.selectOption('#area',area.name);
 await count(n);
 const [download]=await Promise.all([p.waitForEvent('download'),p.click('#download')]);
 const exported=json(await download.path());
 assert.equal(exported.results.length,n);
 assert.ok(exported.results.every(r=>r.categoryArea===area.name&&r.group==='functional'));
 await p.reload();await count(n);
 await p.click('#reset');await count(results.length);
 if(summary.all.fixed){await p.selectOption('#resolution','Rettet');await count(summary.all.fixed)}
 await goto('overview');
 await p.click('#comparison a[href*="group=visual"]');
 await count(summary.visual.reference.tested);
 await p.locator('summary').first().click();
 assert.ok(await p.locator('details[open] dd').count()>0);
 for(const width of [320,390,1280]){
  await p.setViewportSize({width,height:700});
  for(const page of ['history','method','overview','register']){
   await goto(page);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),page+' '+width);
  }
 }
 // Rejected run and HTML-like strings must be shown as inert text, offline.
 const file=join(temp,'rejected.html');
 index('ok',example,{builds:[],rejected:[{build:'bad',against:'ok',regressions:['BRUSH-Double'],newFailures:[],other:['</script><h1>injected</h1>']}]},file);
 await p.goto(pathToFileURL(file).href);
 await p.click('#warning a');
 await p.waitForSelector('#timeline article:visible');
 assert.match(await p.innerText('#timeline'),/BRUSH-Double/);
 assert.equal(await p.locator('h1').count(),4);
 assert.deepEqual(errors,[]);
 console.log('IV dashboard passed: metrics, filters, exports, history, 320/390/1280 px.');
}finally{
 await browser.close();rmSync(temp,{recursive:true,force:true});
}
