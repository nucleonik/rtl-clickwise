import { NextRequest, NextResponse } from "next/server";
import { deletePhishingCampaignCascade } from "@/lib/store";
import { requireAdmin } from "@/lib/auth";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    await deletePhishingCampaignCascade(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: "Failed to delete phishing campaign." },
      { status: 500 }
    );
  }
}
