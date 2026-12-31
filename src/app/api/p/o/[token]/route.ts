import { NextRequest, NextResponse } from "next/server";
import { getPhishingTargetByToken, updatePhishingTarget } from "@/lib/store";

// 43-byte 1x1 transparent GIF
const TRANSPARENT_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

// Ignore automated image prefetches (e.g., Gmail GoogleImageProxy, security
// gateways) that fire immediately after SMTP delivery before a human can open.
const PREFETCH_GRACE_WINDOW_MS = 15_000;

// Known non-human bots, crawlers, link expanders, and email security scanners.
// Note: GoogleImageProxy is intentionally NOT blocked here because real Gmail
// human opens also arrive via GoogleImageProxy; its immediate delivery prefetch
// is filtered by PREFETCH_GRACE_WINDOW_MS above.
const BOT_OR_SCANNER_UA_PATTERN =
  /\b(bot|crawler|spider|slurp|barracuda|proofpoint|mimecast|symantec|messagelabs|forcepoint|fireeye|ironport|fortimail|sophos|checkpoint|trendmicro|mcafee|zscaler|safelinks|urlscan|virustotal|headlesschrome|phantomjs|playwright|puppeteer|lighthouse|bingpreview|skypeuripreview|facebookexternalhit|whatsapp|curl|wget|python-requests|python-urllib|httpx|axios|node-fetch|go-http-client|apache-httpclient|ms-office)\b|microsoft office protocol discovery|outlook-ios-prefetch/i;

function isPrefetchOrBotRequest(
  request: NextRequest,
  sentAtIso: string | null | undefined,
  nowMs: number
): boolean {
  if (request.method === "HEAD") return true;

  // Explicit browser/client prefetch or link-preview hints
  const purpose = (
    request.headers.get("sec-purpose") ||
    request.headers.get("purpose") ||
    request.headers.get("x-purpose") ||
    request.headers.get("x-moz") ||
    ""
  ).toLowerCase();
  if (purpose.includes("prefetch") || purpose.includes("preview")) {
    return true;
  }

  // Filter automated hits arriving within 15 seconds of email delivery
  if (sentAtIso) {
    const sentMs = Date.parse(sentAtIso);
    if (Number.isFinite(sentMs) && nowMs - sentMs < PREFETCH_GRACE_WINDOW_MS) {
      return true;
    }
  }

  // Filter missing/empty user-agent or known bots & email security scanners
  const ua = (request.headers.get("user-agent") || "").trim();
  if (!ua || BOT_OR_SCANNER_UA_PATTERN.test(ua)) {
    return true;
  }

  return false;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;

  try {
    if (token && /^[a-f0-9]{16,64}$/i.test(token)) {
      const target = await getPhishingTargetByToken(token);
      if (target) {
        const nowMs = Date.now();
        if (!isPrefetchOrBotRequest(request, target.sentAt, nowMs)) {
          const nowIso = new Date(nowMs).toISOString();
          const ua = request.headers.get("user-agent") || null;
          await updatePhishingTarget(token, {
            openedAt: target.openedAt || nowIso,
            openCount: (target.openCount || 0) + 1,
            lastUserAgent: ua || target.lastUserAgent,
          });
        }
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
