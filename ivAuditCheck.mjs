import {suites} from './ivSuites.mjs';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {rows,findings} from './ivRegister.mjs';
const all=[...rows,...findings];
assert.equal(new Set(all.map(r=>r.id)).size,all.length);
for(const r of all)assert.ok(r.pages&&r.area&&r.steps&&r.expected,r.id);
// One 1-bit pixel, two base colors and one extra. No app encoder used.
const dir=mkdtempSync(join(tmpdir(),'iv-compare-'));
const a=join(dir,'a.iff'),b=join(dir,'b.iff');
const chunk=(tag,data)=>{const n=Buffer.alloc(4);n.writeUInt32BE(data.length);return Buffer.concat([Buffer.from(tag),n,data,Buffer.alloc(data.length%2)])};
function sample(flags,extra=42){
 const camg=Buffer.alloc(4);camg.writeUInt32BE(flags);
 return chunk('FORM',Buffer.concat([Buffer.from('ILBM'),
  chunk('BMHD',Buffer.from('0001000100000000010000000000010100010001','hex')),
  chunk('CAMG',camg),chunk('CMAP',Buffer.from([0,0,0,255,255,255,extra,0,0])),chunk('BODY',Buffer.alloc(2))]));
}
try{
 writeFileSync(a,sample(0x21000));
 for(const [change,field] of [[0,null],[0x30000,'monitor'],[4,'lace'],[0x8000,'hires'],[0,'colorSet']]){
  writeFileSync(b,sample(0x21000^change,field==='colorSet'?99:42));
  const out=spawnSync(process.execPath,['compare-iv.mjs',a,b],{encoding:'utf8'});
  assert.equal(out.status,field?1:0,out.stderr);
  const diff=JSON.parse(out.stdout);
  if(field)assert.ok(diff.fields[field]||diff[field],field);
 }
 console.log('Register and independent ILBM checks passed');
}finally{rmSync(dir,{recursive:true,force:true})}
import {compare} from './ivGuard.mjs';
const ok={id:'IV-01',status:'Bestått',expected:'active only'};
assert.deepEqual(compare([ok],[ok]),[]);
assert.throws(()=>compare([ok],[ok,ok]),/Duplicate IDs/);
assert.deepEqual(compare([ok],[{...ok,id:'IV-02'}]),['Lost IV-01']);
assert.deepEqual(compare([ok],[{...ok,expected:'any'}]),['Changed expectation IV-01']);
assert.deepEqual(compare([ok],[{...ok,status:'Feil'}]),['Regression IV-01','New failure IV-01']);
assert.deepEqual(compare([{...ok,status:'Kandidat'}],[]),['Lost IV-01']);
import {missingControls} from './ivRegister.mjs';
const missing=missingControls({'Picture>Quit':[{name:'Quit'},{name:'Cancel'}]});
assert.deepEqual(missing.filter(r=>r.path==='Picture>Quit'),[{path:'Picture>Quit',name:'Save'}]);

let first=18;
for(const suite of suites){
 assert.equal(suite.first,first);
 assert.ok(suite.last>=first);
 first=suite.last+1;
}
assert.equal(new Set(suites.map(s=>s.name)).size,suites.length);
