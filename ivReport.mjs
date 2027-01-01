import {suites} from './ivSuites.mjs';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {findings,rows,menus,missingControls} from './ivRegister.mjs';
import {legacy,evidence} from './ivEvidence.mjs';
import {traces} from './ivTrace.mjs';
import {check,readHistory} from './ivGuard.mjs';
import {metrics,percent,validateCatalog} from './ivMetrics.mjs';
import {index} from './ivIndex.mjs';
const dir='dist_test/iv/';
const {build,cases,ui}=JSON.parse(readFileSync(dir+'result.json'));
const old=evidence();
assert.ok(build&&ui.tree&&cases[17]?.length===29);
assert.ok(legacy.every(([, ,id])=>old[id]===true),'Incomplete evidence');
const data=[];
const add=(r,status,actual,source,priority=r.priority)=>data.push({...r,status,actual,source,priority});
for(const [i,r] of findings.entries()){
 const v=cases[Number(r.id.slice(3))];
 assert.equal(typeof v?.pass,'boolean',r.id);
 add(r,v.pass?'Bestått':'Feil',v.got,'ivAuditCases.mjs '+(i+1));
}
const aliases={
 'LINE-axis':'KEY-Shift_begrenser','OPEN-Text':'DIALOG-Choose_Font',
 'FLOW-18-copy':'MIX-Copy_til_indeks','FLOW-18-undo':'MIX-Undo','FLOW-18-ex':'MIX-Ex','FLOW-18-hsv':'MIX-HSV','FLOW-18-pad':'MIX-Copy_til_blandefelt',
 'FLOW-19-clear':'RANGE-Clear','FLOW-19-place':'RANGE-Plasser_farge','FLOW-19-undo':'RANGE-Undo','FLOW-19-random':'RANGE-Random',
 'FLOW-21-pick':'TOUR-Hent_et_utsnitt_som_pensel','FLOW-21-keep':'BR-Kopier_med_venstre_knapp','FLOW-21-x':'KEY-Alt+X_håndtak','FLOW-21-center':'BRUSH-Center',
 'FLOW-22-length':'CTRL-Endre_antall','FLOW-22-1':'CTRL-Forrige','FLOW-22-2':'CTRL-Neste','FLOW-22-Shift+Digit1':'CTRL-Første','FLOW-22-Shift+Digit2':'CTRL-Siste','FLOW-22-fps':'CTRL-Set_Rate','FLOW-22-add':'CTRL-Legg_til',
 'FLOW-23-PAL':'PAGE-PAL','FLOW-23-Std':'PAGE-Std_overscan','FLOW-23-Max':'PAGE-Max_overscan',
 'FLOW-26-remake':'MASK-Remake_etter_nytt_strøk','FLOW-26-invert':'MASK-Invert','FLOW-27-fine':'MASK-HAM_Fine_Tune',
 'FLOW-28-cancel':'KEY-Space_stopper','FLOW-29-return':'KEY-J_bytter_side','FLOW-29-front':'PAGE-Flett_foran'
};
for(const name of ['Halve','Double','Double Horiz','Double Vert'])aliases['FLOW-21-'+name]='BRUSH-'+name.replaceAll(' ','_');
for(const [en,no] of [['Rectangle','Rektangel'],['Circle','Sirkel'],['Ellipse','Ellipse']]){
 aliases['BODY-'+en+'-1']='SHAPE-'+no+'-Fylt';
 aliases['BODY-'+en+'-0']='SHAPE-'+no+'-Åpen';
}
function measured(r,source){
 const id=aliases[r.id]||r.id;
 const item=rows.find(x=>x.id===id);
 if(aliases[r.id])assert.ok(item,id);
 add({...r,id,area:item?.area||r.area,kind:'handling'},r.pass?'Bestått':'Feil',r.actual,source,r.pass?null:'P2');
}
for(const r of cases[17])measured(r,'ivGestures.mjs');
for(const {name:suite,file,first,last,signed} of suites){
 const batch=JSON.parse(readFileSync('dist_test/iv-'+suite+'/result.json'));
 assert.equal(batch.build,build,suite+' build mismatch');
 if(signed)assert.equal(batch.caseHash,createHash('sha256').update(readFileSync(file)).digest('hex'),'Run --'+suite+' again');
 for(let i=first;i<=last;i++){
  const tests=batch.cases[i];
  assert.ok(Array.isArray(tests)&&tests.length,tests?.error||'Missing action '+i);
  for(const r of tests)measured(r,file+' '+i);
 }
}
const ref=rows.filter(r=>r.kind==='handling');
for(const [name,marker,id,expected] of legacy){
 const r=ref.find(r=>r.id===id);
 add({area:r?.area||'RC2',pages:r?.pages||'RC2',id:r?.id||'REG-'+id,steps:r?.steps||marker,expected,kind:'handling'},
  old[id]?'Bestått':'Uavklart',old[id]?'Kontrollpunkt bestått':'Mangler vellykket kontrollpunkt',name+'.mjs · '+marker);
}
// Some previously supplementary measurements exercise a catalog action directly.
// Keep the original ID for history and show the shared evidence on the action.
const direct={
 'TOUR-Lagre_og_åpne_igjen':'REG-INDEX',
 'TOOLS-Zoom':'DIALOG-Zoom_inn','TITLE-Koordinater':'PREF-Coords',
 'TOOLS-Punkt':'LEFT-Dot','TOOLS-Frihånd':'LEFT-Freehand','TOOLS-Linje':'LEFT-Line',
 'TOOLS-Sirkel':'FLOW-28-Circle','TOOLS-Ellipse':'FLOW-28-Ellipse',
 'TOOLS-Slett':'FLOW-28-clrRectangle','BR-Bytt_side':'FLOW-29-blank',
 'CTRL-Expanded':'FLOW-22-Expanded','CTRL-Compressed':'FLOW-22-Compressed',
 'PAGE-NTSC':'FLOW-23-NTSC','PAGE-Screen':'FLOW-23-Lo-Res','BR-Endre_oppløsning':'FLOW-23-Hi-Res',
 'PAGE-Flett_bak':'IV-06','KEY-Komma_pipette':'IV-13','PAGE-Mønster':'IV-15',
 'PLAYER-Spill_én_gang':'IV-09','PREF-Fast_FB':'IV-14','KEY-Ctrl_spor':'IV-03',
 'EFFECT-Merge':'IV-02','TITLE-Malemodus':'FLOW-24-Matte',
 'TITLE-Fyllprøve':'FLOW-25-Circular','BR-Juster_avstand':'SPACING-Every_Nth',
 'BR-Velg_transparent_hjørnefarge':'PREF-AutoTransp','MASK-Mal_område':'KEY-Ctrl+S_maler_stensil'
};
for(const [id,source] of Object.entries(direct)){
 const r=ref.find(x=>x.id===id),probe=data.find(x=>x.id===source);
 assert.ok(r&&probe&&['Bestått','Feil'].includes(probe.status),id);
 if(data.some(x=>x.id===id))continue;
 add({...r,steps:probe.steps,expected:probe.expected,sharedProbe:source},probe.status,probe.actual,probe.source+' · '+source,probe.priority);
}
for(const r of rows){
 if(data.some(x=>x.id===r.id))continue;
 if(r.kind==='meny'){
  const actual=ui.tree[r.area]||[],pos=actual.indexOf(r.expected);
  add(r,pos<0?'Mangler':'Funnet',pos<0?'Ingen treff':pos+1,'Menyplassering',pos<0?'P1':null);
 }else if(r.kind==='valg')add(r,'Valgt',r.area==='Plattformtilpasninger'?'Oppstart via AmigaOS er utenfor omfanget for nettappen.':'Vedtatt for Triumph Paint','RC2');
 else if(r.kind==='original')add(r,'Uavklart','Krever eget referansemateriale','Originalkontroll','P4');
 else if(traces.has(r.id))add(r,'Kodefunn','Utfallet er ikke isolert testet',traces.get(r.id));
 else if(r.id.startsWith('FX-'))add(r,'Uavklart','Øvelsen trenger motiv og referanserammer for sammenligning.','161–183','P4');
 else add(r,'Uavklart','Ingen entydig kobling fra manualen. Kontroller manuelt.','Manual','P2');
}
for(const [name,visible,icons] of ui.tools){
 const ok=visible&&icons>0;
 add({id:'ICON-'+name,pages:'185–206',area:'Verktøykasse',steps:name,expected:'Synlig knapp og ikon',kind:'utseende'},ok?'Funnet':'Mangler',[visible,icons],'ivSurface.mjs',ok?null:'P2');
}
for(const [width,boxes] of Object.entries(ui.layout)){
 const [bar,tools,canvas]=boxes,actual=[bar[3]-bar[1],tools[2]-tools[0],tools[0]-canvas[2],canvas[1]-bar[3]];
 const r={id:'VIEW-'+width,pages:'185,266',area:'Skjerm',steps:width+' px. Mål tittellinje, verktøybredde og to mellomrom.',expected:width==='320'?[11,25,0,0]:'Ingen glippe',kind:'utseende'};
 const ok=width==='320'?actual.join()==='11,25,0,0':actual.slice(2).every(v=>Math.abs(v)<=1);
 add(r,ok?'Bestått':'Feil',actual,'ivSurface.mjs',ok?null:'P2');
}
add({id:'IV-17',pages:'266',area:'Malemodus',steps:'Åpne nytt bilde ved bredde 320, 390, 1366 og 1920. Mål synligheten til modusfeltet.',expected:'Modus vises ved alle bredder.',kind:'utseende'},
 Object.values(ui.mode).every(Boolean)?'Bestått':'Feil',ui.mode,'ivSurface.mjs','P2');
