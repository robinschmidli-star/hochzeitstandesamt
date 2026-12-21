import { createHash } from "node:crypto";
import { z } from "zod";
import { withLocalePath, type Locale } from "./i18n";
import { planningText } from "./planning-copy";
import { selectionHash, type SelectionItem } from "./selection";
import { selectionSchema } from "./selection-catalog";

export const selectionRequestSchema = selectionSchema.extend({
  requestKey: z.string().uuid(),
  email: z.string().max(254).refine(value => !/[\r\n\0]/.test(value)).pipe(z.string().trim().email()),
  marketingConsent: z.boolean().default(false)
}).strict();

export function selectionFingerprint(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

const site = "https://www.hochzeitstandesamt.ch";
const clean = (value: string) => value.replace(/[\r\n\0]/g, " ").trim();
export function selectionMail(items: SelectionItem[], locale: Locale) {
  const t = (key: Parameters<typeof planningText>[1]) => planningText(locale, key);
  const lines = [t("emailTitle"), ""];
  for (const type of ["venue", "vendor"]) {
    const group = items.filter(item => item.type === type);
    if (!group.length) continue;
    lines.push(t(type === "venue" ? "venues" : "vendors"), "");
    for (const item of group) {
      lines.push([item.name, item.category, item.type === "vendor" && item.place].filter(Boolean).join(" · "), site + item.href);
      for (const fact of item.facts) {
        if (!fact.value) continue;
        lines.push(fact.label + " – " + fact.value);
        if (fact.href) lines.push(fact.href.startsWith("/") ? site + fact.href : fact.href);
      }
      lines.push("");
    }
  }
  lines.push(t("continue"), site + withLocalePath("/merkliste", locale) + selectionHash(items), "", t("note"), t("privacy"));
  return lines.map(clean).join("\n");
}
