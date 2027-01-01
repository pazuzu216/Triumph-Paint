'use strict';
const $=s=>document.querySelector(s);
const {build,history:ledger,groups,stats,rows}=JSON.parse($('#data').textContent);
const f=stats.functional,ui=stats.visual;
const fmt=x=>typeof x==='string'?x:JSON.stringify(x)??'–';
const pct=n=>n==null?'–':(100*n).toLocaleString('nb-NO',{maximumFractionDigits:1})+' %';
const ratio=s=>s.passed+' / '+s.tested;
const bad=r=>r.status==='Feil'||r.status==='Mangler';
const tested=r=>bad(r)||r.status==='Bestått';
const selections={
 untested:['Uten målt utfall',r=>!tested(r)],
 tested:['Med målt utfall',tested],
 shared:['Delt måling',r=>!!r.sharedProbe],
 exercises:['Eget testmotiv',r=>r.id.startsWith('FX-')&&tested(r)],
 failed:['Bekreftede avvik',bad],
 reference:['Sammenlignet med Amiga',r=>!!r.reference],
 unverified:['Uten Amiga-sammenligning',r=>!r.reference],
 fixed:['Rettet',r=>r.resolution==='Rettet'],
 changed:['Endret siden sist',r=>!!r.change]
};
function add(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text!=null)el.textContent=text;
 parent.append(el);
 return el;
}
function link(parent,text,filter,cls){
 const a=add(parent,'a',text,cls);
 a.href=typeof filter==='string'?filter:'#register?'+new URLSearchParams(filter);
 return a;
}
function table(parent,labels){
 const t=add(add(parent,'div',null,'tablebox'),'table');
 const head=add(add(t,'thead'),'tr');
 for(const label of labels)add(head,'th',label).scope='col';
 return add(t,'tbody');
}
$('#build').textContent='Bygg '+build;
function overview(){
 const h=$('#health');
 link(h,stats.all.failed+' bekreftede avvik',{selection:'failed'},stats.all.failed?'danger':'');
 link(h,stats.all.fixed+' rettet',{selection:'fixed'});
 link(h,stats.all.candidates+' kandidater',{state:'Kandidat'});
 link(h,stats.originals.untested+' åpne originalkontroller',{group:'originals',selection:'untested'});
 link(h,rows.length.toLocaleString('nb-NO')+' rader i registeret','#register');

 const panel=$('#coverage'),base={group:'functional'};
 const heading=add(panel,'div',null,'line');
 add(heading,'h2','Handlinger med målt utfall');
 link(heading,'Om tallene','#method');
 const row=add(panel,'div',null,'line');
 add(add(row,'div',f.tested,'big'),'small',' / '+f.total);
 add(row,'div',pct(f.coverage),'sub');
 const bar=add(panel,'div',null,'bar'),key=add(panel,'div',null,'key');
 bar.setAttribute('aria-hidden','true');
 for(const [status,field,label] of [['Bestått','passed','Bestått'],['Feil','failed','Feilet'],['Delvis','partial','Delvis testet'],['Kodefunn','code','Kun kodefunn'],['Uavklart','unknown','Uavklart']]){
  if(!f[field])continue;
  add(bar,'div',null,field).style.flex=f[field];
  const a=link(key,'',status==='Feil'?{...base,selection:'failed'}:{...base,state:status});
  add(a,'i',null,'dot '+field);
  add(a,'span',label);
  add(a,'b',f[field]);
 }
 const pass=add(panel,'p');
 if(f.tested)link(pass,ratio(f)+' bestått ('+pct(f.passRate)+')',{...base,selection:'tested'});
 if(f.tested)pass.append(' blant handlingene med målt utfall.');
 const p=add(panel,'p');
 if(f.untested)link(p,f.untested+' handlinger mangler målt utfall.',{...base,selection:'untested'});
 else link(p,'Alle registrerte PWA-handlinger har et målt utfall.',{...base,selection:'tested'});
 p.append(' Dekningen viser hvor mye vi har testet. Hvor mange funksjoner som er fullt implementert, er ukjent.');

 const shared=rows.filter(selections.shared[1]).length;
 if(shared)link(add(panel,'p'),shared+' handlinger deler måling med en annen ID.',{...base,selection:'shared'});
 const exercises=rows.filter(selections.exercises[1]).length;
 if(exercises)link(add(panel,'p'),exercises+' animasjonsøvelser bruker egne testmotiver.',{...base,selection:'exercises'});
 const comp=$('#comparison');
 add(comp,'h2','Samsvar med Deluxe Paint IV');
 add(comp,'p',f.reference.tested?'Resultatene gjelder bare de sammenlignede handlingene.':'Ingen handlinger er sammenlignet direkte med et målt resultat fra Amiga. Samlet likhet er ukjent.');
 const stat=(label,value,filter)=>{
  const tr=add(comp,'div',null,'line');add(tr,'span',label);link(tr,value,filter);
 };

 stat('Sammenlignet med Amiga',f.reference.tested+' / '+f.total,{...base,selection:'reference'});
 if(f.reference.tested)stat('Samsvar i sammenlignede handlinger',ratio(f.reference),{...base,selection:'reference'});
 stat('Grensesnitt målt mot original',ui.reference.tested+' / '+ui.total,{group:'visual',selection:'reference'});
 if(ui.reference.tested)stat('Samsvar i disse målingene',ratio(ui.reference),{group:'visual',selection:'reference'});
 stat('Uten direkte sammenligning',f.total-f.reference.tested+' handlinger',{...base,selection:'unverified'});
 link(comp,'Se originalmaterialet →','IV-video.md');
}
function areas(group){
 const controls=$('#switches'),content=$('#areas');
 controls.replaceChildren();content.replaceChildren();
 for(const [id,label] of Object.entries(groups)){
  const b=add(controls,'button',label+' · '+stats[id].total);
  b.setAttribute('aria-pressed',group===id);
  b.onclick=()=>{areas(id);$('#switches [aria-pressed=true]').focus({preventScroll:true})};
 }
 const intro={
  functional:f.untested?'Størst antall handlinger uten målt utfall vises først. Klikk på et tall for å se hvilke handlinger det gjelder.':'Alle registrerte handlinger er prøvd. Klikk på et tall for å se målingene.',
  visual:'«Funnet» gjelder synlige elementer. Originalkontrollene omfatter menyrekkefølge og mål på skjermen. Dialoger og ikoner trenger egne visuelle sammenligninger.',
  supplementary:'Ekstra prøver av enkeltutfall og tidligere feil. Flere kan gjelde samme handling.',
  originals:'Disse kontrollene trenger blant annet originalfiler, referansebilder eller utskrifter.',
  adaptations:'Avtalte avvik for moderne maskiner holdes utenfor funksjonsdekningen.'
 };
 const p=add(content,'p',intro[group]+' ');
 link(p,'Vis hele gruppen →',{group});
 const full=group==='functional',vis=group==='visual';
 const cols=full?['Område','Dekning','Prøvd','Uten prøve','Bestått','Feil','Amiga']:
  vis?['Område','Registrert','Funnet','Bestått','Feil','Mot original']:
  group==='adaptations'?['Område','Valgt']:['Område','Registrert','Bestått','Feil','Uten prøve'];
 const body=table(content,cols);
 for(const a of stats[group].areas){
  const tr=add(body,'tr'),base={group,area:a.name};
  const name=add(tr,'th');name.scope='row';link(name,a.name,base);
  const cell=(value,filters={})=>link(add(tr,'td'),value,{...base,...filters});
  if(full){
   const td=add(tr,'td');
   const meter=add(td,'span',null,'meter');add(meter,'i').style.width=100*a.coverage+'%';
   td.append(pct(a.coverage));
   cell(a.tested+' / '+a.total,{selection:'tested'});
   cell(a.untested,{selection:'untested'});
  }else cell(a.total);
  if(group==='adaptations')continue;
  if(vis)cell(a.found,{state:'Funnet'});
  cell(a.passed,{state:'Bestått'});cell(a.failed,{selection:'failed'});
  if(full||vis)cell(a.reference.tested,{selection:'reference'});
  else cell(a.untested,{selection:'untested'});
 }
}
function timeline(){
 const t=$('#timeline');
 add(t,'p','Registrerte målinger i byggerekkefølge. En strek betyr at grunnlaget mangler. Rettede feil er samlet antall i bygget.');
 const body=table(t,['Bygg','Handlinger prøvd','Dekning','Bestått av prøvde','Åpne feil','Rettet','Nye feil','Regresjoner']);
 for(const b of ledger.builds){
  const tr=add(body,'tr'),c=b.functionCounts;
  add(add(tr,'th'),'code',b.build+(b.build===build?' · vist':''));
  for(const v of [c?c.tested+' / '+c.total:null,c?.total?pct(c.tested/c.total):null,c?ratio(c):null,b.open,b.fixed,b.newFailures,b.regressions])add(tr,'td',v??'–');
 }
 const initial=ledger.builds.find(b=>b.functionCounts?.total),latest=ledger.builds.find(b=>b.build===build);
 if(initial&&latest?.functionCounts?.total&&initial!==latest){
  const now=latest.functionCounts,then=initial.functionCounts;
  const delta=100*(now.tested/now.total-then.tested/then.total);
  const summary=add(t,'article');
  add(summary,'h2','Siden første måling');
  const diff=delta.toLocaleString('nb-NO',{maximumFractionDigits:1,signDisplay:'exceptZero'});
  const trend=delta===0?'Testdekningen er uendret på '+pct(now.tested/now.total):'Testdekningen gikk fra '+pct(then.tested/then.total)+' til '+pct(now.tested/now.total)+' ('+diff+' prosentpoeng)';
  add(summary,'p',trend+'. Antall åpne feil gikk fra '+initial.open+' til '+latest.open+'.');
  if(then.total!==now.total)add(summary,'p','Testgrunnlaget har endret seg fra '+then.total+' til '+now.total+' handlinger. Oppstart via Workbench og Shell ligger under Tilpasninger.');
  link(summary,'Vis endrede rader i siste måling →',{selection:'changed'});
 }
 add(t,'h2','Avviste målinger');
 add(t,'p','En regresjon er en tidligere bestått eller funnet kontroll som nå feiler eller mangler. Tapte målinger og endrede forventninger vises separat. En avvisning beholder forrige godkjente resultat i oversikten.');
 const active=ledger.rejected.filter(a=>!a.superseded);
 if(active.length){
  const warning=add($('#warning'),'article');
  const recent=active.at(-1);
  add(warning,'strong',(recent.incomplete?'Ufullstendig kontroll':'Ny måling avvist')+' · '+recent.build,'danger');
  warning.append(' Oversikten viser siste godkjente bygg. ');
  link(warning,'Se årsakene','#history');
 }
 if(!ledger.rejected.length)add(t,'p','Ingen avviste målinger er lagret.');
 for(const a of [...ledger.rejected].reverse()){
  const card=add(t,'article');
  add(card,'h3',a.build+' mot '+a.against+(a.superseded?' · etterfulgt av godkjent måling':a.incomplete?' · ufullstendig':' · avvist'));
  for(const [label,list] of [['Regresjoner',a.regressions],['Nye feil',a.newFailures],['Andre kontrollbrudd',a.other]]){
   add(card,'strong',label+' · '+list.length);
   const ul=add(card,'ul');
   for(const issue of list)add(ul,'li',issue);
  }
 }
}
const filters=$('#filters');
const fields={group:'group',area:'area',state:'status',resolution:'resolution',change:'change',level:'priority'};
const labels={group:'Alle grupper',area:'Alle områder',state:'Alle statuser',resolution:'Alle feilstatuser',change:'Alle endringer',level:'Alle prioriteter',selection:'Alle utvalg'};
function fill(id,list){
 const s=$('#'+id),value=s.value;
 s.replaceChildren(new Option(labels[id],''));
 for(const [v,label] of list)s.add(new Option(label,v));
 s.value=list.some(([v])=>v===value)?value:'';
}
function fillField(id){
 const group=$('#group').value;
 const options=new Set(rows.filter(r=>id!=='area'||!group||r.group===group).map(r=>r[fields[id]]).filter(Boolean));
 if(id==='state')for(const v of ['Kandidat','Bestått','Funnet'])options.add(v);
 fill(id,[...options].sort((a,b)=>a.localeCompare(b,'nb')).map(v=>[v,v]));
}
fill('group',Object.entries(groups));
for(const id of Object.keys(fields))if(id!=='group')fillField(id);
fill('selection',Object.entries(selections).map(([v,[label]])=>[v,label]));
const searchable=rows.map(r=>JSON.stringify(r).toLocaleLowerCase('nb'));
let matches=[],limit=50;
function draw(){
 const list=$('#entries');list.replaceChildren();
 $('output').textContent=matches.length+' av '+rows.length+' rader';
 $('#more').hidden=matches.length<=limit;
 $('#download').disabled=!matches.length;
 if(!matches.length)add(list,'p','Ingen treff med dette utvalget.');
 for(const r of matches.slice(0,limit)){
  const d=add(list,'details'),s=add(d,'summary');
  add(s,'b',r.status,r.status);
  const title=add(s,'span',r.area+' · '+(r.action||r.steps));
  add(title,'small',[r.id,groups[r.group],r.priority,r.resolution,r.reference].filter(Boolean).join(' · '));
  const dl=add(d,'dl');
  function field(label,value){
   add(dl,'dt',label);return add(dl,'dd',fmt(value));
  }
  if(r.areaName!==r.area)field('Plassering',r.areaName);
  if(r.action&&r.action!==r.steps)field('Prøve',r.steps);
  if(r.group==='functional'&&!tested(r)){
   field('Neste kontroll',r.status==='Delvis'?'Prøv handlingen separat fra den tilknyttede delprøven.':r.status==='Kodefunn'?'Kontroller hva handlingen gjør med bildet eller programtilstanden, og sammenlign med IV.':'Finn en referanse for handlingen og beskriv forventet resultat før testing.');
  }
  field('Forventet',r.expected);field('Observert',r.actual);
  field('Kilde',r.source);field('Side / tidskode',r.pages);
  const ref=field('Amiga-grunnlag',r.reference||'Ingen direkte sammenligning registrert');
  if(r.reference?.startsWith('Opptak'))link(ref,' · Se tidskode','IV-video.md');
  if(r.reference?.startsWith('Originalbilde'))link(ref,' · Se original','https://datagubbe.se/dpaint/img/zoom__x.png');
  if(r.sharedProbe)field('Delt måling',r.sharedProbe);
  if(r.amigaReference)field('Referanse',r.amigaReference.source);
  if(r.id.startsWith('FIELD-')||r.id.startsWith('VIEW-')){
   const file=r.kind==='dialog'?r.areaName.replaceAll('>','-'):'main-'+r.id.slice(5);
   link(field('RC2',''),'Skjermbilde','iv-shots/'+encodeURIComponent(file)+'.png');
  }
  if(r.status==='Delvis'){
   const id=r.actual.match(/IV-\d+/)?.[0];
   if(id)link(field('Delprøve',''),id,{query:id});
  }
  if(r.change)field('Endring',r.change);
  if(r.firstSeen)field('Først sett',r.firstSeen);
  if(r.fixedIn)field('Rettet i',r.fixedIn);
  if(r.lastChecked)field('Sist kontrollert',r.lastChecked);
 }
}
function filter(){
 const q=$('#query').value.toLocaleLowerCase('nb').trim();
 const match=selections[$('#selection').value]?.[1];
 const conditions=Object.entries(fields).map(([id,k])=>[k,$('#'+id).value]).filter(([,v])=>v);
 matches=rows.filter((r,i)=>(!match||match(r))&&conditions.every(([k,v])=>r[k]===v)&&searchable[i].includes(q));
 limit=50;draw();
}
filters.oninput=e=>{
 if(e.target.id==='group')fillField('area');
 filter();
 const params=new URLSearchParams();
 for(const el of filters.elements)if(el.value)params.set(el.id,el.value);
 history.replaceState(null,'','#register'+(params.size?'?'+params:''));
};
filters.onsubmit=e=>e.preventDefault();
$('#reset').onclick=()=>{location.hash='register';filters.reset();fillField('area');filter()};
$('#more').onclick=()=>{limit+=100;draw()};
$('#download').onclick=()=>{
 const results=matches.map(({areaName,...r})=>({...r,categoryArea:r.area,area:areaName}));
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify({build,results},null,2)],{type:'application/json'}));
 a.download='IV-'+build+'-utvalg.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
function navigate(){
 let [page,values]=location.hash.slice(1).split('?');
 if(!['register','overview','history','method'].includes(page))page='overview';
 for(const el of document.querySelectorAll('main>section'))el.hidden=el.dataset.page!==page;
 for(const a of document.querySelectorAll('nav a')){
  if(a.hash==='#'+page)a.setAttribute('aria-current','page');
  else a.removeAttribute('aria-current');
 }
 if(page==='register'){
  const params=new URLSearchParams(values);
  filters.reset();
  for(const el of filters.elements){
   if(el.id==='area')fillField('area');
   if(params.has(el.id))el.value=params.get(el.id);
  }
  filter();
 }
 window.scrollTo(0,0);
}
overview();areas('functional');timeline();
window.addEventListener('hashchange',navigate);navigate();
