// Order, scenario bounds and source labels are shared by the runner and report.
// Earlier batches are signed together by ivEvidence. Later batches carry a caseHash.
export const suites=[
 {name:'flows',file:'ivScenarios.mjs',first:18,last:29,port:4491},
 {name:'actions',file:'ivActions.mjs',first:30,last:46,port:4492},
 {name:'more',file:'ivMore.mjs',first:47,last:60,port:4493},
 {name:'detail',file:'ivChecks.mjs',first:61,last:91,port:4494,parallel:2,signed:true},
 {name:'exercises',file:'ivExercises.mjs',first:92,last:105,port:4495,parallel:2,signed:true}
];

