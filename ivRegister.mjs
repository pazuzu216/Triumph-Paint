// Independent reference. Never derive the expected actions from the running application.
// IDs in the first block keep the numbering of the original RC2 review.
export const findings=[
 ['IV-01','P0','191,194','Alt-fyll','To tomme rammer. Alt-klikk 20,20 og vent på retningslinjen. Klikk 40,40 i Circular, Contours og Highlight.','Bare én ramme får rødt ved 30,30 for hver variant.'],
 ['IV-02','P0','255','LightTable','Tre svarte rammer med hver sin prikk. På ramme 2, slå på Next sammen med Previous og Dim, velg Merge.','Rødt er synlig før og etter, blått etter.'],
 ['IV-03','P1','264','Fast FB og Ctrl','31 px pensel. Hold Ctrl under Line fra 40,80 via 150,80 til 40,210.','Hele sporet ved x=100 skal være rødt ved y=70,80,90.'],
 ['IV-04','P0','218–222,253–254','Stensil og oppløsning','Beskytt 20,20 med Ctrl+S. Mal før og etter Med-Res.','Samme piksel skal være beskyttet begge ganger.'],
 ['IV-05','P0','215–216,218–222','Delt palett','Tegn rødt, J, velg 2 farger, J.','Formatet stemmer med paletten og pikselen finnes i den.'],
 ['IV-06','P1','216','Merge back','Tegn farge 2 og velg den som BG. J. Gjenta med 3. J og Merge back.','Fargen bak skal vises selv når den er BG på sin egen side.'],
 ['IV-07','P1','245,256','Fix og fargebytte','Frys rød piksel, bytt indeks 2 og 12 i Mixer, mal over og visk ut.','Blå før og etter visking, palettindeks 2.'],
 ['IV-08','P1','221,230–233','NTSC-eksport','Velg NTSC Lo-Res og Anim → Save. Les CAMG fra eksporten.','Monitor-ID 0x00011000.'],
 ['IV-09','P1','239,278','Player','Spill tre rammer ved 30 fps med 5. Blokker hovedtråden i 145 ms.','Telleren viser 3/3 etter stopp.'],
 ['IV-10','P1','218–219','PAL-proporsjoner','Velg PAL-piksler i Lo-Res, Med-Res, Interlace og Hi-Res. Mål bredde delt på høyde.','Alle fire vises som 4:3.'],
 ['IV-11','P2','245','RGB','Åpne Mixer i nytt PAL-bilde og les maksimalverdiene.','R, G og B går til 15.'],
 ['IV-12','P2','246–247','Delete','Velg indeks 2 og Delete. Vent med å velge sluttfargen.','Rødt beholdes til målet velges.'],
 ['IV-13','P2','246–247','Pipette','Kopier indeks 2 til blandefeltet, velg 5, trykk komma, klikk i feltet og godkjenn.','Indeks 5 blir rød.'],
 ['IV-14','P2','264','Fast FB og former','Bruk pensel 31 og dra vannrett med Line, Curve og åpen Polygon. Mål ved x=70.','Alle tre forhåndsvisningene er én piksel høye.'],
 ['IV-15','P2','209–210','Picture Series','Filtrer a.iff, aa.iff, aaa.iff og ab.iff med a#a.iff.','Tre treff ved repetisjon av a.'],
 ['IV-16','P3','227','Handle','Les Brush → Handle i rekkefølge.','Center, Corner og Place. Ekstra hjørner hører hjemme i Extras.']
].map(([id,priority,pages,area,steps,expected])=>({id,priority,pages,area,steps,expected}));
export const rows=[];
function group(code,pages,area,steps,items,kind='handling'){
 for(const text of items.split('|')){
  const [action,expected=action]=text.split(' → ');
  rows.push({id:code+'-'+action.replaceAll(' ','_'),pages,area,steps:steps+' · '+action,expected,kind});
 }
}
// English UI paths are locators. The outcome of an action is tested separately.
export const menus={};
function menu(area,pages,items){
 menus[area]=items.split('|');
 group('MENU-'+area.replaceAll(' ','_'),pages,area,'Åpne menyen',items,'meny');
}
menu('Picture','208–223','Load|Save|Delete|Print|Flip|Spare|Page Size|Show Page|Screen Format|About|Quit');
menu('Picture/Flip','215','Horiz|Vert');
menu('Picture/Spare','215–216','Swap page|Copy page|Merge front|Merge back|Delete This Page');
menu('Brush','223–227','Load|Save|Restore|Spare|Size|Flip|Edge|Rotate|Bend|Handle');
menu('Brush/Spare','224','Copy|Swap|Metamorphosis');
menu('Brush/Size','224–225','Stretch|Halve|Double|Double Horiz|Double Vert');
menu('Brush/Flip','225','Flip X|Flip Y');
menu('Brush/Edge','225','Outline|Trim');
menu('Brush/Rotate','226','90 degrees|Any Angle|Shear');
menu('Brush/Bend','226','Bend horizontal|Bend vertical');
menu('Brush/Handle','227','Center|Corner|Place');
menu('Mode','227–230','Matte|Color|Replc|Smear|Shade|Blend|Cycle|Smooth|Mix|HBrite');
menu('Anim','230–240','AnimBrush|Load|Save|Move|Frames|Control|Method');
menu('Anim/AnimBrush','230–233','Use|Free|Load Amiga|Save Amiga|Duration|Settings|Pick up');
menu('Anim/Frames','237–238','Set Number of Frames|Add Frames|Copy Frames|Delete frame');
menu('Anim/Control','238–239','Control Panel|Go to frame|Previous|Next|Play|Play Once|Ping-pong|Set Rate|Set Range');
menu('Anim/Method','240','Compressed|Expanded');
menu('Color','240–252','Ranges|Cycle|Palette|Color Set|BG to FG|Exchange BG/FG|Remap Picture|Recompute|Brush');
menu('Color/Palette','243–249','Mixer|Arrange|Use Brush Palette|Restore Palette|Default Palette|Load|Save');
menu('Color/Color Set','249–250','Load|Save');
menu('Color/Brush','251–252','BG to FG|Exchange BG/FG|Remap|Change Transparency');
menu('Effect','252–262','Stencil|LightTable|Background|AntiAlias|Process|Translucency|Perspective');
menu('Effect/Stencil','252–255','Show|Make|Remake|Paint|Invert|On / Off|Free stencil|Load stencil|Save stencil');
menu('Effect/LightTable','255','On / Off|Merge|Dim|Two Back|Previous|Next|Spare');
menu('Effect/Background','256','Fix|Free background|Lock FG');
menu('Effect/AntiAlias','256','None|Low|High');
menu('Effect/Process','257','On/Off|None|Tint|Hue|Value');
menu('Effect/Translucency','258','On/Off|Settings');
menu('Effect/Perspective','259–262','On/Off|Fill Screen|Reset|Center|Settings');
menu('Prefs','263–266','Coords|Fast FB|MultiCycle|Be Square|Workbench|ExclBrush|AutoTransp|No Icons|AutoGrid|OriginUL|FastAdjust');

