import { NextResponse } from "next/server";
import {
  notifyAvailabilityHealth, readAvailabilityHealth, type AvailabilityHealth,
} from "@/lib/availability/monitor";

export const maxDuration = 30;

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET ||
      request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  let health: AvailabilityHealth;
  try {
    health = await readAvailabilityHealth();
  } catch {
    health = {
      checkedAt: new Date().toISOString(), healthy: false,
      issues: [{ code: "monitor_database_unavailable" }],
    };
  }
  const delivery = await notifyAvailabilityHealth(
    health, new URL(request.url).searchParams.get("dryRun") === "1",
  );
  const result = { ...health, delivery };
  if (health.healthy) console.info("availability-monitor", JSON.stringify(result));
  else console.error("availability-monitor", JSON.stringify(result));
  return NextResponse.json(result, {
    status: health.healthy ? 200 : 503,
    headers: { "Cache-Control": "private, no-store" },
  });
}
