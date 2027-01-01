import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const dir='dist_test/iv/';
function hash(){
 const signature=createHash('sha256');
 const files=['ivMore.mjs','dist_test/iv-more/result.json','dist_test/iv-actions/result.json','ivActions.mjs',dir+'result.json','dist_test/iv-flows/result.json','ivRegister.mjs','dist/sw.js','ivEvidence.mjs',
  ...new Set(legacy.map(([name])=>name+'.mjs'))];
 for(const file of files)signature.update(readFileSync(file));
 return signature.digest('hex');
}
export const legacy=[
 ["classic","Palette, shapes","MIX-RGB","R til 130 gir piksel [130,0,0] i 24-bit."],
 ["classic","Palette, shapes","TOOLS-Symmetri","Punkt 60,60 speiles til 260,60."],
 ["classic","Palette, shapes","TOOLS-Rutenett","81,81 festes til 80,80."],
 ["classic","Palette, shapes","SPACING-Every_Nth","Avstand 3 tegner ved 103 og hopper over 104."],
 ["classic","Palette, shapes","TOOLS-Polygon","Lukket trekant med Space fyller 135,105."],
 ["classic","Palette, shapes","TOOLS-Fyll","Fyll farger innsiden av rektangelet."],
 ["classic","Palette, shapes","TOOLS-Forstørrelse","Tegning i forstørret panel endrer 130,130."],
 ["classic","Palette, shapes","KEY-Shift+K_tømmer","Shift+K tømmer rød piksel og U gjenoppretter den."],
 ["rc2","Move chain","ANIM-Ping-pong","11 celler gir periode 20."],
 ["rc2","Memory, print","MEM-Komprimert_animasjon","Komprimert lager bruker færre byte og bevarer elleve rammer."],
 ["rc2","Brush size, font","TITLE-Minne","K A viser Raster i tittellinjen."],
 ["rc2","Brush size, font","SET-Default_Palette","Standardpaletten i HAM6 har 16 farger og tomme områder."],
 ["ivcheck","Curve lock","TOOLS-Kurve","Shift låser endepunktet til 95,67."],
 ["ivcheck","Curve lock","SPACING-Airbrush","Tre avtrykk per punkt gir minst 60 tilfeldige koordinater og rødt endepunkt."],
 ["ivcheck","Curve lock","BRUSH-Bend_horizontal","Dra bøyepunktet til første halvdel av penselen."],
 ["ivcheck","Fill Screen, Backward","PER-Fyll_skjerm","Etter fylling får 121,110 penselfargen, U gjenoppretter."],
 ["ivcheck","Fill Screen, Backward","MOVE-Record","Backward med tre rammer gir nøkkelrammer 1,2,3."],
 ["parity","Delete, Blend","KEY-Ctrl+S_maler_stensil","To maskestrøk beskytter 60,60 og 65,65, men ikke 70,70."],
 ["parity","Delete, Blend","MASK-Mal_område","To separate manuelle maskepunkter forblir tomme."],
 ["parity","Range 2/9","PAINT-Cycle","Syklisk strøk med registersekvens 2,9,4 gir farge 9 på andre piksel."],
 ["parity","EHB pixel","FILL-Alt_fyller_rammer","Alt-fyll dekker alle tre rammer."],
 ["parity","EHB pixel","CTRL-Kopier","Kopier ramme gir fire rammer, U gir tre."],
 ["classicChecks","Rate controls","RANGE-Fjern_utenfor_linje","Flytt stopp utenfor linjen, null stopp gjenstår."],
 ["classicChecks","Rate controls","SET-Restore_Palette","Restore gjør grønn piksel rød igjen."],
 ["classicChecks","Local Workbench","PAGE-Slett_fil","Avbrutt sletting beholder filen, bekreftet sletting fjerner den."],
 ["classicChecks","Local Workbench","PREF-No_Icons","Slå av No Icons og kontroller ikonets signatur i ZIP."],
 ["classicChecks","Move Y, preset","MOVE-Draw","Fire rammer oppover slutter med rød piksel 100,90."],
 ["classicChecks","Move Y, preset","MOVE-Direction","Come To ender på 180,210 og starter på 180,40."],
 ["classicChecks","Move Y, preset","CTRL-Play_Once","5 starter fra første ramme, Shift+5 fra siste."],
 ["studio","Stencil IFF saved","BR-Klipp_med_høyre_knapp","Høyreklipp fjerner piksel 40,40. Angre gjenoppretter."],
 ["studio","Stencil IFF saved","MASK-Lagre_og_last_område","Lagret og gjenåpnet stensil beskytter rød piksel."],
 ["studio","Cut, brush","EFFECT-Fix","Høyreklikk gjenoppretter låst bakgrunn."],
 ["studio","AnimBrush roundtrip","ANIM-Metamorphosis_fra_reserve","Metamorphosis lager fire penselceller og beholder tre bilder før innsetting."],
 ["compat","Cycle, right","PREF-AutoTransp","Like hjørner gir svart bakgrunn."],
 ["compat","Cycle, right","TOOLS-Polygonopptak","Tre punkter og Space gir pensel med bredde 8."],
 ["compat","Cycle, right","BRUSH-Stretch","Shift+Z og dra gir bredde 18."],
 ["regression","Grid, Pick","BRUSH-Restore","Restore etter strekk gir 7 × 3 igjen."],
 ["regression","Insert copies","CTRL-Slett","Reduser tre rammer fra den midterste. Varighetene 5 og 14 står igjen."],
 ["ivCoverage","U, Mixer pick","MIX-Pick_venstre","Velg rødt fra bildet med P, neste prikk blir rød."],
 ["ivCoverage","U, Mixer pick","PREF-MultiCycle","Avkrysning bevares ved ny oppstart."],
 ["ivCoverage","Menu coverage, five","KEY-Shift+S_viser_side","Shift+S åpner et utsnitt med halv bredde."],
 ["ivCoverage","Menu coverage, five","BR-Rull_stor_side","Shift+pil flytter utsnittet én bredde."],
 ["ivInteractions","PAL raster signatures","PAINT-Smear","Sammenlign PAL-raster etter Smear med låst RC2-avtrykk."],
 ["ivInteractions","PAL raster signatures","PAINT-Smooth","Sammenlign PAL-raster etter Smooth med låst RC2-avtrykk."],
 ["ivInteractions","PAL raster signatures","PAINT-Mix","Sammenlign PAL-raster etter Mix med låst RC2-avtrykk."],
 ["ivInteractions","PAL raster signatures","EFFECT-AntiAlias_High","Sammenlign PAL-linje med lagret avtrykk ved High."],
 ["ivInteractions","PAL raster signatures","FILL-Wrap","Sammenlign fylt ellipse med lagret Wrap-avtrykk."],
 ["ivFixes","Move path","MOVE-Preview","Preview returnerer med 31 rammer og 45 graders X-vinkel."],
 ["ivFixes","Slider and playback","CTRL-Play","4 spiller fremover og Shift+4 bakover. Stopp bevarer pikslene."],
 ['ivCoverage','U, Mixer pick','KEY-U_før_og_etter','To punkter, U, F9 og U. Første punkt står igjen.'],
 ['ivCoverage','Menu coverage, five','PAGE-Show_Page_avbryt','Esc bevarer zoom.'],
 ['ivCoverage','Menu coverage, five','PAGE-Show_Page_godkjenn','Enter dobler zoom i utsnittet.'],
 ['ivCoverage','K 5 and Fill','DUP','Fyll skiller to palettindekser med lik RGB.'],
 ['ivInteractions','Live palette','MIX-Revert','Revert gir tilbake rødt etter palettendring.'],
 ['ivInteractions','Live palette','TILE','Full Tile respekterer grensen. Esc og angre gjenoppretter bildet.'],
 ['ivInteractions','Perspective reset','PREF-AutoGrid','Grid X/Y/Z følger penselens mål 20/8/8.'],
 ['ivFixes','IFF indexed painting','INDEX','IFF beholder indeks 15 og kontrollerer konvertering.'],
 ['ivFixes','Page corners','RESIZE','Fire hjørner etter endring av side, angre og gjenta.'],
 ['ivFixes','Frame stencil','MIX-P_skjuler_blanding','P beholder innholdet i blandefeltet.'],
 ['ivFixes','Frame stencil','MIX-OK_tømmer_blanding','OK tømmer feltet.'],
 ['ivFixes','PAL square','PREF-Be_Square','31 × 33 i PAL.'],
 ['ivFixes','PAL square','KEY-Alt+B_reserve','To pensler kan bytte frem og tilbake.'],
 ['ivFixes','Move path','PATH','Esc beholder Move-innstillingene.'],
 ['ivFixes','Slider and playback','STOP','Stoppklikk med 4, 5 og 6 bevarer piksler.'],
 ['ivKeys','Mac 60 hints','KEYBOARD','K-taster og norske tegn på simulert PC og Mac.']
];
export function collect(){
 const signature=hash(),records={};
 for(const name of new Set(legacy.map(([n])=>n))){
  const r=spawnSync(process.execPath,[name+'.mjs'],{encoding:'utf8',env:{...process.env,IV_RECORD:'1'},timeout:180000});
  console.log(name,r.status);
  if(r.status!==0){console.error(r.stderr);process.exitCode=2}
  const done=new Set(r.stdout.split(/\r?\n/).filter(l=>l.startsWith('{"ivPassed":')).flatMap(l=>JSON.parse(l).ivPassed));
  for(const [n,,id] of legacy)if(n===name)
   records[id]=r.status===0&&done.has(id);
 }
 if(hash()!==signature)throw Error('Build changed');
 writeFileSync(dir+'evidence.json',JSON.stringify({signature,records}));
}
export function evidence(){
 const {signature,records}=JSON.parse(readFileSync(dir+'evidence.json'));
 if(signature!==hash())throw Error('Stale results');
 return records;
}
if(process.argv.includes('--collect'))collect();
