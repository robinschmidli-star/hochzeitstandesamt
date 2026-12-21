import {spawnSync} from 'node:child_process';
for(const [script,...args] of [
 ['scripts/apply-authority-amendments.ts','--apply'],
 ['scripts/repair-verification-scopes.ts','--apply'],
 ['scripts/audit-verification-history.ts','--apply'],
 ['scripts/check-verification-production.ts']
]){
 const result=spawnSync(process.execPath,['--import','tsx',script,...args],{stdio:'inherit'});
 if(result.status!==0)process.exit(1);
}
