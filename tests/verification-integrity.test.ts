import assert from 'node:assert/strict';
import test from 'node:test';
import { expiryAfterDays, normalizeInput, placeholderName } from '../lib/verification-input';
import { prepareSubmission } from '../lib/verification-submission';
import type { VerificationSnapshot } from '../lib/verification';
const office={entityType:'civil_registry_office' as const,id:'11111111-1111-4111-8111-111111111111',name:'Test office',fields:{name:'Test office',email:null}};
const venue={entityType:'wedding_venue' as const,id:'22222222-2222-4222-8222-222222222222',name:'Test room',fields:{name:'Test room',capacity_min:10,capacity_max:30,ceremony_days:null,wheelchair_accessible:false}};
const snapshot:VerificationSnapshot={office,venues:[venue]};
const k=(field:string)=>`${venue.entityType}:${venue.id}:${field}`;
test('ordinary schedule text and qualified Saturdays are preserved',()=>{
 const p=prepareSubmission(snapshot,null,{changes:{[k('ceremony_days')]:'Freitag, bestimmte Samstage nach Vereinbarung'}});
 assert.equal(p.proposals[0].value,'Freitag, bestimmte Samstage nach Vereinbarung');assert.equal(p.confirmations.length,0);
});
test('confirm all rejects modifications rather than discarding them',()=>assert.throws(()=>prepareSubmission(snapshot,null,{changes:{[k('capacity_max')]:40},confirmAll:true}),/edited_confirmation/));
test('only explicitly checked known values are confirmed; false is a known value',()=>{
 const p=prepareSubmission(snapshot,null,{changes:{},confirmEntities:[`${venue.entityType}:${venue.id}`]});
 assert.equal(p.confirmations.length,4);assert.ok(p.confirmations.some(f=>f.value===false));assert.ok(!p.confirmations.some(f=>f.field==='ceremony_days'));
});
test('partial correction never confirms all untouched fields',()=>assert.equal(prepareSubmission(snapshot,null,{changes:{[k('capacity_max')]:40}}).confirmations.length,0));
test('empty submission cannot pretend to be verification',()=>assert.throws(()=>prepareSubmission(snapshot,null,{changes:{}}),/nothing_selected/));
test('malformed payload and out of scope fields are rejected',()=>{
 for(const b of [null,[],{changes:[]},{changes:{},confirmAll:'yes'},{changes:{},confirmEntities:'all'}]) assert.throws(()=>prepareSubmission(snapshot,null,b));
 assert.throws(()=>prepareSubmission(snapshot,null,{changes:{arbitrary:42}}),/out_of_scope/);
 assert.throws(()=>prepareSubmission(snapshot,venue.id,{changes:{[`civil_registry_office:${office.id}:name`]:'Other'}}),/out_of_scope/);
});
test('whole nonnegative capacities only, including valid zero',()=>{
 for(const v of [-1,NaN,Infinity,'30 people','1.5',{},true])assert.throws(()=>normalizeInput('capacity_max',v));
 assert.equal(normalizeInput('capacity_max','0'),0);
 assert.throws(()=>prepareSubmission(snapshot,null,{changes:{[k('capacity_min')]:40}}),/capacity_range/);
});
test('clearing an existing value requires explicit acknowledgement',()=>{
 assert.throws(()=>prepareSubmission(snapshot,null,{changes:{[k('capacity_max')]:null}}),/confirm_clear/);
 assert.equal(prepareSubmission(snapshot,null,{changes:{[k('capacity_max')]:null},clearFields:[k('capacity_max')]}).proposals[0].value,null);
});
test('legacy structures are preserved and object key order does not invent changes',()=>{
 const v={...venue,fields:{ceremony_days:{monday:true,friday:false},name:venue.name}};
 const p=prepareSubmission({office,venues:[v]},null,{changes:{[k('ceremony_days')]:{friday:false,monday:true}},confirmAll:true});
 assert.equal(p.proposals.length,0);
 assert.deepEqual(normalizeInput('ceremony_days','["friday"]'),['friday']);
});
test('legacy invalid URLs cannot acquire verification status',()=>{
 const v={...venue,fields:{name:venue.name,booking_url:'Onlineformular'}};
 assert.throws(()=>prepareSubmission({office,venues:[v]},null,{changes:{},confirmAll:true}),/scope_unresolved/);
 assert.throws(()=>normalizeInput('booking_url','Onlineformular'),/url/);
});
test('internal placeholder is excluded while actual rooms remain',()=>{
 assert.ok(placeholderName('Traulokale Lenzburg: offizielle Liste noch zu prüfen'));
 assert.ok(!placeholderName('Schloss Hallwyl – Wilhelmina'));
 const p={...venue,name:'Traulokale Lenzburg: offizielle Liste noch zu prüfen'};
 assert.throws(()=>prepareSubmission({office,venues:[p]},null,{changes:{[k('capacity_max')]:40}}),/scope_unresolved/);
});
test('15-day default uses current time, including across Zurich DST',()=>{
 const now=new Date('2026-12-21T16:00:00Z');assert.equal(expiryAfterDays(15,now).toISOString(),'2027-01-05T16:00:00.000Z');
 assert.equal(expiryAfterDays(1,new Date('2027-03-27T16:00:00Z')).toISOString(),'2027-03-28T16:00:00.000Z');
 for(const d of [0,-1,366,1.5])assert.throws(()=>expiryAfterDays(d,now));
});

