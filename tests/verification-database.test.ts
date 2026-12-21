import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../lib/prisma';
import { tokenHash, requestByToken, createVerificationRequest } from '../lib/verification';
import { POST } from '../app/api/verify/[token]/submit/route';
import { POST as reviewProposal } from '../app/admin/api/verification-proposals/[id]/route';
import type { VerificationSnapshot } from '../lib/verification';
const integration = process.env.VERIFICATION_TEST_DATABASE_URL ? test : test.skip;
test.before(() => {
 if (!process.env.VERIFICATION_TEST_DATABASE_URL) return;
 const url = new URL(process.env.VERIFICATION_TEST_DATABASE_URL);
 assert.ok(['localhost','127.0.0.1','::1'].includes(url.hostname), 'Integration tests require an explicitly selected local test database');
 assert.equal(process.env.DATABASE_URL, process.env.VERIFICATION_TEST_DATABASE_URL);
 assert.equal(process.env.WEB_PUBLIC_REPLICA_DATABASE_URL?.split('?')[0],process.env.VERIFICATION_TEST_DATABASE_URL.split('?')[0]);
});
const office='11111111-1111-4111-8111-111111111111',venue='22222222-2222-4222-8222-222222222222';
const snap:VerificationSnapshot={office:{entityType:'civil_registry_office',id:office,name:'ISOLATED TEST OFFICE',fields:{name:'ISOLATED TEST OFFICE',email:null}},venues:[{entityType:'wedding_venue',id:venue,name:'ISOLATED TEST ROOM',fields:{name:'ISOLATED TEST ROOM',capacity_max:30,ceremony_days:null}}]};
let seq=0;
async function fixture(){const token=('isolatedtest'+(++seq)).padEnd(43,'x');const id=crypto.randomUUID();await prisma.$executeRaw`INSERT INTO verification_requests(id,office_id,token_hash,language_code,source_type,source_name,snapshot,expires_at) VALUES(${id}::uuid,${office}::uuid,${tokenHash(token)},'de','internal','ISOLATED TEST OFFICE',${JSON.stringify(snap)}::jsonb,now()+interval '1 day')`;return {id,token};}
async function send(token:string,body:unknown){return POST(new Request('http://localhost/api/verify/test/submit',{method:'POST',headers:{'content-type':'application/json','x-forwarded-for':`127.0.0.${seq}`},body:JSON.stringify(body)}),{params:Promise.resolve({token})});}
integration('actual API writes a correction atomically, retains unknowns and prevents replay',async()=>{
 const {id,token}=await fixture();
 const body={changes:{[`wedding_venue:${venue}:ceremony_days`]:'Freitag und bestimmte Samstage'}};
 const response=await send(token,body);assert.equal(response.status,200);assert.equal((await response.json()).received,true);
 const p=await prisma.$queryRaw<Array<{proposed_value:string}>>`SELECT proposed_value FROM verification_change_proposals WHERE verification_request_id=${id}::uuid`;assert.equal(p.length,1);assert.equal(p[0].proposed_value,'Freitag und bestimmte Samstage');
 const f=await prisma.$queryRaw`SELECT id FROM field_verifications WHERE verification_request_id=${id}::uuid`;assert.deepEqual(f,[]);
 assert.equal((await requestByToken(token,true))?.status,'submitted');assert.equal(await requestByToken(token),null);
 assert.equal((await send(token,body)).status,409);
 assert.equal((await prisma.$queryRaw<Array<{n:bigint}>>`SELECT count(*) n FROM verification_change_proposals WHERE verification_request_id=${id}::uuid`)[0].n,BigInt(1));
});
integration('confirming edited values fails without consuming the link',async()=>{
 const {token}=await fixture();assert.equal((await send(token,{changes:{[`wedding_venue:${venue}:capacity_max`]:40},confirmAll:true})).status,400);
 assert.equal((await requestByToken(token))?.status,'active');
});
integration('explicit confirmation saves known fields, never null, and completed page remains readable',async()=>{
 const {id,token}=await fixture();assert.equal((await send(token,{changes:{},confirmAll:true})).status,200);
 const rows=await prisma.$queryRaw<Array<{field_name:string;verified_value:unknown}>>`SELECT field_name,verified_value FROM field_verifications WHERE verification_request_id=${id}::uuid`;
 assert.equal(rows.length,3);assert.ok(rows.every(r=>r.verified_value!==null));assert.equal((await requestByToken(token,true))?.status,'completed');
});
integration('revocation is enforced even when legacy status remains active',async()=>{
 const {id,token}=await fixture();await prisma.$executeRaw`UPDATE verification_requests SET revoked_at=now() WHERE id=${id}::uuid`;
 assert.equal((await send(token,{changes:{},confirmAll:true})).status,404);
});
integration('partial field confirmation closes the request as submitted, not fully completed',async()=>{
 const {token}=await fixture();
 assert.equal((await send(token,{changes:{},confirmEntities:[`wedding_venue:${venue}`]})).status,200);
 assert.equal((await requestByToken(token,true))?.status,'submitted');
});
integration('review approval is distinct from publication and cannot create false verification',async()=>{
 const {id,token}=await fixture();await send(token,{changes:{[`wedding_venue:${venue}:capacity_max`]:40}});
 const rows=await prisma.$queryRaw<Array<{id:string}>>`SELECT id::text FROM verification_change_proposals WHERE verification_request_id=${id}::uuid`;
 const form=new FormData();form.set('decision','approved');const make=()=>new Request('http://localhost/admin/api/verification-proposals/test',{method:'POST',body:form});
 assert.equal((await reviewProposal(make(),{params:Promise.resolve({id:rows[0].id})})).status,303);
 const proposal=(await prisma.$queryRaw<Array<{status:string}>>`SELECT status FROM verification_change_proposals WHERE id=${rows[0].id}::uuid`)[0];assert.equal(proposal.status,'approved_pending_publication');
 assert.deepEqual(await prisma.$queryRaw`SELECT id FROM field_verifications WHERE verification_request_id=${id}::uuid`,[]);
 assert.equal((await reviewProposal(make(),{params:Promise.resolve({id:rows[0].id})})).status,409);
});
integration('failed snapshot replacement retains active link; fresh links expire in future',async()=>{
 const {id}=await fixture();await prisma.$executeRaw`INSERT INTO web_public_offices(id,name,website,profile) VALUES(${office}::uuid,'ISOLATED TEST OFFICE','https://example.org','{}')`;
 await prisma.$executeRaw`INSERT INTO web_public_venues(id,name,website,profile) VALUES(${venue}::uuid,'ISOLATED TEST ROOM','https://example.org','{}')`;
 await prisma.$executeRaw`INSERT INTO web_public_venue_office_assignments(office_id,venue_id) VALUES(${office}::uuid,${venue}::uuid)`;
 const duplicate=crypto.randomUUID();await prisma.$executeRaw`INSERT INTO web_public_venues(id,name,profile) VALUES(${duplicate}::uuid,'ISOLATED TEST ROOM','{}')`;
 await prisma.$executeRaw`INSERT INTO web_public_venue_office_assignments(office_id,venue_id) VALUES(${office}::uuid,${duplicate}::uuid)`;
 await assert.rejects(()=>createVerificationRequest({officeId:office,languageCode:'de',sourceType:'internal',days:15,replaceExisting:true}),/snapshot_requires_review/);
 assert.equal((await prisma.$queryRaw<Array<{status:string}>>`SELECT status FROM verification_requests WHERE id=${id}::uuid`)[0].status,'active');
 await prisma.$executeRaw`UPDATE web_public_venues SET name='ANOTHER ISOLATED ROOM' WHERE id=${duplicate}::uuid`;
 const result=await createVerificationRequest({officeId:office,languageCode:'de',sourceType:'internal',days:15,replaceExisting:true});
 assert.ok(result.expiresAt>new Date());assert.equal((await requestByToken(result.token))?.status,'active');
 assert.equal((await prisma.$queryRaw<Array<{status:string}>>`SELECT status FROM verification_requests WHERE id=${id}::uuid`)[0].status,'revoked');
});
test.after(async()=>{if (!process.env.VERIFICATION_TEST_DATABASE_URL) return; await prisma.$disconnect(); const {replicaPool}=await import('../lib/verification'); await replicaPool().end();});
