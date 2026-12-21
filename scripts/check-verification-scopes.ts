/** Aggregate diagnostics only: no tokens, identities, or rows in build logs. */
import pg from 'pg';
import {publicReplicaPoolConfig} from '../lib/public-replica-pg';
import {buildOfficeSnapshot,replicaPool} from '../lib/verification';
import {prisma} from '../lib/prisma';
async function main(){
 const db=new pg.Client(publicReplicaPoolConfig(process.env.DATABASE_URL!));await db.connect();
 try{
  const rows=(await db.query(`SELECT office_id::text,venue_id::text,expires_at<now() expired FROM verification_requests WHERE status='active' AND revoked_at IS NULL AND submitted_at IS NULL`)).rows;
  const failures=new Set<string>();
  for(const row of rows){
   if(row.expired)continue;
   const scope=await buildOfficeSnapshot(row.office_id,row.venue_id??undefined);
   if(!scope){failures.add('MISSING_PUBLIC_SCOPE');continue;}
   for(const issue of scope.issues??[])failures.add(issue.split(':')[0].toUpperCase());
  }
  console.log(failures.size?'CHECK_UNEXPIRED_SCOPES_FAIL':'CHECK_UNEXPIRED_SCOPES_PASS');
  for(const kind of failures)console.log(`CHECK_SCOPE_${kind}_FAIL`);
 }finally{await db.end();await replicaPool().end();await prisma.$disconnect();}
}
main().catch(()=>{console.error('CHECK_SCOPE_DIAGNOSTICS_FAIL');process.exitCode=1;});