group('START','13–22','Oppstart','Start uten dokument','Velg skjermformat|Velg minnemodell|Åpne bilde ved oppstart');
group('START','13–22','Plattformtilpasninger','AmigaOS','Start fra Workbench → Start i nettleser eller som installert PWA|Start fra Shell → Start i nettleser eller som installert PWA','valg');
group('TOUR','23–42','Grunnøvelser','Åpne en tom side','Velg pensel og tegn|Lag et kvadrat med Shift|Hent et utsnitt som pensel|Bytt forgrunn og bakgrunn|Lagre og åpne igjen');
group('BR','43–68','Pensel og visning','Hent rektangulær pensel','Kopier med venstre knapp|Klipp med høyre knapp|Velg transparent hjørnefarge|Bytt gjennomsiktighet|Skjul verktøykasse|Bytt side|Rull stor side|Endre oppløsning|Juster avstand');
group('MIX','69–77,243–248','Mixer','Åpne P','RGB|HSV|Copy til indeks|Copy til blandefelt|Ex|Spread|Pick venstre|Pick høyre|Delete enkelt|Delete intervall|Undo|Revert|P skjuler blanding|OK tømmer blanding|Rull én rad|Shift ruller fire rader');
group('RANGE','78–88,240–243','Ranges','Velg et område','Plasser farge|Flytt farge|Fjern utenfor linje|Clear|Reverse|Show|Rate|Random|Dither|Undo|Tilbakestill|Kopier via områdeskifte og Undo|Tab sykler valgte farger|Overlappende områder');
group('HAM','89–95,219–221','HAM','Velg HAM6','Velg bank A|Velg bank P|Mal registerfarge|Mal direktefarge|Reduser fargestriper|Recompute|FastAdjust av|FastAdjust på');
group('MASK','96–105,252–255','Stencil','Opprett fargemaske','Klikk i bilde|Klikk i verktøypalett|Klikk i dialog|Invert|Clear|Show|Remake etter nytt strøk|Penselopptak utelater masken|Automatisk ny maske ved rammeskift|Mal område|Fjern område|HAM Fine Tune|HAM Tolerance 0|HAM Tolerance 48|Lagre og last område');
group('PER','107–126,259–262','Perspective','Hent pensel og aktiver perspektiv','Roter X|Roter Y|Roter Z|Angle Step|Rotasjon rundt håndtak|Screen-akser|Brush-akser|Flytt i dybden|Legg perspektivplan|Flytt horisont|Fyll skjerm|From Brush|Reset|Center|Observer|Pos|Angle|Tile');
group('MOVE','127–160,233–236','Move','Velg animasjon og pensel','X|Y|Z|Roter X|Roter Y|Roter Z|Brush-akser|Record|Preview|Trails|Fill|Draw|Go Back|Kjede bevegelser|Syklus|Ease In|Ease Out|Direction|Load|Save|Exit|Start fra enkeltbilde');
group('ANIM','127–160,230–240','AnimBrush','Hent flere rammer','Velg antall|Sett varighet|Velg startcelle|Retning frem|Retning tilbake|Ping-pong|Tegn langs bane|Metamorphosis fra reserve|Legg bakgrunn med LightTable|Forrige celle|Neste celle');
group('FX','161–183','Animasjonsøvelser','Bygg motiv gjennom flere rammer','Objekt i dybde|Oppløsning mellom bilder|Voksende sirkler|Spiral|Buet tittel|Flytt håndtak|Rullende bakgrunn|Bakke i bevegelse|Rullende horisont|Roterende ball|Roterende globus|Varier penselavstand');
group('TOOLS','185–206','Verktøy','Velg verktøy og tegn','Punkt|Frihånd|Linje|Kurve|Fyll|Spray|Rektangel|Sirkel|Ellipse|Polygon|Penselopptak|Polygonopptak|Tekst|Rutenett|Symmetri|Forstørrelse|Zoom|Angre|Slett');
for(const shape of ['Frihånd','Rektangel','Sirkel','Ellipse','Polygon'])
 group('SHAPE-'+shape,'186–201',shape,'Dra med valgt form','Åpen|Fylt|Fylt med kontur|Høyre knapp|Avbryt');
