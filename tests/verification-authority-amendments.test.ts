import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {applyHorgenVenueAmendments,horgenOfficeId,horgenVenueAmendments} from '../lib/verification-authority-amendments';
const enabled=!!process.env.VERIFICATION_TEST_DATABASE_URL;
const integration=enabled?test:test.skip;
integration('official rooms retain stable IDs, provenance and qualified capacity; replay creates no duplicate',async()=>{
 const url=process.env.VERIFICATION_TEST_DATABASE_URL!;assert.ok(['127.0.0.1','localhost'].includes(new URL(url).hostname));
 const db=new pg.Client({connectionString:url});await db.connect();
 try{
  await db.query('ALTER TABLE web_public_venues ADD COLUMN city text');
  await db.query('INSERT INTO web_public_offices(id,name,profile) VALUES($1,$2,$3)',[horgenOfficeId,'Zivilstandskreis Horgen',{}]);
  await db.query('INSERT INTO web_public_venues(id,name,profile) VALUES($1,$2,$3)',['2967ba28-a597-5710-82ce-03b4d999bbe9','Gemeindehaus Horgen',{}]);
  await db.query('INSERT INTO web_public_venue_office_assignments(office_id,venue_id) VALUES($1,$2)',[horgenOfficeId,'2967ba28-a597-5710-82ce-03b4d999bbe9']);
  let recorded=0;const record=async()=>{recorded++;};
  await applyHorgenVenueAmendments(db,record);await applyHorgenVenueAmendments(db,record);
  const rows=(await db.query('SELECT id::text,profile FROM web_public_venues WHERE id=ANY($1::uuid[])',[horgenVenueAmendments.map(v=>v.id)])).rows;
  assert.equal(rows.length,2);assert.ok(recorded>=4);
  const villa=rows.find(r=>r.id===horgenVenueAmendments[0].id);assert.equal(villa.profile.capacity_max,100);assert.equal(villa.profile.wheelchair_accessible,undefined);
  const expanded=rows.find(r=>r.id===horgenVenueAmendments[1].id);assert.equal(expanded.profile.capacity_max,undefined);assert.match(expanded.profile.capacity_notes,/40–50/);
  assert.equal(Number((await db.query('SELECT count(*) n FROM web_public_venue_office_assignments WHERE office_id=$1',[horgenOfficeId])).rows[0].n),3);
 }finally{await db.end();}
});
