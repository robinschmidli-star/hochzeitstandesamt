/** Repairs only verification metadata, preserving the original authority rows in
 * private audit history. Never changes the supplied values or public records. */
import pg from 'pg';
import {publicReplicaPoolConfig} from '../lib/public-replica-pg';
import {knownValue,sameValue} from '../lib/verification-input';
async function main(){
 if(!process.argv.includes('--apply'))throw new Error('explicit_apply_required');
 const url=process.env.DATABASE_URL,publicUrl=process.env.WEB_PUBLIC_REPLICA_DATABASE_URL??process.env.PUBLIC_REPLICA_DATABASE_URL;
 if(!url||!publicUrl)throw new Error('configuration');
 const db=new pg.Client(publicReplicaPoolConfig(url)),publicDb=new pg.Client(publicReplicaPoolConfig(publicUrl));
 await db.connect();await publicDb.connect();
 try{
  const catalog=new Map<string,Record<string,unknown>>();
  for(const [type,table] of [['wedding_venue','web_public_venues'],['civil_registry_office','web_public_offices']] as const){
   for(const row of (await publicDb.query(`SELECT id::text,name,website,profile FROM ${table}`)).rows)catalog.set(type+':'+row.id,row);
  }
  await db.query('BEGIN');
  try{
   await db.query(`CREATE TABLE IF NOT EXISTS verification_metadata_history(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),record_type text NOT NULL,record_id uuid NOT NULL,previous_record jsonb NOT NULL,reason text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),created_by text NOT NULL)`);
   const read=async(type:string,id:string,field:string)=>{
    const table=type==='wedding_venue'?'web_public_venues':type==='civil_registry_office'?'web_public_offices':null;
    if(!table)return {found:false,value:null};
    const row=catalog.get(type+':'+id);
    if(!row)return {found:false,value:null};
    const profile=(row.profile??{}) as Record<string,unknown>;
    const office=type==='civil_registry_office';
    const value=field==='name'?row.name:field==='website'?row.website:field==='phone'?profile.telephone:office&&field==='booking_url'?profile.appointment_url:office&&field==='information_url'?profile.information_url??row.website:profile[field];
    return {found:true,value};
   };
   const save=async(type:string,row:{id:string},reason:string)=>db.query(`INSERT INTO verification_metadata_history(record_type,record_id,previous_record,reason,created_by) VALUES($1,$2::uuid,$3::jsonb,$4,'verification_audit_20261221')`,[type,row.id,JSON.stringify(row),reason]);
   const active=(await db.query(`SELECT * FROM field_verifications WHERE status='active' FOR UPDATE`)).rows;
   for(const row of active){
    const current=await read(row.entity_type,row.entity_id,row.field_name);
    const known=knownValue(row.verified_value)&&!(typeof row.verified_value==='string'&&!row.verified_value.trim());
    if(known&&current.found&&sameValue(current.value,row.verified_value))continue;
    await save('field_verification',row,!known?'unknown_value_cannot_be_verified':'verified_value_not_currently_published');
    await db.query(`UPDATE field_verifications SET status='invalidated',invalidated_at=now(),updated_at=now(),updated_by='verification_audit_20261221' WHERE id=$1::uuid`,[row.id]);
   }
   const approved=(await db.query(`SELECT * FROM verification_change_proposals WHERE status='approved' FOR UPDATE`)).rows;
   for(const row of approved){
    const current=await read(row.entity_type,row.entity_id,row.field_name);
    if(current.found&&sameValue(current.value,row.proposed_value))continue;
    await save('change_proposal',row,'editorial_approval_without_matching_publication');
    await db.query(`UPDATE verification_change_proposals SET status='approved_pending_publication',updated_at=now(),updated_by='verification_audit_20261221' WHERE id=$1::uuid`,[row.id]);
   }
   await db.query('COMMIT');console.log('CHECK_VERIFICATION_HISTORY_PASS');
  }catch(e){await db.query('ROLLBACK');throw e;}
 }finally{await db.end();await publicDb.end();}
}
main().catch(()=>{console.error('CHECK_VERIFICATION_HISTORY_FAIL');process.exitCode=1;});
