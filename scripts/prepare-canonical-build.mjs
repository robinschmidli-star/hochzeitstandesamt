import {spawnSync} from 'node:child_process';
// Every production build projects the curated DB anew; later deployments must
// not revert approved amendments to an older checked-in static export.
const configured=process.env.WEB_PUBLIC_REPLICA_DATABASE_URL||process.env.PUBLIC_REPLICA_DATABASE_URL||process.env.CANONICAL_DATABASE_URL;
if(configured){
 const result=spawnSync(process.execPath,['scripts/sync-canonical-database.mjs'],{encoding:'utf8',maxBuffer:16*1024*1024});
 if(result.status!==0){console.error('CHECK_CANONICAL_PROJECTION_FAIL');process.exit(1);}
 console.log('CHECK_CANONICAL_PROJECTION_PASS');
 const vendors=spawnSync(process.execPath,['--import','tsx','scripts/check-vendor-links.ts'],{encoding:'utf8',maxBuffer:1024*1024});
 if(vendors.stdout)console.log(vendors.stdout.trim());
 if(vendors.status!==0){console.error('CHECK_VENDOR_LINKS_FAIL');process.exit(1);}
}else if(process.env.VERCEL_ENV==='production'){
 console.error('CHECK_CANONICAL_CONFIGURATION_FAIL');process.exit(1);
}

