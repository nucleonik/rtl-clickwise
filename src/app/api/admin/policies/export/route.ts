import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listPolicyAcks } from "@/lib/store";

function csvCell(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? "" : String(val);
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const policyId = request.nextUrl.searchParams.get("policyId");
    const acks = await listPolicyAcks();
    const filtered = policyId
      ? acks.filter((a) => a.policyId === policyId)
      : acks;

    const header = [
      "Policy Title",
      "Version",
      "Employee Name",
      "Employee Email",
      "Department",
      "Digital Signature",
      "Signed At (ISO UTC)",
      "IP Address",
      "User Agent",
    ];

    const lines = [
      header.map(csvCell).join(","),
      ...filtered.map((a) =>
        [
          a.policyTitle,
          a.policyVersion,
          a.employeeName,
          a.employeeEmail,
          a.department,
          a.signatureName,
          a.acknowledgedAt,
          a.ipAddress || "",
          a.userAgent || "",
        ]
          .map(csvCell)
          .join(",")
      ),
    ];

    return new NextResponse(lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rtlshield-policy-audit.csv"`,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: "Failed to export policy audit CSV." },
      { status: 500 }
    );
  }
}
