import { NextRequest, NextResponse } from "next/server";
import { getPhishingTargetByToken, updatePhishingTarget } from "@/lib/store";

// 43-byte 1x1 transparent GIF
const TRANSPARENT_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;

  try {
    if (token && /^[a-f0-9]{16,64}$/i.test(token)) {
      const target = await getPhishingTargetByToken(token);
      if (target) {
        const nowIso = new Date().toISOString();
        const ua = request.headers.get("user-agent") || null;
        await updatePhishingTarget(token, {
          openedAt: target.openedAt || nowIso,
          openCount: (target.openCount || 0) + 1,
          lastUserAgent: ua || target.lastUserAgent,
        });
      }
    }
  } catch (err) {
    console.error("Phishing open-pixel error:", err);
  }

  return new NextResponse(TRANSPARENT_GIF, {
    status: 200,
    headers: {
      "Content-Type": "image/gif",
      "Content-Length": String(TRANSPARENT_GIF.length),
      "Cache-Control":
        "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
      Pragma: "no-cache",
      Expires: "0",
    },
  });
}
