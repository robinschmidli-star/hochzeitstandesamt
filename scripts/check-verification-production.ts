/** Internal-only persistence check. No actual authority confirmation is created. */
import {randomUUID} from 'node:crypto';
import {prisma} from '../lib/prisma';
import {createSecureToken,tokenHash,requestByToken} from '../lib/verification';
import {POST} from '../app/api/verify/[token]/submit/route';
async function check(){
 const id=randomUUID(),officeId=randomUUID(),venueId=randomUUID(),token=createSecureToken();
 const snapshot={office:{entityType:'civil_registry_office',id:officeId,name:'INTERNAL QA – not an authority',fields:{name:'INTERNAL QA – not an authority'}},venues:[{entityType:'wedding_venue',id:venueId,name:'INTERNAL QA – not a real venue',fields:{name:'INTERNAL QA – not a real venue',ceremony_days:null}}]};
 try{
  await prisma.$executeRaw`INSERT INTO verification_requests(id,office_id,token_hash,language_code,source_type,source_name,snapshot,expires_at,created_by) VALUES(${id}::uuid,${officeId}::uuid,${tokenHash(token)},'de','internal','INTERNAL QA – not an authority',${JSON.stringify(snapshot)}::jsonb,now()+interval '10 minutes','verification_selftest_20261221')`;
  const body={changes:{[`wedding_venue:${venueId}:ceremony_days`]:'Freitag nach Vereinbarung (interner Funktionstest)'}};
  const send=()=>POST(new Request('https://www.hochzeitstandesamt.ch/api/verify/internal-test/submit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),{params:Promise.resolve({token})});
  const first=await send();if(first.status!==200)throw new Error('write_failed');
  const row=(await prisma.$queryRaw<Array<{n:bigint}>>`SELECT count(*) n FROM verification_change_proposals WHERE verification_request_id=${id}::uuid`)[0];
  if(Number(row.n)!==1||(await requestByToken(token,true))?.status!=='submitted')throw new Error('read_failed');
  if((await send()).status!==409)throw new Error('replay_failed');
  console.log('CHECK_PRODUCTION_PERSISTENCE_PASS');
 }finally{
  await prisma.$executeRaw`UPDATE verification_change_proposals SET status='rejected',reviewed_at=now(),reviewed_by='internal_selftest_cleanup',updated_at=now() WHERE verification_request_id=${id}::uuid`;
  await prisma.$executeRaw`UPDATE verification_requests SET status='revoked',revoked_at=now(),updated_at=now(),updated_by='internal_selftest_cleanup' WHERE id=${id}::uuid`;
 }
}
check().catch(()=>{console.error('CHECK_PRODUCTION_PERSISTENCE_FAIL');process.exitCode=1;}).finally(()=>prisma.$disconnect());
