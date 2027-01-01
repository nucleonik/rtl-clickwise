import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getAutomationSettings, saveAutomationSettings } from "@/lib/store";

const automationSchema = z.object({
  autoRemindersEnabled: z.boolean(),
  reminderDays: z
    .array(z.number().int().min(1).max(90))
    .min(1, "Select at least one reminder milestone.")
    .max(8),
});

export async function GET() {
  try {
    await requireAdmin();
    const settings = await getAutomationSettings();
    return NextResponse.json({ settings });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: "Failed to load automation settings." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = automationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid automation settings.",
        },
        { status: 400 }
      );
    }

    const uniqueDays = Array.from(new Set(parsed.data.reminderDays)).sort(
      (a, b) => b - a
    );
    const settings = await saveAutomationSettings({
      autoRemindersEnabled: parsed.data.autoRemindersEnabled,
      reminderDays: uniqueDays,
    });

    return NextResponse.json({ ok: true, settings });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: "Failed to save automation settings." },
      { status: 500 }
    );
  }
}
