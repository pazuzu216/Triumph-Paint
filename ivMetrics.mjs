import {rows as catalog} from './ivRegister.mjs';

// Only the independently named actions in the register belong in this denominator.
// Additional probes can overlap an action or measure just one detail of it.
const actions=new Map(catalog.filter(r=>r.kind==='handling').map(r=>[r.id,r]));
export const groups={
 functional:'Handlinger', supplementary:'Tilleggsprøver', visual:'Grensesnitt',
 originals:'Originaldata', adaptations:'Tilpasninger'
};
const uiKinds={meny:'Menyer',dialog:'Dialoger',hint:'Tastehint',utseende:'Skjerm og ikoner'};
const bad=r=>r.status==='Feil'||r.status==='Mangler';
const checked=r=>r.status==='Bestått'||bad(r);
export function category(r){
 if(actions.has(r.id))return 'functional';
 if(r.kind==='original')return 'originals';
 if(r.kind==='valg')return 'adaptations';
 if(Object.hasOwn(uiKinds,r.kind))return 'visual';
 return 'supplementary';
}

export function describe(r){
 const group=category(r), item=actions.get(r.id);
 const area=item?.area||uiKinds[r.kind]||r.area;
 // Explicit, limited reference comparisons. A page number alone isn't an Amiga run.
 let reference;
 if(checked(r)){
  if(r.id.startsWith('ORDER-')&&r.source?.startsWith('IV-video.md'))reference='Opptak · menyrekkefølge';
  else if(r.id==='VIEW-320'&&r.source==='ivSurface.mjs')reference='Originalbilde · skjermmål';
  else if(r.amigaReference?.source&&r.amigaReference?.scope)reference='Amiga · '+r.amigaReference.scope;
 }
 return {group,area,reference,action:item?.steps};
}

function tally(list){
 const count=f=>list.filter(f).length;
 const total=list.length,passed=count(r=>r.status==='Bestått'),failed=count(bad),tested=passed+failed;
 return {total,passed,failed,tested,untested:total-tested,partial:count(r=>r.status==='Delvis'),
  code:count(r=>r.status==='Kodefunn'),unknown:count(r=>r.status==='Uavklart'),
  found:count(r=>r.status==='Funnet'),candidates:count(r=>r.status==='Kandidat'),
  fixed:count(r=>r.resolution==='Rettet'),coverage:total?tested/total:null,
  passRate:tested?passed/tested:null};
}

export function metrics(results){
 const grouped=Object.groupBy(results,category);
 const summary={all:tally(results)};
 for(const key of Object.keys(groups)){
  const list=grouped[key]||[];
  const areas=Object.groupBy(list,r=>describe(r).area);
  summary[key]={...tally(list),reference:tally(list.filter(r=>describe(r).reference)),
   areas:Object.entries(areas).map(([name,subset])=>({name,...tally(subset),
    reference:tally(subset.filter(r=>describe(r).reference))}))
    .sort((a,b)=>b.untested-a.untested||a.name.localeCompare(b.name,'nb'))};
 }
 return summary;
}

export function validateCatalog(results){
 const ids=new Set(results.map(r=>r.id));
 if(ids.size!==results.length)throw Error('Duplikat i kontrollregisteret');
 for(const id of actions.keys())if(!ids.has(id))throw Error('Handling mangler i resultatet: '+id);
 for(const r of results){
  if(!['Bestått','Feil','Mangler','Uavklart','Kodefunn','Delvis','Valgt','Kandidat','Funnet'].includes(r.status))throw Error('Ukjent status: '+r.status);
  if(r.amigaReference&&(!r.amigaReference.source||!r.amigaReference.scope||!checked(r)))throw Error('Ufullstendig Amiga-sammenligning: '+r.id);
 }
}

export function percent(n){
 return n==null?'–':(100*n).toLocaleString('nb-NO',{maximumFractionDigits:1})+' %';
}
