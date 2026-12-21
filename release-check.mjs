// One-time, build-only release check. No routes, no writes, no credentials in output.
import pg from "pg";
import "tsx/cjs";
import { createRequire } from "node:module";
const load = createRequire(import.meta.url);
const env = process.env;
let step = "configuration";
function requirePass(value, name) {
  if (!value) { step = name; throw new Error(); }
}
async function readOnly(connectionString, inspect) {
  const client = new pg.Client({connectionString, connectionTimeoutMillis:10000, query_timeout:15000});
  try {
    await client.connect();
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    try { await inspect(client); } finally { await client.query("ROLLBACK"); }
  } finally { await client.end(); }
}
try {
  requirePass(env.VERCEL_ENV === "production" && env.DATABASE_URL && env.CRON_SECRET
    && env.RESEND_API_KEY && env.SELECTION_EMAIL_FROM && env.SELECTION_EMAIL_MODE === "active"
    && env.ANALYTICS_REPORT_FROM && (env.WEB_PUBLIC_REPLICA_DATABASE_URL || env.PUBLIC_REPLICA_DATABASE_URL), step);
  step = "workflow connection";
  await readOnly(env.DATABASE_URL, async db => {
    for (const [table, permissions] of Object.entries({
      selection_emails:["SELECT","INSERT","UPDATE","DELETE"],
      rate_limit_buckets:["SELECT","INSERT","UPDATE","DELETE"],
      analytics_events:["SELECT","INSERT"], website_leads:["SELECT"]
    })) {
      step = table + " privileges";
      const result = await db.query("SELECT bool_and(has_table_privilege($1::text, privilege)) AS ok FROM unnest($2::text[]) AS privilege", [table,permissions]);
      requirePass(result.rows[0].ok,step);
    }
    step = "workflow schema";
    await db.query("SELECT id,created_at,updated_at,request_key,fingerprint,payload,status,provider_id FROM selection_emails LIMIT 0");
    await db.query("SELECT namespace,client_hash,count,reset_at,updated_at FROM rate_limit_buckets LIMIT 0");
    await db.query("SELECT event_name,session_id,visitor_hash,path,properties,occurred_at FROM analytics_events LIMIT 0");
    await db.query("SELECT lead_type,status,created_at FROM website_leads LIMIT 0");
    const rules = (await db.query("SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid='selection_emails'::regclass")).rows;
    requirePass(rules.some(x=>x.definition.includes("delivered")), "delivery status constraint");
    requirePass(rules.some(x=>x.definition.includes("UNIQUE (request_key)")), "unique send key");
    const keys = (await db.query("SELECT indexdef FROM pg_indexes WHERE tablename='rate_limit_buckets'")).rows;
    requirePass(keys.some(x=>x.indexdef.includes("UNIQUE") && x.indexdef.includes("(namespace, client_hash)")), "rate limit key");
    console.log("Portal check PASS workflow privileges, columns, constraints and durable limits");
  });
  step = "public projection";
  const { publicCeremonyVenues } = load("./lib/public-venues.ts");
  const { swissRegistryOffices } = load("./lib/registry-data.ts");
  await readOnly(env.WEB_PUBLIC_REPLICA_DATABASE_URL || env.PUBLIC_REPLICA_DATABASE_URL, async db => {
    step = "public venue flags";
    const ids = publicCeremonyVenues.map(v=>v.canonicalId);
    const { rows: venues } = await db.query("SELECT id FROM web_public_venues WHERE verification_status='verified' AND profile->>'published'='true' AND coalesce(profile->>'publication_locked','false')='false'");
    const visible = new Set(venues.map(r=>r.id));
    const missing = ids.filter(id=>!visible.has(id)).length;
    console.log("Portal check venues", ids.length, "projection", visible.size, "not eligible", missing);
    requirePass(!missing && new Set(ids).size===ids.length, step);
    step = "published names and office assignments";
    const changedIds = ["399d5251-b6b8-5275-93dd-66626dfa118a","72d8fb68-733a-54f3-a72a-951bf66e4784","776efdba-5725-5083-8ea1-369c9f13a921","95ac8bf5-f82a-5534-b880-3d17de1d441c","845c80ac-5ea4-5fae-8456-9091de0bc5a0","3cb4bc78-4623-5eb6-af56-8ed50e084ba6","456c5b6d-b727-5ec0-bafb-d145d0de2cfd","f7a50172-e191-5d36-bb14-dac157b2f538"];
    const changes = (await db.query("SELECT v.id,v.name,a.office_id FROM web_public_venues v JOIN web_public_venue_office_assignments a ON v.id=a.venue_id WHERE v.id=ANY($1::uuid[])",[changedIds])).rows;
    requirePass(changedIds.every(id=>changes.some(r=>{
      const v=publicCeremonyVenues.find(x=>x.canonicalId===id);
      return r.id===id && r.office_id===v?.standesamt_id && v.traulokal_name===r.name;
    })),step);
    console.log("Portal check PASS updated titles and registry office references");
    step = "public offices";
    const offices = new Set((await db.query("SELECT id FROM web_public_offices")).rows.map(x=>x.id));
    requirePass(swissRegistryOffices.every(o=>offices.has(o.canonicalId || o.id)),step);
    step = "vendor listings";
    const vendors = (await db.query("SELECT payload->>'id' AS id FROM web_public_vendors WHERE published IS TRUE")).rows.map(r=>r.id);
    requirePass(vendors.length===17 && new Set(vendors).size===17 && vendors.includes("de5ebaf6-d51f-5464-91ca-c9b45388d4ad"), step);
    console.log("Portal check PASS public offices",swissRegistryOffices.length,"vendors",vendors.length);
  });
  step = "delivery status access";
  const res = await fetch("https://api.resend.com/emails?limit=1", {
    headers:{Authorization:"Bearer "+env.RESEND_API_KEY},signal:AbortSignal.timeout(10000),redirect:"error"
  });
  await res.body?.cancel();
  requirePass(res.ok,"Resend read HTTP "+res.status);
  console.log("Portal check PASS delivery status read permission, no message sent");
} catch (err) {
  const code = /^[A-Z0-9_]{3,25}$/.test(err?.code ?? "") ? err.code : "";
  console.error("Portal check FAIL",step,code);
  process.exitCode = 1;
}
