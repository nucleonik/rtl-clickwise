import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  runDueTrainingReminders,
  runScheduledDripPhishing,
} from "@/lib/automation";

async function authorizeAutomationRequest(request: NextRequest): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  // Fallback: allow authenticated Security Admin to trigger manually from UI
  try {
    await requireAdmin();
    return true;
  } catch {
    return false;
  }
}

async function handleRun(request: NextRequest) {
  const allowed = await authorizeAutomationRequest(request);
  if (!allowed) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const task = request.nextUrl.searchParams.get("task") || "all";

  try {
    const reminders =
      task === "all" || task === "reminders"
        ? await runDueTrainingReminders()
        : null;
    const drip =
      task === "all" || task === "drip"
        ? await runScheduledDripPhishing()
        : null;

    return NextResponse.json({
      ok: true,
      ranAt: new Date().toISOString(),
      reminders,
      drip,
    });
  } catch (err) {
    console.error("Automation runner error:", err);
    return NextResponse.json(
      { error: "Automation run failed." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return handleRun(request);
}

export async function GET(request: NextRequest) {
  return handleRun(request);
}
