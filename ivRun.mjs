import {suites} from './ivSuites.mjs';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {incomplete} from './ivGuard.mjs';
import {index} from './ivIndex.mjs';

// Leave the last known results visible if a probe crashes or cannot collect evidence.
const steps=[['ivAuditCheck.mjs'],['ivGuardCheck.mjs'],['ivAudit.mjs'],...suites.map(s=>['ivAudit.mjs','--'+s.name]),['ivEvidence.mjs','--collect']];
for(const args of steps){
 const run=spawnSync(process.execPath,args,{stdio:'inherit'});
 if(run.status===0)continue;
 const build=readFileSync('dist/sw.js','utf8').match(/\bid='([0-9a-f]+)'/)?.[1]||'Ukjent bygg';
 const {last,history}=incomplete(build,'Kontrollen stoppet i '+args.join(' '));
 index(last.build,last.results,history);
 process.exitCode=run.status||2;
 break;
}
