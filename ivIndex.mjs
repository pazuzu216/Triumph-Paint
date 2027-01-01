import {writeFileSync,readFileSync} from 'node:fs';
import {groups,describe,metrics} from './ivMetrics.mjs';

export function index(build,rows,history,file='docs/IV-index.html'){
 const payload={build,history,groups,stats:metrics(rows),rows:rows.map(r=>({...r,...describe(r),areaName:r.area}))};
 const inline=name=>readFileSync(new URL(name,import.meta.url),'utf8');
 // Inline data and assets to allow use offline, including from file://.
 writeFileSync(file,`<!doctype html>
<html lang="nb">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Triumph Paint · Kontroll mot Deluxe Paint IV</title>
<style>${inline('./ivDashboard.css')}</style>
</head>
<body>
<header><div class="wrap brand">
<svg width="32" height="32" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">
<path fill="#fed166" d="M0 0h8v2H0z"/><path fill="#ff8459" d="M0 2h8v2H0z"/><path fill="#7cafff" d="M0 4h8v2H0z"/><path fill="#68d8bd" d="M0 6h8v2H0z"/>
<path fill="#14233c" d="M1 1h6v1H5v5H3V2H1z"/></svg>
<strong>Triumph Paint</strong><span>1.0 RC2</span>
<code id="build"></code></div></header>
<div class="tabs"><nav class="wrap" aria-label="Sider">
<a href="#overview">Oversikt</a><a href="#register">Register</a><a href="#history">Bygghistorikk</a><a href="#method">Målegrunnlag</a>
</nav></div>
<main class="wrap">
<div id="warning"></div>
<section data-page="overview" hidden>
<h1>Kontroll mot Deluxe Paint IV</h1>
<div id="health"></div>
<div class="panels"><article id="coverage"></article><article id="comparison"></article></div>
<div id="breakdown">
<h2>Dekning per område</h2>
<div id="switches" class="controls"></div>
<div id="areas"></div>
</div>
</section>
<section data-page="register" hidden>
<h1>Kontrollregister</h1>
<form id="filters">
<input id="query" type="search" aria-label="Søk" placeholder="Søk i alle felt">
<select aria-label="Gruppe" id="group"></select><select aria-label="Område" id="area"></select>
<select aria-label="Status" id="state"></select><select aria-label="Utvalg" id="selection"></select>
<select aria-label="Prioritet" id="level"></select><select aria-label="Feilhistorikk" id="resolution"></select>
<select aria-label="Endring" id="change"></select>
</form>
<div class="tools"><output aria-live="polite"></output><button id="reset">Vis alle</button><button id="download">Last ned utvalg ↓</button></div>
<div id="entries"></div>
<button id="more">Vis flere</button>
</section>
<section data-page="history" hidden><h1>Bygghistorikk</h1><div id="timeline"></div></section>
<section data-page="method" hidden>
<h1>Hva måler vi?</h1>
<article class="reading">
<h2>Funksjonsdekning</h2>
<p>Hver handling i <code>ivRegister.mjs</code> får én plass i funksjonslisten. Testdekning er andelen med et målt utfall, bestått eller feilet. Beståttandelen bruker bare de testede handlingene som nevner. Samme måling kan dokumentere flere handlinger. Registeret oppgir da kildens ID. Én prøve kan gjelde en avgrenset del, for eksempel at en knapp er aktiv. Les forventning og måling før du vurderer funksjonen.</p>
<p>Antallet fullt implementerte originalfunksjoner er ukjent. En funksjon kan virke selv om den mangler en test. Registeret kan også mangle handlinger fra IV. Flere kontroller av samme handling gir ingen ekstra uttelling.</p>
<h2>Bevis og begrensninger</h2>
<dl>
<dt>Direkte sammenligning</dt><dd>Krever et identifisert originalopptak, bilde eller annet Amiga-resultat med avgrenset måling. Opptakene dokumenterer menyrekkefølge. Skjermbildet ved 320 px gir mål på tittellinjen og verktøykassen. Ingen av disse avgjør hvordan en tegnefunksjon virker.</dd>
<dt>Tilleggsprøver</dt><dd>Blant annet kombinasjonstester, musebevegelser og tidligere feil. De kan overlappe funksjonslisten. En bestått intern rundtur er ingen bekreftelse på filutveksling med Amiga.</dd>
<dt>Grensesnitt</dt><dd>«Funnet» registrerer blant annet kontroller i dialoger, ikoner og snarveier. En slik observasjon avgjør hverken funksjon eller visuell likhet. Bare eksplisitte tester kan gi «Bestått».</dd>
<dt>Delvis og kodefunn</dt><dd>«Delvis» peker på en beslektet test. «Kodefunn» er en mulig plassering i kildekoden. Begge trenger et målt utfall.</dd>
<dt>Uavklart og kandidat</dt><dd>Uavklarte handlinger mangler egen måling. Originaldata er en separat liste over referansebehov. Kandidater krever vurdering før de registreres som feil.</dd>
<dt>Tilpasninger</dt><dd>Triumph Paint starter i nettleseren eller som installert PWA. Oppstart fra AmigaOS via Workbench og Shell ligger under Tilpasninger og teller ikke i testdekningen.</dd>
</dl>
<h2>Kilder</h2>
<p><a href="IV-video.md">Tidskoder fra originalopptakene</a> · <a href="https://datagubbe.se/dpaint/img/zoom__x.png">Amiga-skjerm</a> · <a href="https://www.scribd.com/document/58677079/Deluxe-Paint-IV-Manual-EnG">IV-manualen</a></p>
</article>
</section>
<noscript>Slå på JavaScript for å filtrere, eller åpne tekstrapporten nedenfor.</noscript>
</main>
<footer class="wrap"><a href="IV-audit.md">Tekstrapport og skjermbilder</a><a href="IV-results.json">Alle målinger (JSON)</a><a href="IV-builds.json">Historikk (JSON)</a></footer>
<script type="application/json" id="data">${JSON.stringify(payload).replaceAll('<','\\u003c')}</script>
<script>${inline('./ivDashboard.js')}</script>
</body></html>`);
}