group('SPACING','188–190','Spacing','Høyreklikk Line','Continuous|N Total|Every Nth|Airbrush');
group('FILL','191–195','Fill Type','Høyreklikk Fill og fyll lukket form','Solid|Brush|Wrap|Pattern|Perspective|Horizontal|Vertical|Horizontal Line|Line|Shape|Circular|Contours|Highlight|HBrite|From Brush|Random|Dither|i stopper ved BG|Alt fyller rammer');
group('DIALOG','196–205','Verktøydialoger','Høyreklikk tilhørende verktøy','Choose Font|Bold|Italic|Underline|Size|Grid X|Grid Y|Adjust|Cyclic|Mirror|Order|Place|Tile Width|Tile Height|Zoom inn|Zoom ut');
group('PAGE','208–223','Picture','Åpne med stor side','Bildenummer i serie|Antall bilder|Mønster|Slett fil|Skriv ut|Snu vannrett|Snu loddrett|Kopier synlig del til reserve|Flett foran|Flett bak|Slett side|Show Page godkjenn|Show Page avbryt|Page Size|Keep Same|Screen|Std overscan|Max overscan|NTSC|PAL');
group('BRUSH','223–227','Brush','Velg egendefinert pensel','Restore|Spare Copy|Spare Swap|Stretch|Halve|Double|Double Horiz|Double Vert|Outline|Trim|Flip X|Flip Y|90 degrees|Any Angle|Shear|Bend horizontal|Bend vertical|Center|Corner følger drageretning|Place utenfor');
group('PAINT','227–230','Mode','Mal over to farger med flerfarget pensel','Matte|Color|Replc|Smear|Shade|Blend|Cycle|Smooth|Mix|HBrite');
group('CTRL','237–240','Control','Opprett tre rammer','Legg til|Slett|Kopier|Endre antall|Første|Siste|Forrige|Neste|Go to|Gjenta Go to|Play|Play Once|Ping-pong|Set Range|Set Rate|Expanded|Compressed');
group('SET','248–252','Color Set','Last palett og pensel','Use Brush Palette|Restore Palette|Default Palette|Base|All|None|Add|Overwrite|Remap Picture|Remap AnimBrush|BG til FG|Bytt BG og FG|Change Transparency');
group('EFFECT','255–258','Effect','Mal over farget bakgrunn','LightTable Two Back|Previous|Next|Spare|Dim|Merge|Fix|Free|Lock FG|AntiAlias Low|AntiAlias High|Tint|Hue|Value|Translucency');
group('PREF','263–266','Prefs','Slå på og av','Coords|Fast FB|MultiCycle|Be Square|ExclBrush med Grid|ExclBrush uten Grid|AutoTransp|No Icons|AutoGrid|OriginUL|FastAdjust');
group('TITLE','266–267','Tittellinje','Sammenlign markering med aktiv tilstand','Malemodus|Fyllprøve|A|a|B|P|S|s|T|Akser|Koordinater|Minne');
group('MEM','270–272','Minne','Sammenlign ressursbruk','Frigi side|Frigi pensel|Frigi stensil|Komprimert animasjon|Varsel ved minnemangel');
group('KEY','273–277','Tastatur','Prøv i relevant verktøy','U før og etter|Shift+K tømmer|Shift+S viser side|Ctrl+S maler stensil|J bytter side|F9 tittellinje|Shift+Q avslutter|A gjentar|Space stopper|Esc avbryter|Shift begrenser|Ctrl spor|Komma pipette|Alt+R reverserer|Tab sykler|Alt+X håndtak|Alt+Y håndtak|Alt+Z plasser|Alt+B reserve|Alt+N kopier|Alt+M overgang|Shift+M Move|Alt+A kontrollpanel|Delete peker|Help punktpensel|Ctrl+piler flytter skjerm|Ctrl+piler flytter dialog');
group('PLAYER','278–280','Player','Åpne spiller','Meny øverst til venstre|Load|Play|About|Quit|Tregere|Raskere|Reverser|Stopp|Forrige|Neste|Spill én gang|Ping-pong|Skript sekunder|Skript repetisjoner|Vent på klikk');
group('FILE','281–286,RC1','Filutveksling','Sammenlign med originalfil','ILBM indekser|EHB halv lysstyrke|HAM6 komponenter|ANIM tidssteg|AnimBrush håndtak|SET|MSK|Roterte DPPV-matriser|Binær Move-mal|Syklushastighet|Fysisk utskrift','original');
group('WEB','RC2','Vedtatte valg','Bruk nettleser','Tastemeny K|Cmd+S på Mac|Ctrl+Shift+S lagrer|Nettleserens filvalg|Gjenoppta etter Quit|Fast lesbar palett|Mørk marg og Fit|Modern beholdes|Extras|Automatisk gjenoppretting|Player i samme PWA|Flertrinnsangring','valg');



