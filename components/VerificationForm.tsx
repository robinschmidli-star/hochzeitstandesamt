"use client";

import { useState } from "react";
import { booleanFields, scheduleFields, displayInput, normalizeInput, sameValue, knownValue, extraVenueFields } from "@/lib/verification-input";
import type { VerificationRequestView } from "@/lib/verification";

export function VerificationForm({ request, labels, token }: { request: VerificationRequestView; labels: Record<string,string>; token: string }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [received, setReceived] = useState(request.status !== "active");
  const [fieldError, setFieldError] = useState("");
  const [delegated, setDelegated] = useState<Record<string,string>>({});
  const sourceEntities = request.venueId ? request.snapshot.venues : [request.snapshot.office, ...request.snapshot.venues];
  const entities = sourceEntities.map(entity => entity.entityType === "wedding_venue" ? { ...entity, fields: { ...Object.fromEntries(extraVenueFields.map(field => [field, null])), ...entity.fields } } : entity);

  async function submit(form: HTMLFormElement, confirmAll = false) {
    setBusy(true); setMessage(""); setFieldError("");
    try {
      const data = new FormData(form);
      const changes: Record<string, unknown> = {};
      const clearFields: string[] = [];
      for (const entity of entities) for (const [field, old] of Object.entries(entity.fields)) {
        const key = `${entity.entityType}:${entity.id}:${field}`;
        const raw = String(data.get(`field:${key}`) ?? "").trim();
        // Preserve untouched legacy structures and malformed legacy values exactly.
        if (raw === displayInput(field, old, labels).trim()) continue;
        let value;
        try { value = normalizeInput(field, raw); }
        catch { setFieldError(key); setMessage(labels["verify.validation"]); return; }
        if (sameValue(value, old)) continue;
        if (value === null && knownValue(old)) clearFields.push(key);
        changes[key] = value;
      }
      if (confirmAll && Object.keys(changes).length) { setMessage(labels["verify.edited_confirmation"]); return; }
      if (clearFields.length && !window.confirm(labels["verify.confirm_clear"])) return;
      const confirmEntities = data.getAll("confirmEntity").map(String);
      let response: Response;
      try { response = await fetch(`/api/verify/${token}/submit`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ changes, confirmAll, confirmEntities, clearFields }) }); }
      catch { setMessage(labels["verify.network_error"]); return; }
      const result = await response.json().catch(() => ({}));
      if (response.ok || result.received) {
        setReceived(true); setMessage(labels["verify.received"]);
      } else {
        setFieldError(result.field ?? "");
        setMessage(labels[`verify.${result.code}`] ?? result.message ?? labels["verify.error"]);
      }
    } catch { setMessage(labels["verify.error"]); }
    finally { setBusy(false); }
  }

  async function delegate(venueId: string) {
    setBusy(true);
    try {
      const response = await fetch(`/api/verify/${token}/delegate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ venueId }) });
      const result = await response.json();
      if (response.ok) setDelegated(current => ({ ...current, [venueId]: result.url }));
      else setMessage(result.message ?? labels["verify.error"]);
    } catch { setMessage(labels["verify.network_error"]); }
    finally { setBusy(false); }
  }

  if (!received && request.snapshot.issues?.length) return <p role="status" className="rounded-xl border border-linen p-6">{labels["verify.scope_unresolved"]}</p>;
  if (received) return <p role="status" className="rounded-xl border border-sage/20 bg-sage/5 p-6">{labels["verify.received"]}</p>;

  return <form onSubmit={(event) => { event.preventDefault(); void submit(event.currentTarget); }} className="grid gap-7">
    {entities.map((entity) => <section key={entity.id} className="rounded-xl border border-linen bg-white p-5 shadow-soft sm:p-7">
      <h2 className="text-2xl font-semibold text-ink">{entity.name}</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {Object.entries(entity.fields).map(([field, value]) => <label key={field} className={scheduleFields.has(field) ? "sm:col-span-2" : ""}>
          <span className="mb-1 block text-sm font-semibold text-ink">{labels[`verify.field.${field}`] ?? field}</span>
          {booleanFields.has(field) ? <select name={`field:${entity.entityType}:${entity.id}:${field}`} defaultValue={value == null ? "" : String(value)} className="focus-ring w-full rounded-lg border border-linen bg-white px-3 py-3">
            <option value="">{labels["verify.missing"]}</option><option value="true">{labels["common.yes"]}</option><option value="false">{labels["common.no"]}</option>
          </select> : <textarea rows={scheduleFields.has(field) || extraVenueFields.includes(field as typeof extraVenueFields[number]) ? 3 : 1} name={`field:${entity.entityType}:${entity.id}:${field}`} defaultValue={displayInput(field, value, labels)} aria-invalid={fieldError === `${entity.entityType}:${entity.id}:${field}`} placeholder={labels["verify.missing"]} className={`focus-ring w-full rounded-lg border px-3 py-3 ${value == null || value === "" ? "border-champagne bg-amber-50/40" : "border-linen bg-white"}`} />}
        </label>)}
      </div>
      <label className="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" name="confirmEntity" value={`${entity.entityType}:${entity.id}`} className="mt-1"/>{labels["verify.confirmEntity"]}</label>
      {!request.venueId && entity.entityType === "wedding_venue" ? <div className="mt-5 border-t border-linen pt-4">
        <button type="button" disabled={busy} onClick={() => void delegate(entity.id)} className="text-sm font-semibold text-sage underline underline-offset-4">{labels["verify.delegate"]}</button>
        {delegated[entity.id] ? <div className="mt-3 flex gap-2"><input readOnly value={delegated[entity.id]} className="min-w-0 flex-1 rounded-lg border border-linen px-3 py-2 text-sm"/><button type="button" onClick={() => void navigator.clipboard.writeText(delegated[entity.id])} className="rounded-lg bg-sage px-3 py-2 text-sm font-semibold text-white">{labels["verify.copy"]}</button></div> : null}
      </div> : null}
    </section>)}
    {message ? <p role="status" className="rounded-lg border border-sage/20 bg-sage/5 p-4 text-ink">{message}</p> : null}
    <div className="flex flex-col gap-3 sm:flex-row">
      <button disabled={busy} className="rounded-lg bg-sage px-6 py-4 font-semibold text-white disabled:opacity-50">{labels["verify.submit"]}</button>
      <button type="button" disabled={busy} onClick={(event) => void submit(event.currentTarget.form!, true)} className="rounded-lg border border-sage px-6 py-4 font-semibold text-sage disabled:opacity-50">{labels["verify.confirmAll"]}</button>
    </div>
  </form>;
}
