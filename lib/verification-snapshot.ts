import publicationLocks from './publication-locks.json';
import { canonicalVenueId } from './venue-aliases';
import { booleanFields, numberFields, extraVenueFields, normalizeInput, placeholderName, snapshotIssues } from './verification-input';
import type { VerificationEntity, VerificationSnapshot } from './verification';

/** View projection of a historical request: only already approved identity
 * aliases are collapsed. The original snapshot remains separately auditable. */
export function normalizeVerificationSnapshot(snapshot:VerificationSnapshot):VerificationSnapshot {
  function clean(entity:VerificationEntity):VerificationEntity {
    const fields:Record<string,unknown>={...(entity.entityType==='wedding_venue'?Object.fromEntries(extraVenueFields.map(f=>[f,null])):{}),...entity.fields};
    const notes:string[]=[];
    for(const field of ['website','booking_url','information_url']){
      const value=fields[field]; if(value==null||value==='')continue;
      try {normalizeInput(field,value);} catch {notes.push(`${field}: ${String(value)}`);fields[field]=null;}
    }
    for(const field of [...booleanFields,...numberFields]){
      const value=fields[field];if(value==null||value==='')continue;
      if(booleanFields.has(field)&&typeof value==='string'){
        if(/^(true|yes|ja|oui|si|sì|1)$/i.test(value.trim())){fields[field]=true;continue;}
        if(/^(false|no|nein|non|0)$/i.test(value.trim())){fields[field]=false;continue;}
      }
      try{fields[field]=normalizeInput(field,value);}catch{notes.push(`${field}: ${String(value)}`);fields[field]=null;}
    }
    if(notes.length)fields.notes=[fields.notes,...notes].filter(Boolean).join('\n');
    return {...entity,fields};
  }
  const office=clean(snapshot.office);
  const ids=new Set(snapshot.venues.map(v=>v.id));
  const hidden=new Set(publicationLocks.venue_ids);
  const venues=snapshot.venues.filter(v=>!hidden.has(v.id)&&!placeholderName(v.name)).filter(v=>canonicalVenueId(v.id)===v.id||!ids.has(canonicalVenueId(v.id))).map(clean);
  return {office,venues,issues:snapshotIssues([office,...venues])};
}
