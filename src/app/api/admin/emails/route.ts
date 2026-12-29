import { NextResponse } from "next/server";
import { listEmailLogs } from "@/lib/store";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  try {
    await requireAdmin();
    const logs = await listEmailLogs(100);
    return NextResponse.json({
      provider: process.env.EMAIL_PROVIDER || "console",
      logs,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: "Failed to load email logs." },
      { status: 500 }
    );
  }
}
