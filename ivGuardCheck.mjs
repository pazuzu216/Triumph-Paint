import assert from 'node:assert/strict';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {check,readHistory,incomplete,compare} from './ivGuard.mjs';

const cwd=process.cwd();
const dir=mkdtempSync(join(tmpdir(),'iv-guard-'));
const load=file=>JSON.parse(readFileSync(file,'utf8'));
const save=(file,value)=>writeFileSync(file,JSON.stringify(value));
const baseline='docs/IV-baseline.json', results='docs/IV-results.json';
const log='docs/IV-history.json', snapshots='docs/IV-builds.json';
const row=(id,status)=>({id,status,area:'Brush',kind:'handling',expected:'A'});
try{
 process.chdir(dir);
 mkdirSync('docs');
 const initial=[row('BRUSH-Stretch','Feil'),row('BRUSH-Halve','Bestått'),row('ICON-Pen','Funnet'),row('BRUSH-Double','Kodefunn')];
 save(baseline,{build:'first',results:initial});
 save(log,{first:{'BRUSH-Stretch':'Åpen'},legacy:{'BRUSH-Stretch':'Rettet'}});
 const good=initial.map((r,i)=>i?r:{...r,status:'Bestått',resolution:'Rettet',firstSeen:'first',fixedIn:'legacy'});
 save(results,{build:'release',results:good});

 // The legacy build has no evidence beyond its recorded fix.
 const {builds}=readHistory();
 assert.equal(existsSync(snapshots),false);
 assert.deepEqual(builds.map(b=>b.build),['first','legacy','release']);
 assert.equal(builds[0].counts.Feil,1);
 assert.equal(builds[1].fixed,1);
 assert.equal(builds[1].total,null);
 assert.equal(builds[1].counts,null);
 assert.equal(builds[1].functionCounts,null);
 assert.equal(builds[2].regressions,null);
 assert.equal(builds[2].counts['Bestått'],2);
 assert.ok(Number.isInteger(builds[2].functionCounts.total));

 const accepted=check(structuredClone(good),'release');
 const saved=readFileSync(snapshots,'utf8');
 assert.deepEqual(readHistory(),accepted);
 assert.deepEqual(check(structuredClone(good),'release'),accepted);
 assert.equal(readFileSync(snapshots,'utf8'),saved);
 const logBefore=readFileSync(log,'utf8');
 const rejected=[row('BRUSH-Stretch','Feil'),row('ICON-Pen','Mangler'),row('BRUSH-Double','Feil'),row('NEW','Feil')];
 for(let attempt=0;attempt<2;attempt++){
  assert.throws(()=>check(structuredClone(rejected),'broken'),/Lost BRUSH-Halve/);
  const record=readHistory();
  assert.deepEqual(record.builds,accepted.builds);
  assert.deepEqual(record.rejected,[{
   build:'broken',against:'release',regressions:['BRUSH-Stretch','ICON-Pen'],
   newFailures:['BRUSH-Double','NEW'],other:['Lost BRUSH-Halve'],superseded:false
  }]);
  assert.equal(readFileSync(log,'utf8'),logBefore);
  assert.deepEqual(load(results).results,good);
  assert.equal(load('dist_test/iv/rejected.json').results[0].resolution,'Gjenåpnet');
 }
 const changed=structuredClone(good);
 changed[0].expected='B';
 assert.throws(()=>check(changed,'weakened'),/Changed expectation BRUSH-Stretch/);
 assert.deepEqual(readHistory().rejected.at(-1).other,['Changed expectation BRUSH-Stretch']);
 assert.deepEqual(readHistory().rejected.at(-1).regressions,[]);
 const restored=check(structuredClone(good),'release');
 assert.ok(restored.rejected.every(r=>!r.superseded));

 const next=structuredClone(good);
 next[3].status='Bestått';
 const after=check(next,'next');
 save(results,{build:'next',results:next});
 assert.ok(after.rejected.every(r=>r.superseded));
 assert.equal(after.builds.length,4);
 assert.equal(after.builds.at(-1).regressions,0);
 assert.equal(after.builds.at(-1).newFailures,0);
 assert.equal(after.builds.at(-1).counts['Bestått'],3);
 assert.equal(load(snapshots).builds.at(-1).statuses['BRUSH-Double'],'Bestått');
 assert.equal(next[3].firstSeen,'broken');
 assert.equal(next[3].fixedIn,'next');
 assert.equal(next[3].change,'Kodefunn → Bestått');
 assert.deepEqual(check(structuredClone(next),'next'),after);
 // New tests can be added without changing the app build. Refresh only the
 // matching entry and keep counts for earlier builds intact.
 const updated=check([...structuredClone(next),row('BRUSH-Double_Horiz','Bestått')],'next');
 assert.deepEqual(updated.builds.slice(0,-1),after.builds.slice(0,-1));
 assert.equal(updated.builds.at(-1).counts['Bestått'],4);
 assert.equal(updated.builds.at(-1).functionCounts.tested,after.builds.at(-1).functionCounts.tested+1);
 assert.deepEqual(load(baseline).results,initial);
 const failed=incomplete('probe','ivInteractions.mjs');
 assert.equal(failed.last.build,'next');
 assert.equal(failed.history.rejected.at(-1).incomplete,true);
 assert.equal(failed.history.rejected.at(-1).regressions.length,0);
 const video={id:'ORDER-Brush/Size',status:'Bestått',source:'IV-video.md · B'};
 assert.deepEqual(compare([video],[{...video,source:'check'}]),['Lost reference ORDER-Brush/Size']);
 assert.deepEqual(compare([{...video,status:'Funnet'}],[video]),[]);
 console.log('IV history and rejection checks passed');
}finally{
 process.chdir(cwd);
 rmSync(dir,{recursive:true,force:true});
}
