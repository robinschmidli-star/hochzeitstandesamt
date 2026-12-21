import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requestByToken, valueHash } from '@/lib/verification';
import { prepareSubmission, VerificationInputError } from '@/lib/verification-submission';
import { rateLimit } from '@/lib/rate-limit';

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const limited = await rateLimit(request, 'verification-submit', 12, 15 * 60_000);
  if (limited) return limited;
  const { token } = await params;
  try {
    const verification = await requestByToken(token, true);
    if (!verification) return NextResponse.json({ code: 'invalid_link' }, { status: 404 });
    if (verification.status !== 'active') return NextResponse.json({ code: 'already_submitted', received: true }, { status: 409 });
    const plan = prepareSubmission(verification.snapshot, verification.venueId, await request.json().catch(() => null));
    const saved = await prisma.$transaction(async tx => {
      const rows = await tx.$queryRaw<Array<{status:string;expires_at:Date;revoked_at:Date|null}>>(Prisma.sql`SELECT status,expires_at,revoked_at FROM verification_requests WHERE id=${verification.id}::uuid FOR UPDATE`);
      const current = rows[0];
      if (!current || current.revoked_at || current.expires_at <= new Date()) throw new VerificationInputError('invalid_link');
      if (current.status !== 'active') return false;
      if (plan.proposals.length) {
        const data = plan.proposals.map(p => ({ entity_type:p.entityType,entity_id:p.entityId,field_name:p.field,old_value:p.oldValue??null,proposed_value:p.value }));
        await tx.$executeRaw(Prisma.sql`INSERT INTO verification_change_proposals (id,verification_request_id,office_id,venue_id,entity_type,entity_id,field_name,old_value,proposed_value,source_type,status,created_at,updated_at,created_by)
          SELECT gen_random_uuid(),${verification.id}::uuid,${verification.snapshot.office.id}::uuid,CASE WHEN p.entity_type='wedding_venue' THEN p.entity_id::uuid ELSE NULL END,p.entity_type,p.entity_id::uuid,p.field_name,p.old_value,p.proposed_value,${verification.sourceType},'pending',now(),now(),'public_verification'
          FROM jsonb_to_recordset(${JSON.stringify(data)}::jsonb) AS p(entity_type text,entity_id text,field_name text,old_value jsonb,proposed_value jsonb)`);
      }
      if (plan.confirmations.length) {
        const data = plan.confirmations.map(p => ({entity_type:p.entityType,entity_id:p.entityId,field_name:p.field,value:p.value,value_hash:valueHash(p.value)}));
        await tx.$executeRaw(Prisma.sql`INSERT INTO field_verifications (id,entity_type,entity_id,field_name,verified_value,value_hash,verified_at,verified_by_type,verified_by_name,verification_request_id,status,created_at,updated_at,created_by)
          SELECT gen_random_uuid(),p.entity_type,p.entity_id::uuid,p.field_name,p.value,p.value_hash,now(),${verification.sourceType},${verification.sourceName},${verification.id}::uuid,'active',now(),now(),'public_verification'
          FROM jsonb_to_recordset(${JSON.stringify(data)}::jsonb) AS p(entity_type text,entity_id text,field_name text,value jsonb,value_hash text)
          ON CONFLICT (entity_type,entity_id,field_name,verified_by_type) DO UPDATE SET verified_value=EXCLUDED.verified_value,value_hash=EXCLUDED.value_hash,verified_at=now(),verified_by_name=EXCLUDED.verified_by_name,verification_request_id=EXCLUDED.verification_request_id,status='active',invalidated_at=NULL,updated_at=now()`);
      }
      const complete = plan.proposals.length === 0;
      await tx.$executeRaw(Prisma.sql`UPDATE verification_requests SET status=${complete?'completed':'submitted'},submitted_at=now(),completed_at=${complete?new Date():null},updated_at=now() WHERE id=${verification.id}::uuid`);
      return true;
    }, { maxWait: 5000, timeout: 20000 });
    return NextResponse.json({ ok:true, received:true, repeated:!saved });
  } catch (error) {
    if (error instanceof VerificationInputError) return NextResponse.json({code:error.code,field:error.field},{status:error.code==='invalid_link'?404:error.code==='out_of_scope'?403:400});
    // Never log payloads, tokens, connection strings or database exception details.
    console.error('verification_submission_failed', {type:error instanceof Error?error.name:'unknown'});
    return NextResponse.json({code:'server_error'},{status:500});
  }
}
