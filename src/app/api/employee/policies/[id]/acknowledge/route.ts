import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getPolicyById, upsertPolicyAck } from "@/lib/store";

const ackSchema = z.object({
  signatureName: z
    .string()
    .trim()
    .min(2, "Type your full name to digitally sign this policy.")
    .max(120),
  confirmed: z.literal(true, {
    errorMap: () => ({
      message: "Confirm that you have read and agree to this policy.",
    }),
  }),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const policy = await getPolicyById(id);

    if (!policy || policy.status !== "PUBLISHED") {
      return NextResponse.json(
        { error: "Policy is not available for sign-off." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const parsed = ackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid acknowledgment." },
        { status: 400 }
      );
    }

    const forwardedFor = request.headers.get("x-forwarded-for");
    const ipAddress = forwardedFor
      ? forwardedFor.split(",")[0].trim()
      : request.headers.get("x-real-ip") || null;
    const userAgent = request.headers.get("user-agent") || null;

    const ack = await upsertPolicyAck({
      policyId: policy.id,
      policyTitle: policy.title,
      policyVersion: policy.version,
      userId: user.id,
      employeeName: user.name,
      employeeEmail: user.email,
      department: user.department || "Unassigned",
      signatureName: parsed.data.signatureName,
      acknowledgedAt: new Date().toISOString(),
      userAgent,
      ipAddress,
    });

    return NextResponse.json({ ok: true, acknowledgment: ack }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    console.error("POST /api/employee/policies/[id]/acknowledge error:", err);
    return NextResponse.json(
      { error: "Failed to record policy acknowledgment." },
      { status: 500 }
    );
  }
}
