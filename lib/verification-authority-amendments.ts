import type { Client } from 'pg';

const sourceDate='2026-12-21';
export const horgenOfficeId='a9ebd9db-349b-56ae-b40b-eef15f9279d1';
const base='https://www.horgen.ch/leben-in-horgen/freizeit/raumreservationen/';
export const horgenVenueAmendments=[
 {id:'f28c3ad7-2173-5d5f-a20c-38aa56081a2f',name:'Trauzimmer Villa Seerose',city:'Horgen',slug:'trauzimmer-villa-seerose',source:base+'trauzimmer-villa-seerose.html/689',profile:{official_ceremony_possible:true,capacity_max:100,capacity_notes:'Gemäss Gemeindeseite Platz für 20 bis maximal 100 Personen; Einschluss von Paar, Trauzeugen und Amt nicht präzisiert.',fees:'Raummiete CHF 500 für die Trauung; CHF 800 mit anschliessend bis zu zwei Stunden Aufenthalt.',notes:'Trauzimmer im Hochparterre. Ein Apéro ist nach der Trauung bis zu zwei Stunden möglich. Barrierefreiheit nicht bestätigt.'}},
 {id:'c76e8450-3af5-5f86-a2c2-b70ace174953',name:'Trauzimmer Gemeindehaus Oberrieden',city:'Oberrieden',slug:'trauzimmer-gemeindehaus-oberrieden',source:base+'trauzimmer-oberrieden.html/687',profile:{official_ceremony_possible:true,capacity_notes:'20 Personen; gemäss Gemeindeseite erweiterbar für ungefähr 40–50 Personen. Keine exakte Maximalkapazität bestätigt.',fees:'Keine Raummiete; Wegpauschale CHF 50.',notes:'Aufgrund des Schalterbetriebs ist ein Apéro im Gemeindehaus nicht möglich.'}}
];
export type AmendmentRecorder=(key:string,before:unknown,after:unknown,source:string)=>Promise<void>;

/** Uses stable source-URL UUIDs only for genuinely missing rooms. Existing
 * matches keep their IDs. The caller stages/backups before any public write. */
export async function applyHorgenVenueAmendments(db:Client,record:AmendmentRecorder,officeId=horgenOfficeId){
 const template=(await db.query('SELECT * FROM web_public_venues WHERE id=$1::uuid',['2967ba28-a597-5710-82ce-03b4d999bbe9'])).rows[0]
   ?? (await db.query('SELECT v.* FROM web_public_venues v JOIN web_public_venue_office_assignments a ON a.venue_id=v.id WHERE a.office_id=$1::uuid LIMIT 1',[officeId])).rows[0];
 if(!template)throw new Error('office_template_missing');
 const assignment=(await db.query('SELECT * FROM web_public_venue_office_assignments WHERE office_id=$1::uuid LIMIT 1',[officeId])).rows[0];
 if(!assignment)throw new Error('office_assignment_missing');
 for(const item of horgenVenueAmendments){
  const found=(await db.query(`SELECT * FROM web_public_venues WHERE id=$1::uuid OR website=$2 OR profile->>'information_url'=$2 OR (lower(name)=lower($3) AND city=$4)`,[item.id,item.source,item.name,item.city])).rows;
  if(found.length>1)throw new Error('ambiguous_existing_venue');
  const existing=found[0];if(existing&&(existing.profile?.published===false||existing.profile?.publication_locked===true))throw new Error('publication_lock');
  const id=existing?.id??item.id;
  const provenance={source_type:'official_municipal_website_and_reply',source_url:item.source,checked_at:sourceDate,reply_received_at:'2026-12-16',fields:Object.keys(item.profile)};
  const profile={...(existing?.profile??{}),...item.profile,information_url:item.source,source_url_detail:item.source,authority_source:provenance};
  const patch={id,legacy_id:existing?.legacy_id??null,name:item.name,website:item.source,canonical_slug:existing?.canonical_slug??item.slug,address_line1:existing?.address_line1??null,postal_code:existing?.postal_code??null,city:item.city,canton_code:'ZH',last_verified_at:existing?.last_verified_at??null,profile};
  await record('venue:'+id,existing??null,patch,item.source);
  if(existing){await db.query('UPDATE web_public_venues SET website=$2,profile=$3::jsonb WHERE id=$1::uuid',[id,item.source,JSON.stringify(profile)]);}
  else {await db.query(`INSERT INTO web_public_venues SELECT (jsonb_populate_record(NULL::web_public_venues,to_jsonb(v)||$2::jsonb)).* FROM web_public_venues v WHERE id=$1::uuid`,[template.id,JSON.stringify(patch)]);}
  const linked=(await db.query('SELECT 1 FROM web_public_venue_office_assignments WHERE venue_id=$1::uuid AND office_id=$2::uuid',[id,officeId])).rows.length;
  if(!linked){
   const link={...assignment,id:crypto.randomUUID(),office_id:officeId,venue_id:id};
   await record('assignment:'+id,null,link,item.source);
   await db.query('INSERT INTO web_public_venue_office_assignments SELECT (jsonb_populate_record(NULL::web_public_venue_office_assignments,$1::jsonb)).*',[JSON.stringify(link)]);
  }
 }
}