test('approved legacy aliases collapse without merging unrelated same-name rooms', async()=>{
 const {normalizeVerificationSnapshot}=await import('../lib/verification-snapshot');
 const alias={...venue,id:'cbc51408-7a20-5b50-9c8e-accb8998343b',name:'Sust Horgen'};
 const canonical={...venue,id:'6d97b32c-9303-5860-bca6-b71f3c2d7921',name:'Sust Horgen'};
 const result=normalizeVerificationSnapshot({office,venues:[alias,canonical]});
 assert.equal(result.venues.length,1);assert.equal(result.venues[0].id,canonical.id);assert.deepEqual(result.issues,[]);
 const unrelated=normalizeVerificationSnapshot({office,venues:[venue,{...venue,id:'33333333-3333-4333-8333-333333333333'}]});
 assert.ok(unrelated.issues?.some(i=>i.startsWith('duplicate_name:')));
});
test('historical non-URL hints are retained as notes, never presented as booking links', async()=>{
 const {normalizeVerificationSnapshot}=await import('../lib/verification-snapshot');
 const result=normalizeVerificationSnapshot({office:{...office,fields:{...office.fields,booking_url:'Onlineformular'}},venues:[venue]});
 assert.equal(result.office.fields.booking_url,null);assert.match(String(result.office.fields.notes),/Onlineformular/);assert.deepEqual(result.issues,[]);
});

test('unknown nested schedule objects never acquire a confirmation',()=>{
 const v={...venue,fields:{name:'Room',ceremony_days:{monday:null,tuesday:null}}};
 const p=prepareSubmission({office,venues:[v]},null,{changes:{},confirmAll:true});
 assert.ok(p.confirmations.every(f=>f.field!=='ceremony_days'));
});
test('legacy explicit booleans and numeric capacity are readable without guessing qualifiers',async()=>{
 const {normalizeVerificationSnapshot}=await import('../lib/verification-snapshot');
 const r=normalizeVerificationSnapshot({office,venues:[{...venue,fields:{name:venue.name,capacity_max:'30',wheelchair_accessible:'Ja',indoor:'teilweise'}}]});
 assert.equal(r.venues[0].fields.capacity_max,30);assert.equal(r.venues[0].fields.wheelchair_accessible,true);
 assert.equal(r.venues[0].fields.indoor,null);assert.match(String(r.venues[0].fields.notes),/teilweise/);
});
test('publication-locked venues cannot reappear in authority snapshots',async()=>{
 const {normalizeVerificationSnapshot}=await import('../lib/verification-snapshot');
 const result=normalizeVerificationSnapshot({office,venues:[venue,{...venue,id:'94b33804-4eff-5f8d-b163-a3f829ea4c12',name:'Old Sala Municipio Arogno'}]});
 assert.deepEqual(result.venues.map(v=>v.id),[venue.id]);
});
