import {readFileSync,existsSync,writeFileSync,mkdirSync,renameSync} from 'node:fs';
import assert from 'node:assert/strict';
import {metrics,describe} from './ivMetrics.mjs';
const log='docs/IV-history.json', snapshots='docs/IV-builds.json';
const load=file=>JSON.parse(readFileSync(file,'utf8'));
const save=(file,value)=>{
 const tmp=file+'.'+process.pid+'.tmp';
 writeFileSync(tmp,JSON.stringify(value,null,2)+'\n');
 renameSync(tmp,file);
};
const currentID=id=>id.replace('Brush>Size>Set_size','Extras>Transform>Set_size');
const bad=r=>['Feil','Mangler'].includes(r.status);
export function compare(previous,current){
 const table=new Map(current.map(r=>[r.id,r])),issues=[],failed=new Set();
 assert.equal(table.size,current.length,'Duplicate IDs');
 for(const old of previous){
  if(bad(old))failed.add(currentID(old.id));
  const r=table.get(currentID(old.id));
  if(!r){
   if(/^FIELD-Color>Palette>(Mixer|Arrange)\/Delete_range-submit-1$/.test(old.id))continue;
   issues.push('Lost '+old.id);continue;
  }
  if(old.status==='Bestått'&&r.status!=='Bestått')issues.push('Regression '+old.id);
  if(old.status==='Bestått'&&JSON.stringify(old.expected)!==JSON.stringify(r.expected))issues.push('Changed expectation '+old.id);
  if(old.status==='Funnet'&&!['Funnet','Bestått'].includes(r.status))issues.push('Missing '+old.id);
  if(describe(old).reference&&!describe(r).reference)issues.push('Lost reference '+old.id);
 }
 for(const r of current)if(bad(r)&&!failed.has(r.id))issues.push('New failure '+r.id);
 return issues;
}

// Lost evidence and changed expectations still block the report. A confirmed regression
// additionally needs a failing observation for a previously successful check.
function failures(previous,rows){
 const regressions=[],newFailures=[];
 for(const r of rows){
  if(!bad(r))continue;
  const before=previous.get(r.id);
  if(before==='Bestått'||before==='Funnet')regressions.push(r.id);
  else if(!bad({status:before}))newFailures.push(r.id);
 }
 return {regressions,newFailures};
}

function record(builds,{build,results}){
 const index=builds.findIndex(b=>b.build===build);
 const previous=index<0?builds.at(-1):builds[index-1];
 const rows=previous?.statuses;
 const changes=rows&&failures(new Map(Object.entries(rows).map(([id,status])=>[currentID(id),status])),results);
 const {total,tested,passed}=metrics(results).functional;
 const snapshot={
  build,total:results.length,
  counts:Object.fromEntries(Object.entries(Object.groupBy(results,r=>r.status)).map(([status,items])=>[status,items.length])),
  functionCounts:{total,tested,passed},
  fixed:results.filter(r=>r.resolution==='Rettet').length,
  open:results.filter(bad).length,
  regressions:changes?.regressions.length??null,newFailures:changes?.newFailures.length??null,
  statuses:Object.fromEntries(results.map(r=>[r.id,r.status]))
 };
 if(index<0)builds.push(snapshot);
 else builds[index]=snapshot;
}

function state(){
 const base=load('docs/IV-baseline.json');
 const last=existsSync('docs/IV-results.json')?load('docs/IV-results.json'):base;
 const history=existsSync(log)?load(log):{};
 const ledger=existsSync(snapshots)?load(snapshots):{builds:[],rejected:[]};
 const {builds}=ledger;
 // The old log only counted resolutions. Do not infer missing totals, rates
 // or regressions from a newer register, even if many IDs look identical.
 if(!builds.length)record(builds,base);
 for(const [build,items] of Object.entries(history)){
  if(builds.some(b=>b.build===build))continue;
  const values=Object.values(items);
  builds.push({build,total:null,counts:null,functionCounts:null,
   fixed:values.filter(v=>v==='Rettet').length,open:values.filter(v=>v==='Åpen'||v==='Gjenåpnet').length,
   regressions:null,newFailures:null});
 }
 if(!builds.some(b=>b.build===last.build&&b.statuses))record(builds,last);
 return {base,last,history,ledger};
}

