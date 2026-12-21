/** Explicit operator-only maintenance. Outputs checks only, never rows/tokens. */
import fs from 'node:fs/promises';
import pg from 'pg';
import { buildOfficeSnapshot, replicaPool } from '../lib/verification';
import { sameValue } from '../lib/verification-input';
import { publicReplicaPoolConfig } from '../lib/public-replica-pg';
import { prisma } from '../lib/prisma';

async function main(){
 if (!process.argv.includes('--apply')) throw new Error('explicit_apply_required');
 const url=process.env.DATABASE_URL;if(!url)throw new Error('configuration');
 const client=new pg.Client(publicReplicaPoolConfig(url));await client.connect();
 try{
  await client.query(await fs.readFile('prisma/migrations/20261221190000_verification_snapshot_history/migration.sql','utf8'));
  const requests=(await client.query(`SELECT id::text,office_id::text,venue_id::text,snapshot FROM verification_requests r WHERE status='active' AND revoked_at IS NULL AND submitted_at IS NULL AND NOT EXISTS(SELECT 1 FROM verification_change_proposals p WHERE p.verification_request_id=r.id) AND NOT EXISTS(SELECT 1 FROM field_verifications f WHERE f.verification_request_id=r.id)`)).rows;
  let complete=true;
  for(const request of requests){
   const next=await buildOfficeSnapshot(request.office_id,request.venue_id??undefined);
   if(!next||next.issues?.length){complete=false;continue;}
   if(sameValue(next,request.snapshot))continue;
   await client.query('BEGIN');
   try{
    const rows=(await client.query(`SELECT snapshot FROM verification_requests WHERE id=$1::uuid AND status='active' AND submitted_at IS NULL AND revoked_at IS NULL FOR UPDATE`,[request.id])).rows;
    if(!rows.length){await client.query('ROLLBACK');continue;}
    // Re-check after locking; never change snapshots with authority feedback.
    const hasFeedback=(await client.query(`SELECT EXISTS(SELECT 1 FROM verification_change_proposals WHERE verification_request_id=$1::uuid UNION ALL SELECT 1 FROM field_verifications WHERE verification_request_id=$1::uuid) present`,[request.id])).rows[0].present;
    if(hasFeedback){await client.query('ROLLBACK');continue;}
    await client.query(`INSERT INTO verification_snapshot_history(verification_request_id,previous_snapshot,replacement_snapshot,reason,created_by) VALUES($1::uuid,$2::jsonb,$3::jsonb,'Refresh active, untouched snapshot from current public contract; retain approved aliases and human URL notes','verification_repair_20261221')`,[request.id,JSON.stringify(rows[0].snapshot),JSON.stringify(next)]);
    await client.query(`UPDATE verification_requests SET snapshot=$2::jsonb,updated_at=now(),updated_by='verification_repair_20261221' WHERE id=$1::uuid`,[request.id,JSON.stringify(next)]);
    await client.query('COMMIT');
   }catch(e){await client.query('ROLLBACK');throw e;}
  }
  console.log(complete?'CHECK_ACTIVE_SCOPE_REFRESH_PASS':'CHECK_ACTIVE_SCOPE_REFRESH_PARTIAL');
 }finally{await client.end();await replicaPool().end();await prisma.$disconnect();}
}
main().catch(()=>{console.error('CHECK_SCOPE_REPAIR_FAIL');process.exitCode=1;});
