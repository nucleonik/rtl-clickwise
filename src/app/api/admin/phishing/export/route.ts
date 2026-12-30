import { NextRequest, NextResponse } from "next/server";
import {
  listPhishingCampaigns,
  listPhishingTargets,
  listPhishingTargetsByCampaign,
} from "@/lib/store";
import { requireAdmin } from "@/lib/auth";
import { getTargetScore } from "@/lib/phishing-score";
import { escapeCsvCell } from "@/lib/utils";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const campaignId = searchParams.get("campaignId") || undefined;

    const [campaigns, targets] = await Promise.all([
      listPhishingCampaigns(),
      campaignId
        ? listPhishingTargetsByCampaign(campaignId)
        : listPhishingTargets(),
    ]);

    const campaignMap = new Map(campaigns.map((c) => [c.id, c]));

    const header = [
      "Campaign Name",
      "Sender Email",
      "Employee Name",
      "Employee Email",
      "Department",
      "Employee Score (0-100)",
      "Risk Status",
      "Delivery Status",
      "Sent At",
      "Opened At",
      "Open Count",
      "Clicked At",
      "Click Count",
      "Remedial Training Assigned",
    ];

    const rows = targets.map((t) => {
      const c = campaignMap.get(t.campaignId);
      const score = getTargetScore(t);
      const risk =
        t.deliveryStatus === "FAILED"
          ? "SEND FAILED"
          : t.clickedAt
          ? "HIGH RISK (CLICKED)"
          : t.openedAt
          ? "WARNING (OPENED)"
          : "SAFE (NOT OPENED)";

      return [
        c?.name || t.campaignId,
        c?.senderEmail || "",
        t.employeeName,
        t.employeeEmail,
        t.department,
        score ?? "",
        risk,
        t.deliveryStatus,
        t.sentAt,
        t.openedAt || "",
        t.openCount,
        t.clickedAt || "",
        t.clickCount,
        t.remedialAssignedAt ? c?.remedialTrainingTitle || "Assigned" : "",
      ]
        .map(escapeCsvCell)
        .join(",");
    });

    const csv = [header.map(escapeCsvCell).join(","), ...rows].join("\n");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rtlshield-phishing-report-${new Date()
          .toISOString()
          .slice(0, 10)}.csv"`,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: "Failed to export phishing report." },
      { status: 500 }
    );
  }
}
