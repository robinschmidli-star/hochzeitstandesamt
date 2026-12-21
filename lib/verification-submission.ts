import { knownValue, normalizeInput, placeholderName, sameValue, snapshotIssues } from './verification-input';
import type { VerificationSnapshot } from './verification';
export class VerificationInputError extends Error {
  constructor(public code: string, public field?: string) { super(code); }
}
export type VerificationField = { entityType: string; entityId: string; field: string; oldValue: unknown; value: unknown };
export function prepareSubmission(snapshot: VerificationSnapshot, venueId: string|null, body: unknown) {
  if (snapshotIssues([snapshot.office,...snapshot.venues]).length || snapshot.issues?.length) throw new VerificationInputError('scope_unresolved');
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new VerificationInputError('invalid_input');
  const input = body as { changes?: unknown; confirmAll?: unknown; confirmEntities?: unknown; clearFields?: unknown };
  if (!input.changes || typeof input.changes !== 'object' || Array.isArray(input.changes) || (input.confirmAll !== undefined && typeof input.confirmAll !== 'boolean')) throw new VerificationInputError('invalid_input');
  const changes = input.changes as Record<string, unknown>;
  const selected = input.confirmEntities ?? [], cleared = input.clearFields ?? [];
  if (!Array.isArray(selected) || !selected.every(k => typeof k === 'string') || !Array.isArray(cleared) || !cleared.every(k => typeof k === 'string')) throw new VerificationInputError('invalid_input');
  const entities = (venueId ? snapshot.venues.filter(v => v.id === venueId) : [snapshot.office, ...snapshot.venues]).filter(v => !placeholderName(v.name));
  const allowed = new Map<string, VerificationField>();
  const entityKeys = new Set(entities.map(e => `${e.entityType}:${e.id}`));
  for (const entity of entities) for (const [field, oldValue] of Object.entries(entity.fields)) {
    allowed.set(`${entity.entityType}:${entity.id}:${field}`, { entityType: entity.entityType, entityId: entity.id, field, oldValue, value: oldValue });
  }
  if (selected.some(k => !entityKeys.has(k)) || Object.keys(changes).some(k => !allowed.has(k)) || cleared.some(k => !allowed.has(k))) throw new VerificationInputError('out_of_scope');
  const proposals: VerificationField[] = [], confirmations: VerificationField[] = [];
  for (const [key, meta] of allowed) {
    let value = meta.oldValue;
    if (Object.hasOwn(changes, key) && !sameValue(changes[key], value)) {
      try { value = normalizeInput(meta.field, changes[key]); } catch (e) { throw new VerificationInputError(e instanceof Error ? e.message : 'invalid_input', key); }
    }
    meta.value = value;
    if (!sameValue(value, meta.oldValue)) {
      if (value === null && knownValue(meta.oldValue) && !cleared.includes(key)) throw new VerificationInputError('confirm_clear', key);
      proposals.push(meta);
    } else if ((input.confirmAll || selected.includes(`${meta.entityType}:${meta.entityId}`)) && knownValue(value)) {
      try { normalizeInput(meta.field, value); confirmations.push(meta); } catch { /* malformed legacy values must not become verified */ }
    }
  }
  for (const entity of entities) {
    const prefix = `${entity.entityType}:${entity.id}:`;
    const min = allowed.get(prefix+'capacity_min')?.value, max = allowed.get(prefix+'capacity_max')?.value;
    if (proposals.some(p => p.entityId === entity.id && ['capacity_min','capacity_max'].includes(p.field)) && min != null && max != null && Number(min) > Number(max)) throw new VerificationInputError('capacity_range', prefix+'capacity_min');
  }
  if (input.confirmAll && proposals.length) throw new VerificationInputError('edited_confirmation');
  if (!proposals.length && !confirmations.length) throw new VerificationInputError('nothing_selected');
  return { proposals, confirmations, confirmedAll: input.confirmAll === true };
}
