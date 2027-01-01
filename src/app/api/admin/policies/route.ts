import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import {
  createPolicy,
  listPolicies,
  listPolicyAcks,
  listUsers,
} from "@/lib/store";
import {
  isHtmlContent,
  sanitizeEmailHtml,
  stripHtmlToPlainText,
} from "@/lib/email-html";

const createPolicySchema = z.object({
  title: z.string().trim().min(3, "Policy title is required.").max(180),
  category: z.string().trim().min(2).max(80).default("Governance & AI"),
  version: z.string().trim().min(1).max(20).default("1.0"),
  summary: z.string().trim().min(5, "Short summary is required.").max(400),
  content: z
    .string()
    .trim()
    .max(500000, "Policy content (including images) is too large.")
    .refine(
      (val) => stripHtmlToPlainText(val).length >= 20,
      "Policy body must contain at least 20 characters of text."
    ),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("PUBLISHED"),
  dueDate: z.string().optional().nullable(),
});

export async function GET() {
  try {
    await requireAdmin();
    const [policies, acks, users] = await Promise.all([
      listPolicies(),
      listPolicyAcks(),
      listUsers(),
    ]);

    const activeEmployeeCount = users.filter(
      (u) => u.role === "EMPLOYEE" && u.isActive
    ).length;

    const formatted = policies.map((p) => {
      const currentAcks = acks.filter(
        (a) => a.policyId === p.id && a.policyVersion === p.version
      );
      const rate =
        activeEmployeeCount > 0
          ? Math.min(
              100,
              Math.round((currentAcks.length / activeEmployeeCount) * 100)
            )
          : 0;
      return {
        ...p,
        signedCount: currentAcks.length,
        totalEmployees: activeEmployeeCount,
        complianceRate: rate,
        acknowledgments: currentAcks,
      };
    });

    return NextResponse.json({ policies: formatted });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("GET /api/admin/policies error:", err);
    return NextResponse.json(
      { error: "Failed to load policies." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = createPolicySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid policy details." },
        { status: 400 }
      );
    }

    const sanitizedContent = isHtmlContent(parsed.data.content)
      ? sanitizeEmailHtml(parsed.data.content)
      : parsed.data.content;

    const nowIso = new Date().toISOString();
    const policy = await createPolicy({
      title: parsed.data.title,
      category: parsed.data.category,
      version: parsed.data.version,
      summary: parsed.data.summary,
      content: sanitizedContent,
      status: parsed.data.status,
      dueDate: parsed.data.dueDate
        ? new Date(parsed.data.dueDate).toISOString()
        : null,
      createdById: admin.id,
      publishedAt: parsed.data.status === "PUBLISHED" ? nowIso : null,
    });

    return NextResponse.json({ ok: true, policy }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("POST /api/admin/policies error:", err);
    return NextResponse.json(
      { error: "Failed to create policy." },
      { status: 500 }
    );
  }
}
