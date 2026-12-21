import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/** Editorial approval is not publication. The canonical import/release must
 * apply the proposal before any new value receives a field verification. */
export async function POST(request: Request, { params }: { params: Promise<{ id:string }> }) {
  const { id } = await params;
  const form = await request.formData();
  const decision = String(form.get('decision') ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id) || !['approved','rejected'].includes(decision)) return NextResponse.json({message:'Ungültige Eingabe.'},{status:400});
  const found = await prisma.$transaction(async tx => {
    const rows = await tx.$queryRaw<Array<{id:string}>>(Prisma.sql`SELECT id::text FROM verification_change_proposals WHERE id=${id}::uuid AND status='pending' FOR UPDATE`);
    if (!rows.length) return false;
    await tx.$executeRaw(Prisma.sql`INSERT INTO verification_review_events(id,proposal_id,decision,reviewed_by,created_at) VALUES(gen_random_uuid(),${id}::uuid,${decision},'admin',now())`);
    await tx.$executeRaw(Prisma.sql`UPDATE verification_change_proposals SET status=${decision==='approved'?'approved_pending_publication':'rejected'},reviewed_at=now(),reviewed_by='admin',updated_at=now(),updated_by='verification_admin' WHERE id=${id}::uuid`);
    return true;
  });
  if (!found) return NextResponse.json({message:'Vorschlag wurde bereits bearbeitet oder nicht gefunden.'},{status:409});
  return NextResponse.redirect(new URL('/admin/verifications',request.url),303);
}
