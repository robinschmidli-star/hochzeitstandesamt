// Read-only diagnostic. No tokens, connection strings or raw exception details are emitted.
import pg from 'pg';
const {Client}=pg;
for (const [label,keys] of [['workflow',['DATABASE_URL']],['public',['REPLICA_PUBLISH_DATABASE_URL','WEB_PUBLIC_REPLICA_DATABASE_URL','PUBLIC_REPLICA_DATABASE_URL']]]) {
 const key=keys.find(k=>process.env[k]); if(!key){console.log('VERIFY_AUDIT '+label+' missing_config');continue;}
 let c;try{
 const u=new URL(process.env[key]);const ssl=u.searchParams.get('sslmode');u.searchParams.delete('sslmode');
 c=new Client({connectionString:u.toString(),connectionTimeoutMillis:12000,ssl:ssl||process.env.PUBLIC_REPLICA_DATABASE_SSL==='require'?{rejectUnauthorized:process.env.PUBLIC_REPLICA_DATABASE_SSL_VERIFY!=='false'}:undefined});await c.connect();await c.query('BEGIN READ ONLY');
 console.log('VERIFY_AUDIT '+label+' connected');
 const tables=(await c.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public'")).rows.map(r=>r.table_name);
 console.log('VERIFY_AUDIT '+label+' tables '+JSON.stringify(tables.filter(x=>/verif|web_public|review/.test(x))));
 if(tables.includes('verification_requests')){
 const rs=(await c.query("SELECT id::text,source_name,status,submitted_at,completed_at,expires_at,created_at,jsonb_array_length(snapshot->'venues') venue_count FROM verification_requests WHERE source_name ILIKE ANY($1) ORDER BY created_at DESC LIMIT 22",[['%Horgen%','%Lenzburg%','%Brugg%','%Glarus%','%Zollikon%']])).rows;for(const r of rs)console.log('VERIFY_AUDIT request '+JSON.stringify(r));
 console.log('VERIFY_AUDIT submissions '+JSON.stringify((await c.query("SELECT r.source_name,count(DISTINCT p.id)::int proposals,count(DISTINCT f.id)::int confirmations FROM verification_requests r LEFT JOIN verification_change_proposals p ON p.verification_request_id=r.id LEFT JOIN field_verifications f ON f.verification_request_id=r.id WHERE r.source_name ILIKE ANY($1) GROUP BY r.id",[['%Horgen%','%Lenzburg%']])).rows));
 console.log('VERIFY_AUDIT active_count '+JSON.stringify((await c.query("SELECT status,count(*)::int count FROM verification_requests GROUP BY status")).rows));
 }
 if(tables.includes('web_public_venues')){
 for(const r of (await c.query("SELECT id::text,name,profile->>'published' published,profile->>'publication_locked' publication_locked,website FROM web_public_venues WHERE name ILIKE ANY($1) LIMIT 16",[['%Sust%','%Seerose%','%Oberrieden%','%Branca%','%Lenzburg%']])).rows)console.log('VERIFY_AUDIT venue '+JSON.stringify(r));
 console.log('VERIFY_AUDIT assignments '+JSON.stringify((await c.query("SELECT a.office_id::text,a.venue_id::text FROM web_public_venue_office_assignments a JOIN web_public_offices o ON o.id=a.office_id WHERE o.name ILIKE '%Horgen%'")).rows));
 }
 await c.query('ROLLBACK');
 }catch(e){console.log('VERIFY_AUDIT '+label+' error '+(e.code||e.name));}finally{await c?.end().catch(()=>{});}
}