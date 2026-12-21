// Privacy-preserving checks only. No row data, tokens or exceptions are emitted.
import pg from 'pg';
const checks=[];
for(const [kind,keys] of [['workflow',['DATABASE_URL']],['public',['REPLICA_PUBLISH_DATABASE_URL','WEB_PUBLIC_REPLICA_DATABASE_URL','PUBLIC_REPLICA_DATABASE_URL']]]){
const key=keys.find(k=>process.env[k]);let c;
try { if(!key)throw new Error();const u=new URL(process.env[key]);const ssl=u.searchParams.get('sslmode');u.searchParams.delete('sslmode');c=new pg.Client({connectionString:u.toString(),connectionTimeoutMillis:10000,ssl:ssl||process.env.PUBLIC_REPLICA_DATABASE_SSL==='require'?{rejectUnauthorized:process.env.PUBLIC_REPLICA_DATABASE_SSL_VERIFY!=='false'}:undefined});await c.connect();await c.query('BEGIN READ ONLY');
if(kind==='workflow'){const r=await c.query("SELECT EXISTS(SELECT 1 FROM verification_requests WHERE source_name ILIKE $1 AND submitted_at IS NOT NULL) ok",['%Horgen%']);checks.push(r.rows[0].ok?'CHECK_SUBMISSION_A_PASS':'CHECK_SUBMISSION_A_FAIL');await c.query("SELECT 1 FROM verification_change_proposals LIMIT 1");checks.push('CHECK_WORKFLOW_READ_PASS');}
else {await c.query("SELECT 1 FROM web_public_venues LIMIT 1");checks.push('CHECK_PUBLIC_READ_PASS');}
await c.query('ROLLBACK');}catch{checks.push(kind==='workflow'?'CHECK_WORKFLOW_READ_FAIL':'CHECK_PUBLIC_READ_FAIL');}finally{await c?.end().catch(()=>{});}}
console.log(checks.join('\n'));
