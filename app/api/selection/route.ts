import { resolveSelection, selectionSchema } from "@/lib/selection-catalog";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const limited = await rateLimit(request, "selection-read", 90, 60_000, false);
  if (limited) return limited;
  if (Number(request.headers.get("content-length")) > 12000) return new Response(null, { status: 413 });
  const data = selectionSchema.safeParse(await request.json().catch(() => null));
  if (!data.success) return new Response(null, { status: 400 });
  const result = await resolveSelection(data.data.items, data.data.locale);
  return Response.json(result, { status: result.available ? 200 : 503, headers: { "Cache-Control": "private, no-store" } });
}