// Functional controls expected in these states. Labels use the agreed RC2 wording.
// A missing control is reviewed before treating a renamed equivalent as a lost feature.
export const controls={
 'Picture>Screen Format':'Standard|PAL|NTSC|Lo-Res|Med-Res|Interlace|Hi-Res|Colors|Overscan|Page Size|OK|Cancel',
 'Picture>Page Size':'Width|Height|Standard|Full Page|Overscan|OK|Cancel',
 'Picture>Print':'Orientation|Output|Negative|Position|Size|% Wide|% High|Dots wide|Dots high|Line Feeds|Copies|Form Feed|Print|Cancel|Exit',
 'Picture>Save':'File|Amiga IFF|Cancel',
 'Picture>Quit':'Save|Quit|Cancel',
 'Picture>About':'OK',
 'Color>Ranges':'Range|Rate|Dither|Reverse|Random|Undo|Clear|Show|OK|Cancel',
 'Color>Palette>Mixer':'R|G|B|RGB / HSV|Copy|Ex|Spread|Pick|Delete|Undo|Revert|Up|Down|OK|Cancel',
 'Color>Palette>Arrange':'Copy|Ex|Spread|Delete|Undo|Revert|OK|Cancel',
 'Effect>Stencil>Make':'Clear|Invert|Make|Cancel',
 'Effect>Translucency>Settings':'Transparency %|OK|Cancel',
 'Anim>Frames>Set Number of Frames':'Frames|OK|Cancel',
 'Anim>Frames>Add Frames':'Frames|OK|Cancel',
 'Anim>Control>Set Rate':'FPS|OK|Cancel',
 'Extras>Tools>Symmetry':'Point|Tile|Mirror|Cyclic|Order|Tile width|Tile height|Place|OK|Cancel',
 'Extras>Tools>Grid':'Width|Height|Adjust|OK|Cancel',
 'Extras>Tools>Spacing':'Type|N Total|Every Nth Dot|Airbrush|OK|Cancel',
 'Extras>Tools>Fill Type':'Solid|Brush|Pattern|Perspective|Wrap|Horizontal|Horizontal Line|Vertical|Line|Shape|Circular|Contours|Highlight|Random|Dither|From Brush|OK|Cancel',
 'Extras>Keyboard Shortcuts':'R Ranges|S Save picture|L LightTable|Cancel',
 'Extras>Transform>Set size':'Size|OK|Cancel',
 'Anim>Move':'Frames|Move X|Move Y|Depth|X angle|Y angle|Z angle|Record|Trails|Fill|Cyclic|Ease-Out frames|Ease-In frames|Draw|Preview|Clear|Go Back|Save Move|Load Move|Exit',
 'Effect>Perspective>Settings':'Grid X|Grid Y|Grid Z|Fixed axis|Axes|Screen|Brush|Display|Angle|Pos|Angle Step|Observer|OK|Cancel|From Brush'
};
export function missingControls(dialogs){
 return Object.entries(controls).flatMap(([path,names])=>names.split('|')
  .filter(name=>!dialogs[path]?.some(c=>c.name===name)).map(name=>({path,name})));
}
