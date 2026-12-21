import { NextResponse } from "next/server";
import { createVerificationRequest } from "@/lib/verification";

export async function POST(request: Request) {
  const form = await request.formData();
  const officeId = String(form.get("officeId") ?? "");
  const language = String(form.get("language") ?? "de");
  if (!/^[0-9a-f-]{36}$/i.test(officeId) || !["de", "fr", "it"].includes(language)) return NextResponse.json({ message: "Ungültige Eingabe." }, { status: 400 });
  const result = await createVerificationRequest({ officeId, languageCode: language as "de"|"fr"|"it", sourceType: "civil_registry_office", days: 15, replaceExisting: true });
  return NextResponse.json({ url: `${new URL(request.url).origin}/verify/${result.token}`, expiresAt: result.expiresAt, id: result.id });
}
