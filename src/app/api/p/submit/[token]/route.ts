import { NextRequest, NextResponse } from "next/server";
import { getPhishingTargetByToken, updatePhishingTarget } from "@/lib/store";

/**
 * Records that an employee submitted the simulated credential-awareness prompt.
 * SECURITY: Intentionally ignores request body — ZERO passwords, usernames,
 * or form values are ever read, logged, or stored.
 */
export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || !/^[a-f0-9]{16,64}$/i.test(token)) {
    return NextResponse.json({ error: "Invalid token" }, { status: 400 });
  }

  try {
    const target = await getPhishingTargetByToken(token);
    if (!target) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (!target.submittedAt) {
      await updatePhishingTarget(token, {
        submittedAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/p/submit/[token] error:", err);
    return NextResponse.json(
      { error: "Failed to record simulation event" },
      { status: 500 }
    );
  }
}
