import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import pg from 'pg';
const integration=process.env.VERIFICATION_TEST_DATABASE_URL?test:test.skip;
integration('history audit preserves evidence and invalidates unknown or unpublished verification only',async()=>{
 const url=process.env.VERIFICATION_TEST_DATABASE_URL!;
 assert.ok(['127.0.0.1','localhost'].includes(new URL(url).hostname));
 const db=new pg.Client({connectionString:url});await db.connect();
 const request=randomUUID(),office=randomUUID(),venue=randomUUID();
 try{
  await db.query(`INSERT INTO verification_requests(id,office_id,token_hash,language_code,source_type,source_name,snapshot,expires_at) VALUES($1,$2,$3,'de','internal','internal audit test','{}',now()+interval '1 hour')`,[request,office,randomUUID()]);
  await db.query(`INSERT INTO web_public_venues(id,name,profile) VALUES($1,'Internal audit venue',$2)`,[venue,{capacity_max:40,wheelchair_accessible:false}]);
  const fields=[['capacity_min',null],['capacity_max',55],['wheelchair_accessible',false]];
  for(const [field,value] of fields)await db.query(`INSERT INTO field_verifications(entity_type,entity_id,field_name,verified_value,value_hash,verified_at,verified_by_type,verified_by_name,verification_request_id) VALUES('wedding_venue',$1,$2,$3,'test',now(),'internal','internal audit test',$4)`,[venue,field,JSON.stringify(value),request]);
  const proposal=randomUUID();await db.query(`INSERT INTO verification_change_proposals(id,verification_request_id,office_id,entity_type,entity_id,field_name,proposed_value,source_type,status) VALUES($1,$2,$3,'wedding_venue',$4,'capacity_max','55','internal','approved')`,[proposal,request,office,venue]);
  execFileSync(process.execPath,['--import','tsx','scripts/audit-verification-history.ts','--apply'],{env:process.env,stdio:'pipe'});
  const rows=(await db.query('SELECT field_name,status,verified_value FROM field_verifications WHERE entity_id=$1',[venue])).rows;
  assert.equal(rows.find(r=>r.field_name==='capacity_min').status,'invalidated');
  const stale=rows.find(r=>r.field_name==='capacity_max');assert.equal(stale.status,'invalidated');assert.equal(stale.verified_value,55);
  assert.equal(rows.find(r=>r.field_name==='wheelchair_accessible').status,'active');
  assert.equal((await db.query('SELECT status FROM verification_change_proposals WHERE id=$1',[proposal])).rows[0].status,'approved_pending_publication');
  assert.equal((await db.query('SELECT profile FROM web_public_venues WHERE id=$1',[venue])).rows[0].profile.capacity_max,40);
  assert.equal(Number((await db.query(`SELECT count(*) n FROM verification_metadata_history WHERE record_id IN(SELECT id FROM field_verifications WHERE entity_id=$1) OR record_id=$2`,[venue,proposal])).rows[0].n),3);
 }finally{await db.end();}
});
