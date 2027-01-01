import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { deletePolicy, getPolicyById, updatePolicy } from "@/lib/store";
import {
  isHtmlContent,
  sanitizeEmailHtml,
  stripHtmlToPlainText,
} from "@/lib/email-html";

const patchPolicySchema = z.object({
  title: z.string().trim().min(3).max(180).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  version: z.string().trim().min(1).max(20).optional(),
  summary: z.string().trim().min(5).max(400).optional(),
  content: z
    .string()
    .trim()
    .max(500000)
    .refine(
      (val) => stripHtmlToPlainText(val).length >= 20,
      "Policy body must contain at least 20 characters of text."
    )
    .optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  dueDate: z.string().nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const existing = await getPolicyById(id);
    if (!existing) {
      return NextResponse.json({ error: "Policy not found." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = patchPolicySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid policy update." },
        { status: 400 }
      );
    }

    const patch: Record<string, unknown> = { ...parsed.data };
    if (typeof parsed.data.content === "string") {
      patch.content = isHtmlContent(parsed.data.content)
        ? sanitizeEmailHtml(parsed.data.content)
        : parsed.data.content;
    }
    if (parsed.data.dueDate !== undefined) {
      patch.dueDate = parsed.data.dueDate
        ? new Date(parsed.data.dueDate).toISOString()
        : null;
    }
    if (parsed.data.status === "PUBLISHED" && !existing.publishedAt) {
      patch.publishedAt = new Date().toISOString();
    }

    await updatePolicy(id, patch);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("PATCH /api/admin/policies/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update policy." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    await deletePolicy(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("DELETE /api/admin/policies/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete policy." },
      { status: 500 }
    );
  }
}