for(const path of ui.extra)add({id:'EXTRA-'+path.replaceAll(' ','_'),area:'Menytillegg',pages:'208–266',steps:path,expected:'Kontroller mot originalmenyen og vedtak om Extras.',kind:'meny'},'Kandidat',path,'ivSurface.mjs','P3');
const videoMenus={
 'Brush/Size':'B 07:52,25','Anim/Frames':'B 17:11,25','Anim/Method':'A 56:32,25',
 'Color/Palette':'B 13:08,75','Effect/Stencil':'B 27:01,75',
 'Effect/LightTable':'B 11:52,66','Effect/Perspective':'A 38:36,75'
};
for(const path of ui.order)if(!videoMenus[path])add({id:'ORDER-'+path,pages:'208–266',area:'Menyrekkefølge',steps:path,expected:menus[path],kind:'meny'},'Kandidat',ui.tree[path],'ivSurface.mjs','P3');
for(const {path,name} of missingControls(ui.dialogs)){
 add({id:'MISSING-'+path+'/'+name,area:path,pages:'185–267',steps:'Åpne '+path,expected:name,kind:'dialog'},'Mangler','Kontroll uten treff. Kontroller mulig navnebytte.','ivSurface.mjs','P2');
}
for(const [path,list] of Object.entries(ui.dialogs)){
 const seen=new Map();
 for(const c of list){
  const key=path+'/'+c.name+'-'+c.type;
  seen.set(key,1+(seen.get(key)||0));
  const id='FIELD-'+key.replaceAll(' ','_')+'-'+seen.get(key);
  add({id,pages:'185–267',area:path,steps:c.name,kind:'dialog',expected:'Innenfor vinduet ved 1366 × 768'},
   c.outside?'Kandidat':'Funnet',c,'ivSurface.mjs',c.outside?'P2':null);
 }
}
for(const [command,key] of Object.entries(ui.keys)){
 add({id:'HINT-'+command.replaceAll(' ','_'),pages:'273–277',area:'Tastehint',steps:command,expected:'Registrert snarvei',kind:'hint'},'Funnet',key,'ivSurface.mjs');
}
assert.equal(new Set(data.map(r=>r.id)).size,data.length);
const fmt=v=>typeof v==='string'?v:JSON.stringify(v);
const line=(...cells)=>'| '+cells.map(c=>fmt(c??'–').replaceAll('|','&#124;').replaceAll('\n',' ')).join(' | ')+' |';
const reviewed=[];
const destinations={
 'Extras/Transform':['Set size','Rotate angle','Top left','Top right','Bottom left','Bottom right','IFF Data'],
 'Extras/Color tools':['HAM6 color','Save SET','Save IFF'],
 'Extras/Animation':['Opacity'],
 'Extras/Image':['Save MSK','Save stencil IFF'],
 'Effect/Process':['None']
};
for(const r of JSON.parse(readFileSync('docs/IV-baseline.json')).results.filter(x=>x.status==='Kandidat')){
 const path=r.steps, label=path.split('/').at(-1);
 const target=Object.keys(destinations).find(k=>destinations[k].includes(label));
 let decision='Uavklart rekkefølge';
 if(target){
  const keep=target==='Effect/Process';
  decision=keep?'Beholdt etter kontroll mot s. 267':target+'/'+label;
  const ok=ui.tree[target]?.includes(label)&&(keep||!ui.extra.includes(path));
  if(!data.some(x=>x.id===r.id))add({...r,expected:decision,pages:keep?'267':r.pages},ok?'Funnet':'Mangler',ok?target+'/'+label:ui.tree[target],'ivSurface.mjs','P3');
 }else if(videoMenus[path]){
  const expected=menus[path],actual=ui.tree[path]??[];
  const pass=JSON.stringify(actual)===JSON.stringify(expected);
  decision=(pass?'Rettet':'Feil')+' · [Opptak '+videoMenus[path]+'](IV-video.md)';
  add({...r,expected,area:path,steps:'Kontroller hele rekkefølgen fra øverst til nederst',pages:videoMenus[path]},
   pass?'Bestått':'Feil',actual,'IV-video.md · '+videoMenus[path],'P3');
 }else if(path==='Brush/Handle'){
  decision='Center, Corner, Place (s. 227)';
  if(!data.some(x=>x.id===r.id))add({...r,expected:decision,pages:'227'},ui.tree[path]?.join(',')==='Center,Corner,Place'?'Funnet':'Mangler',ui.tree[path],'ivSurface.mjs','P3');
 }
 reviewed.push([r.id,path,decision]);
}
let history;
try{
 history=check(data,build,validateCatalog);
}catch(error){
 // Show rejected runs without replacing the accepted measurements.
 const last=JSON.parse(readFileSync('docs/IV-results.json'));
 index(last.build,last.results,readHistory());
 throw error;
}
const summary=metrics(data);
const {functional:f,visual:uiCoverage}=summary;
const confirmed=data.filter(r=>['Feil','Mangler'].includes(r.status)).sort((a,b)=>a.priority.localeCompare(b.priority));
const parts=[
 '# Triumph Paint 1.0 RC2 – samlet kontroll mot Deluxe Paint IV','',
 'Bygg **'+build+'**, Chromium på Windows. Utgangspunktet er Classic PAL 320 × 256, 32 farger. [Endringshistorikk](IV-history.json)',
 '',
 '**'+f.tested+' av '+f.total+' handlinger har et målt utfall ('+percent(f.coverage)+').** '+f.untested+' mangler et målt utfall. '+confirmed.length+' bekreftede avvik i siste godkjente måling.',
 '',
 'Av de prøvde handlingene bestod '+f.passed+' av '+f.tested+' ('+percent(f.passRate)+'). '+f.reference.tested+' handlinger er sammenlignet direkte med et originalresultat. Andelen fullt implementerte funksjoner og samlet Amiga-likhet er ukjent.',
 '',
 'Grensesnittet har '+uiCoverage.total+' rader. '+uiCoverage.found+' er registrerte elementer. '+uiCoverage.reference.passed+' av '+uiCoverage.reference.tested+' direkte sammenligninger med opptak eller skjermbilder bestod. '+summary.originals.untested+' kontroller av originaldata står åpne.',
 '',
 'De '+summary.supplementary.total+' tilleggsprøvene kan overlappe funksjonslisten. '+summary.adaptations.total+' avtalte tilpasninger behandles separat.',
 '',
 'Av de målte handlingene bruker '+data.filter(r=>r.sharedProbe).length+' en måling som også står på en annen ID. Animasjonsøvelsene bruker egne testmotiver. Visuell sammenligning med de originale øvelsene gjenstår.',
 '',
 'Oppstart via Workbench og Shell tilhører AmigaOS og er registrert som plattformtilpasninger. Eldre bygg beholder det opprinnelige testgrunnlaget.','',
 ...(f.untested?['## Handlinger uten målt utfall','']:[]),
 ...ref.filter(item=>!data.some(r=>r.id===item.id&&['Bestått','Feil','Mangler'].includes(r.status))).map(item=>'- '+item.id+' · '+data.find(r=>r.id===item.id).actual),'',
 '## Bygghistorikk','',
 '| Bygg | Handlinger prøvd | Åpne feil | Rettet | Nye feil | Regresjoner |','|---|---:|---:|---:|---:|---:|',
 ...history.builds.map(b=>line(b.build,b.functionCounts?b.functionCounts.tested+' / '+b.functionCounts.total:null,b.open,b.fixed,b.newFailures,b.regressions)),
 '', 'En strek betyr at historiske målinger mangler. [Åpne historikken](IV-index.html#history) for avviste målinger og årsaker.',
 '',
 '[Åpne søkbart register](IV-index.html) · [Rådata](IV-results.json)','',
 '## Status i registeret','',
 ...Object.entries(Object.groupBy(data,r=>r.status)).map(([s,v])=>'- '+s+' · '+v.length),
 '',
 '[Amiga IV-manualen](https://www.scribd.com/document/58677079/Deluxe-Paint-IV-Manual-EnG) er referansen for sidetallene. [Originalskjerm](https://datagubbe.se/dpaint/img/zoom__x.png) gir tittellinje på 11 og høyrepanel på 25 logiske piksler. [Amiga-moduskoder](https://d0.se/include/graphics/modeid.h) gir grunnlaget for IV-08. IV-04, 05 og 07 tester intern konsistens mellom funksjoner. IV-09 bruker simulert forsinkelse.',
 '',
 '## Rettede og åpne feil','',...data.filter(r=>r.resolution).map(r=>'- '+r.id+' · '+r.area+' · '+r.resolution+' · '+(r.fixedIn||r.firstSeen)), '',
 '## Prioritert avviksliste','',
 'P0 gjelder risiko for overskriving eller tap. P1 gjelder resultat og filutveksling, P2 betjening, P3 visuelle detaljer og P4 behov for originaldata. Tallrekker følger rekkefølgen i testen. RGB og RGBA er kanalverdier fra 0 til 255.',
 '',
 '| ID | Prioritet | Side | Område | Slik gjenskapes det | Forventet | Målt |','|---|---|---|---|---|---|---|',
 ...confirmed.map(r=>line(r.id,r.priority,r.pages,r.area,r.steps,r.expected,r.id==='IV-08'?'0x'+r.actual:r.actual)),'',
 '## Sammenhenger for senere retting','',
 '- IV-01, 02 og 09 gjelder rammer. Kontroller hvilke rammer som endres, og at resultatet stemmer med forhåndsvisningen.',
 '- IV-04, 05, 08 og 10 berører skjermformatet. Følg dimensjoner, palett, maske og monitor fra dokument til eksport.',
 '- IV-06 og 07 handler om bakgrunn og palettindeks. Kontroller også angre, lagring og ny åpning.',
 '- IV-03 og 14 deler Fast FB. Sammenlign det midlertidige bildet og endelig tegning separat.',
 '- IV-11–13 gjelder Mixer. IV-15–17 gjelder filfilter, menyvalg og synlig modus.',
 '',
 '## Kontrollgrad per område','',
 'Én rad per handling i funksjonslisten. Én prøve kan dokumentere flere handlinger. Delte målinger viser kildens ID. Dekning er andelen med målt utfall. Andelen bestått gjelder kun disse prøvene. En knapp som finnes, en beslektet prøve eller et treff i koden gir ingen ekstra uttelling.',
 '',
 '| Område | Handlinger | Prøvd | Dekning | Bestått | Feil | Uten prøve | Direkte sammenlignet med Amiga |','|---|---:|---:|---:|---:|---:|---:|---:|',
 ...f.areas.map(a=>line('['+a.name+'](IV-index.html#register?group=functional&area='+encodeURIComponent(a.name)+')',a.total,a.tested,percent(a.coverage),a.passed,a.failed,a.untested,a.reference.tested)),
 '', '## Visuell kontroll og kandidater','',
 'Tallene ved hver bredde er høyde på tittellinjen, bredde på verktøykassen og avstand fra lerret til henholdsvis verktøykassen og tittellinjen. Ved 320 px sammenlignes også målene med originalen.',
 ...data.filter(r=>r.id.startsWith('VIEW-')).map(r=>'- '+r.id+' · '+fmt(r.actual)+' · '+r.status),
 '',
 'Triumph-tillegg er samlet under Extras. Sju undermenyer kontrolleres mot [Amiga-opptakene](IV-video.md). Prøvene sammenligner rekkefølgen med RC2-navn på kommandoene.', '',
 '| Opprinnelig ID | Meny | Vurdering |','|---|---|---|',
 ...reviewed.map(r=>line(...r)),'',
 '### Åpne kandidater','',...(!data.some(r=>r.status==='Kandidat')?['Ingen åpne kandidater.','']:[]),
 '',
 '| Område | Referanse | Observert |','|---|---|---|',
 ...data.filter(r=>r.status==='Kandidat').map(r=>line(r.steps,r.expected,r.id==='IV-08'?'0x'+r.actual:r.actual)),
 '',
 '## Uavklarte sammenligninger og avgrensninger','',
 'P4 omfatter '+data.filter(r=>r.priority==='P4').map(r=>r.expected).join(', ')+'. Rasterkontroller for Smear, Smooth, Mix, Hue, Wrap og AntiAlias trenger fortsatt bilder fra originalen for eksakt sammenligning. En intern filrundtur eller et stabilt rasteravtrykk er ikke en Amiga-fasit.',
 '',
 '## Lesekart for manualen','',
 'Sidene er gruppert etter innhold. Sidetallene angir hvor en kontroll hører hjemme. Skannede figurer og kontekstavhengige valg trenger fortsatt manuell kontroll. Blanke skilleark, register og lisens har ingen egne appkrav.',
 '',
 ...['1–12 · Forord og konvensjoner','13–22 · Oppstart, maskin og lagring','23–42 · Tegneverktøy og grunnøvelser','43–68 · Pensler, visning og verktøydialoger','69–106 · Palett, områder, HAM og stensil','107–126 · Perspektiv og koordinatsystemer','127–160 · Rammer, pensler, Move og lysbord','161–184 · Sammensatte animasjonsøvelser','185–207 · Verktøykasse, taster og mus','208–227 · Picture og Brush','227–240 · Mode og Anim','240–252 · Color','252–262 · Effect','263–267 · Prefs og tittellinje','268–272 · Minne','273–277 · Tastatur','278–280 · Player','281–286 · Bitplan, registerfarger og skjermmoduser','287 og videre · Stikkord og sluttstoff'].map(s=>'- '+s),
 '',
 '## Alle handlingskontroller','',
 'Kodefunn er søketreff for videre kontroll. De kan vise til en etikett eller en del av implementasjonen. Delvis peker på en avgrenset kombinasjonstest. Valgt er en avtalt tilpasning. Bestått gjelder bare beskrevet utfall. Se [maskinlesbare resultater](IV-results.json) for observerte menyer, felter, standardverdier, valg og snarveier.',
 '',
 '| ID | Side | Handling | Status | Resultat | Kilde |','|---|---|---|---|---|---|',
 ...data.filter(r=>!['dialog','hint','meny'].includes(r.kind)).map(r=>line(r.id,r.pages,r.steps,r.status,r.actual,r.status==='Kodefunn'?'['+r.source.slice(8)+'](../'+r.source+')':r.source))
];
mkdirSync('docs/iv-shots',{recursive:true});
const shot=name=>{
 const file=name.replaceAll('>','-')+'.png';
 copyFileSync(dir+file,'docs/iv-shots/'+file);
 return '['+name.replaceAll('>',' → ')+'](iv-shots/'+encodeURIComponent(file)+')';
};
parts.splice(parts.indexOf('## Kontrollgrad per område'),0,'## Skjermbilder fra samme bygg','',
 Object.keys(ui.layout).map(width=>shot('main-'+width)).join(' · '),'',
 ...Object.keys(ui.dialogs).map(path=>'- '+shot(path)),'',
 'Skjermbildene dokumenterer RC2. De er ikke originalbilder fra Amiga. [Make Stencil i IV](https://datagubbe.se/dpaint/img/stens2__x.png) har knapper til venstre og låste farger til høyre. Sammenlign med RC2-dialogen med egen miniatyr.','');
index(build,data,history);
writeFileSync('docs/IV-results.json',JSON.stringify({build,metrics:summary,results:data},null,2)+'\n');
writeFileSync('docs/IV-audit.md',parts.join('\n')+'\n');
console.log('Handlinger med målt utfall',f.tested+'/'+f.total,percent(f.coverage),'· Uten målt utfall',f.untested,'· Målt direkte mot Amiga',f.reference.tested);
console.log(build,Object.fromEntries(Object.entries(Object.groupBy(data,r=>r.status)).map(([s,rs])=>[s,rs.length])));
if(process.argv.includes('--strict')&&confirmed.length)process.exitCode=1;
