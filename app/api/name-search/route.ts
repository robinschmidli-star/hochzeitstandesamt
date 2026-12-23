import { NextResponse } from "next/server";
import { buildNameSearchSuggestions } from "@/lib/name-search";

const suggestions = buildNameSearchSuggestions();

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim().slice(0, 120) ?? "";
  const officeOnly = params.get("mode") === "office";
  if (query.length < 2) return NextResponse.json({ suggestions: [] });

  const matches = suggestions
    .filter(item => !officeOnly || item.type === "office")
    .flatMap(({ rank, ...suggestion }) => {
      const score = rank(query);
      if (score === null) return [];
      return [{ suggestion, rank: score === 0 && suggestion.type === "office" ? 1 : score }];
    })
    .sort((left, right) =>
      left.rank - right.rank ||
      Number(left.suggestion.type === "venue") - Number(right.suggestion.type === "venue") ||
      left.suggestion.name.localeCompare(right.suggestion.name, "de-CH")
    )
    .slice(0, 8)
    .map(({ suggestion }) => suggestion);

  return NextResponse.json(
    { suggestions: matches },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } }
  );
}
