/** Explicit approved amendments. Private staging/backups stay in PostgreSQL;
 * build logs receive only PASS/FAIL, never rows, tokens or DB errors. */
import pg from 'pg';
import {publicReplicaPoolConfig} from '../lib/public-replica-pg';
import {applyHorgenVenueAmendments} from '../lib/verification-authority-amendments';
async function main(){
 if(!process.argv.includes('--apply'))throw new Error('explicit_apply_required');
 const workflow=process.env.DATABASE_URL,writer=process.env.REPLICA_PUBLISH_DATABASE_URL;
 if(!workflow||!writer)throw new Error('configuration');
 const stage=new pg.Client(publicReplicaPoolConfig(workflow));const db=new pg.Client(publicReplicaPoolConfig(writer));
 await stage.connect();await db.connect();
 try{
  await stage.query(`CREATE TABLE IF NOT EXISTS verification_authority_amendments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),amendment_key text NOT NULL,previous_value jsonb,replacement_value jsonb NOT NULL,source_url text NOT NULL,approved_by text NOT NULL,status text NOT NULL DEFAULT 'staged',canonical_reconciliation_required boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now(),applied_at timestamptz)`);
  const ids:string[]=[];
  const record=async(key:string,before:unknown,after:unknown,source:string)=>{
   const r=await stage.query(`INSERT INTO verification_authority_amendments(amendment_key,previous_value,replacement_value,source_url,approved_by) VALUES($1,$2::jsonb,$3::jsonb,$4,'user_approved_verified_corrections_20261221') RETURNING id::text`,[key,JSON.stringify(before),JSON.stringify(after),source]);ids.push(r.rows[0].id);
  };
  await db.query('BEGIN');
  try{
   await applyHorgenVenueAmendments(db,record);
   // Municipal replies identify these official information/booking destinations.
   for(const [id,patch,source] of [
    ['e2913c48-d17d-5b80-8b6e-5c58ce073f5a',{information_url:'https://www.lenzburg.ch/dienstleistungen/106093',appointment_url:'https://www.lenzburg.ch/dienstleistungen/106093',opening_hours_from_2027_01_01:'Montag bis Freitag, 08.00–11.30 Uhr; Termine ausserhalb telefonisch vereinbar.'},'https://www.lenzburg.ch/dienstleistungen/106093'],
   ] as const){
    const old=(await db.query('SELECT * FROM web_public_offices WHERE id=$1::uuid FOR UPDATE',[id])).rows[0];if(!old)throw new Error('office_not_found');
    await record('office:'+id,old,{profile:{...old.profile,...patch}},source);
    await db.query('UPDATE web_public_offices SET profile=profile||$2::jsonb WHERE id=$1::uuid',[id,JSON.stringify(patch)]);
   }
   for(const [id,patch,source] of [
    ['bc234285-39a0-5407-b641-7a381c02d4a7',{appointment_url:'https://www.brugg.ch/politik-und-verwaltung/abteilungen/zivilstandsamt/kontaktformular.html/302'},'https://www.brugg.ch/politik-und-verwaltung/abteilungen/zivilstandsamt/kontaktformular.html/302'],
    ['34a1ec02-f977-510c-9d34-326980f73327',{information_url:'https://www.zollikon.ch/ehe-partnerschaft-scheidung-trennung/62665'},'https://www.zollikon.ch/ehe-partnerschaft-scheidung-trennung/62665']
   ] as const){
    const found=(await db.query('SELECT * FROM web_public_offices WHERE id=$1::uuid FOR UPDATE',[id])).rows;
    if(found.length!==1)throw new Error('ambiguous_office');const old=found[0];
    await record('office:'+old.id,old,{profile:{...old.profile,...patch}},source);
    await db.query('UPDATE web_public_offices SET profile=profile||$2::jsonb WHERE id=$1::uuid',[old.id,JSON.stringify(patch)]);
   }
   const room=(await db.query('SELECT * FROM web_public_venues WHERE id=$1::uuid FOR UPDATE',['1986b9bc-55c4-5216-8e61-4a640ffd10bb'])).rows[0];
   if(!room||room.profile?.published===false||room.profile?.publication_locked===true)throw new Error('room_missing_or_locked');
   const days=room.profile?.ceremony_days;
   const brissago={website:'https://www.palazzobranca.ch',profile:{...room.profile,information_url:'https://www.palazzobranca.ch',booking_url:'https://www.palazzobranca.ch/organizza-il-tuo-evento/',ceremony_times:'su richiesta',saturday_available:true,ceremony_days:days&&typeof days==='object'&&!Array.isArray(days)?{...days,saturday:true}:days?String(days).includes('sabato possibile')?String(days):String(days)+'; sabato possibile':{saturday:true},fees:'300 sala + loggia, 200 celebrazione per non dom.',wheelchair_accessible:true,reservation_required:true,indoor:true,outdoor:true,authority_source:{source_type:'municipal_reply_spreadsheet',reply_received_at:'2026-12-01',document:'Brissago_Palazzo_Branca_Baccala_Verifica_Completamento.xlsx',column:'E (Risposta)',note:'Only explicit additions adopted; blank cells do not confirm the prefilled values.'}}};
   await record('venue:'+room.id,room,brissago,'https://www.palazzobranca.ch');
   await db.query('UPDATE web_public_venues SET website=$2,profile=$3::jsonb WHERE id=$1::uuid',[room.id,brissago.website,JSON.stringify(brissago.profile)]);
   const castles=(await db.query(`SELECT * FROM web_public_venues WHERE name ILIKE '%Habsburg%' FOR UPDATE`)).rows;
   if(castles.length!==1)throw new Error('ambiguous_habsburg');
   const castle=castles[0],castlePatch={...castle.profile,ceremony_days:'Freitag sowie bestimmte Samstage; Termin beim Schlossrestaurant vorgängig abstimmen.',ceremony_times:'Für auswärtige Traulokale: Freitag 16.00 Uhr; an bestimmten Samstagen 12.30 Uhr.',booking_url:'https://www.brugg.ch/politik-und-verwaltung/abteilungen/zivilstandsamt/kontaktformular.html/302'};
   await record('venue:'+castle.id,castle,{profile:castlePatch},'https://www.brugg.ch/politik-und-verwaltung/abteilungen/zivilstandsamt/kontaktformular.html/302');
   await db.query('UPDATE web_public_venues SET profile=$2::jsonb WHERE id=$1::uuid',[castle.id,JSON.stringify(castlePatch)]);
   await db.query('COMMIT');
  }catch(e){await db.query('ROLLBACK');throw e;}
  await stage.query(`UPDATE verification_authority_amendments SET status='public_projection_applied',applied_at=now() WHERE id=ANY($1::uuid[])`,[ids]);
  console.log('CHECK_AUTHORITY_AMENDMENTS_PASS');
 }finally{await stage.end();await db.end();}
}
main().catch(()=>{console.error('CHECK_AUTHORITY_AMENDMENTS_FAIL');process.exitCode=1;});