// Keep the ID-level snapshots out of the embedded dashboard.
function summary({builds,rejected}){
 return {builds:builds.map(({statuses,...entry})=>entry),rejected};
}
export function readHistory(){
 return summary(state().ledger);
}

// An aborted probe or missing evidence never counts as a passed run or product defect.
export function incomplete(build,step){
 const {last,ledger}=state();
 const attempt={build,against:last.build,regressions:[],newFailures:[],other:[step],incomplete:true,superseded:false};
 if(JSON.stringify(ledger.rejected.at(-1))!==JSON.stringify(attempt))ledger.rejected.push(attempt);
 save(snapshots,ledger);
 return {last,history:summary(ledger)};
}

export function check(data,build,validate=()=>{}){
 const {base,last,history,ledger}=state();
 const missed=[...new Set([...compare(base.results,data),...compare(last.results,data)])];
 const previous=new Map(last.results.map(r=>[r.id,r]));
 const original=new Map(base.results.map(r=>[r.id,r]));
 for(const r of data){
  const old=previous.get(r.id);
  const before=last.build===build?(old?.previousStatus??original.get(r.id)?.status):old?.status;
  r.previousStatus=before??'Ny';
  r.change=r.previousStatus==='Ny'?'Ny':before!==r.status?before+' → '+r.status:undefined;
  const verifiedOrder=r.id.startsWith('ORDER-')&&original.get(r.id)?.status==='Kandidat'&&r.status==='Bestått';
  if(verifiedOrder)r.firstSeen=base.build;
  const failed=ledger.rejected.find(a=>!a.superseded&&[...a.newFailures,...a.regressions].includes(r.id));
  if(failed&&r.status==='Bestått')r.firstSeen??=old?.firstSeen||failed.build;
  if(!r.firstSeen&&!old?.firstSeen&&!bad(old||{})&&!bad(r))continue;
  r.firstSeen??=old?.firstSeen|| (bad(old||{})?last.build:build);
  r.lastChecked=build;
  r.fixedIn=old?.fixedIn;
  if(bad(r))r.resolution=r.fixedIn?'Gjenåpnet':old?.resolution==='Til kontroll'?'Til kontroll':'Åpen';
  else if(r.status==='Bestått'){r.resolution='Rettet';r.fixedIn??=build}
  else r.resolution='Til kontroll';
 }
 if(missed.length){
  const {regressions,newFailures}=failures(new Map(last.results.map(r=>[currentID(r.id),r.status])),data);
  const classified=new Set([...regressions,...newFailures]);
  const other=missed.filter(issue=>!classified.has(currentID(issue.replace(/^(Regression|Missing|New failure) /,''))));
  const attempt={build,against:last.build,regressions,newFailures,other,superseded:false};
  mkdirSync('dist_test/iv',{recursive:true});
  save('dist_test/iv/rejected.json',{...attempt,missed,results:data});
  if(JSON.stringify(ledger.rejected.at(-1))!==JSON.stringify(attempt))ledger.rejected.push(attempt);
  save(snapshots,ledger);
  throw Error(missed.join('\n'));
 }
 validate(data);
 history[base.build]??=Object.fromEntries(base.results.filter(bad).map(x=>[x.id,'Åpen']));
 history[build]=Object.fromEntries(data.filter(x=>x.resolution).map(x=>[x.id,x.resolution]));
 record(ledger.builds,{build,results:data});
 for(const attempt of ledger.rejected){
  if(build!==last.build||build===attempt.build)attempt.superseded=true;
 }
 save(log,history);
 save(snapshots,ledger);
 return summary(ledger);
}
