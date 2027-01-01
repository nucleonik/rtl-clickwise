/**
 * Safe rich-text HTML utilities for simulated phishing emails.
 * Supports rich HTML (including inline images via URL or uploaded CID attachments)
 * and legacy plain-text campaigns.
 */

export interface EmailInlineAttachment {
  filename: string;
  content: Buffer;
  cid: string;
  contentType: string;
  contentDisposition: "inline";
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function isHtmlContent(content: string): boolean {
  return /<\s*(p|div|br|strong|b|em|i|u|s|strike|h[1-3]|ul|ol|li|blockquote|hr|span|a|font|img)\b[^>]*>/i.test(
    content
  );
}

/**
 * Converts plain-text template copy (separated by blank lines) into clean
 * paragraph HTML suitable for editing in the WYSIWYG rich-text editor.
 */
export function plainTextToEmailHtml(text: string): string {
  if (!text) return "";
  if (isHtmlContent(text)) return sanitizeEmailHtml(text);

  return text
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const escaped = escapeHtml(block.trim()).replace(/\n/g, "<br>");
      return `<p>${escaped}</p>`;
    })
    .join("");
}

const ALLOWED_TAGS = new Set([
  "p",
  "div",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "h1",
  "h2",
  "h3",
  "ul",
  "ol",
  "li",
  "blockquote",
  "hr",
  "span",
  "a",
  "font",
  "img",
]);

const ALLOWED_STYLE_PROPS = new Set([
  "color",
  "background-color",
  "text-align",
  "font-size",
  "font-weight",
  "font-style",
  "text-decoration",
  "margin",
  "margin-top",
  "margin-bottom",
  "padding",
  "padding-left",
  "border-left",
  "width",
  "max-width",
  "height",
  "display",
  "border-radius",
  "vertical-align",
]);

function sanitizeStyleAttribute(rawStyle: string): string {
  const safeDecls: string[] = [];
  for (const part of rawStyle.split(";")) {
    const colonIdx = part.indexOf(":");
    if (colonIdx === -1) continue;
    const prop = part.slice(0, colonIdx).trim().toLowerCase();
    const val = part.slice(colonIdx + 1).trim();
    if (!ALLOWED_STYLE_PROPS.has(prop)) continue;
    if (/url\s*\(|expression\s*\(|javascript:|vbscript:|behavior:/i.test(val)) {
      continue;
    }
    if (val.length > 80) continue;
    safeDecls.push(`${prop}:${val}`);
  }
  return safeDecls.join(";");
}

function sanitizeHref(rawHref: string): string | null {
  const trimmed = rawHref.trim();
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("mailto:") ||
    trimmed === "{{PHISHING_LINK}}"
  ) {
    return trimmed;
  }
  return null;
}

const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i;

function sanitizeImageSrc(rawSrc: string): string | null {
  const trimmed = rawSrc.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  // Allow safe raster data URIs (never SVG) up to ~350KB base64
  if (trimmed.length <= 360_000 && SAFE_DATA_IMAGE_REGEX.test(trimmed)) {
    return trimmed.replace(/\s+/g, "");
  }
  return null;
}

/**
 * Allowlist HTML sanitizer for email bodies.
 * Strips dangerous elements, scripts, event handlers, and unsafe URLs while
 * preserving clean rich-text email formatting and safe images.
 */
export function sanitizeEmailHtml(rawHtml: string): string {
  if (!rawHtml) return "";

  let cleaned = rawHtml
    .replace(
      /<\s*(script|style|iframe|object|embed|svg|math|form|textarea|select|option|button|head|meta|link)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
      ""
    )
    .replace(
      /<\s*(script|style|iframe|object|embed|input|meta|link|base)\b[^>]*\/?>/gi,
      ""
    )
    .replace(/<!--[\s\S]*?-->/g, "");

  cleaned = cleaned.replace(
    /<\s*(\/?)\s*([a-zA-Z0-9]+)([^>]*)>/g,
    (_match, slash: string, rawTag: string, rawAttrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return "";
      if (slash === "/") {
        if (tag === "br" || tag === "hr" || tag === "img") return "";
        return `</${tag}>`;
      }
      if (tag === "br") return "<br>";
      if (tag === "hr")
        return '<hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;">';

      const keptAttrs: string[] = [];
      let hasSafeImgSrc = false;

      const attrRegex =
        /([a-zA-Z0-9-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
      let attrMatch: RegExpExecArray | null;
      while ((attrMatch = attrRegex.exec(rawAttrs)) !== null) {
        const attrName = attrMatch[1].toLowerCase();
        const attrVal = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? "";
        if (attrName.startsWith("on")) continue;

        if (attrName === "style") {
          const safeStyle = sanitizeStyleAttribute(attrVal);
          if (safeStyle) {
            keptAttrs.push(`style="${safeStyle.replace(/"/g, "&quot;")}"`);
          }
        } else if (attrName === "href" && tag === "a") {
          const safeHref = sanitizeHref(attrVal);
          if (safeHref) {
            keptAttrs.push(`href="${safeHref.replace(/"/g, "&quot;")}"`);
            keptAttrs.push('target="_blank" rel="noopener noreferrer"');
          }
        } else if (attrName === "src" && tag === "img") {
          const safeSrc = sanitizeImageSrc(attrVal);
          if (safeSrc) {
            hasSafeImgSrc = true;
            keptAttrs.push(`src="${safeSrc.replace(/"/g, "&quot;")}"`);
          }
        } else if (attrName === "alt" && tag === "img") {
          keptAttrs.push(`alt="${escapeHtml(attrVal.slice(0, 200))}"`);
        } else if (
          (attrName === "width" || attrName === "height") &&
          tag === "img"
        ) {
          if (/^\d{1,4}(px|%)?$/i.test(attrVal.trim())) {
            keptAttrs.push(`${attrName}="${attrVal.trim()}"`);
          }
        } else if (attrName === "color" && tag === "font") {
          if (/^#[0-9a-f]{3,6}$|^[a-z]{3,20}$/i.test(attrVal.trim())) {
            keptAttrs.push(`color="${attrVal.trim()}"`);
          }
        } else if (attrName === "align") {
          if (/^(left|center|right|justify)$/i.test(attrVal.trim())) {
            keptAttrs.push(`align="${attrVal.trim().toLowerCase()}"`);
          }
        }
      }

      if (tag === "img") {
        if (!hasSafeImgSrc) return "";
        return `<img ${keptAttrs.join(" ")}>`;
      }

      return keptAttrs.length > 0
        ? `<${tag} ${keptAttrs.join(" ")}>`
        : `<${tag}>`;
    }
  );

  return cleaned.trim();
}

/**
 * Strips HTML tags into readable plain text for multipart email fallback and
 * non-empty validation.
 */
export function stripHtmlToPlainText(input: string): string {
  if (!input) return "";
  if (!isHtmlContent(input)) return input.trim();

  return input
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*\/\s*(p|div|h[1-3]|li|blockquote)\s*>/gi, "\n\n")
    .replace(/<\s*li\b[^>]*>/gi, "• ")
    .replace(/<\s*hr\b[^>]*>/gi, "\n---\n")
    .replace(/<\s*img\b[^>]*alt="([^"]*)"[^>]*>/gi, (_m, alt: string) =>
      alt ? `[Image: ${alt}]` : ""
    )
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Renders the final simulated phishing email (HTML, plain-text, and optional
 * inline CID image attachments for Gmail/Outlook compatibility).
 * Pass `pixelUrl: null` and `convertDataImagesToCid: false` for in-app previews.
 */
export function renderSimulatedEmail(params: {
  bodyText: string;
  employeeName: string;
  clickUrl: string;
  linkLabel: string;
  pixelUrl?: string | null;
  convertDataImagesToCid?: boolean;
}): { html: string; text: string; attachments: EmailInlineAttachment[] } {
  const safeName = escapeHtml(params.employeeName);
  const safeLabel = escapeHtml(params.linkLabel);
  const safeClickUrl = params.clickUrl.replace(/"/g, "&quot;");

  const buttonHtml = `<div style="margin:20px 0;"><a href="${safeClickUrl}" style="display:inline-block;background:#0369a1;color:#ffffff;text-decoration:none;padding:11px 22px;border-radius:6px;font-weight:600;font-size:14px;">${safeLabel}</a></div>`;
  const inlineLinkHtml = `<a href="${safeClickUrl}" style="color:#0369a1;text-decoration:underline;font-weight:600;">${safeLabel}</a>`;

  let bodyHtml = isHtmlContent(params.bodyText)
    ? sanitizeEmailHtml(params.bodyText)
    : plainTextToEmailHtml(params.bodyText);

  const hasPlaceholder = bodyHtml.includes("{{PHISHING_LINK}}");
  if (!hasPlaceholder) {
    bodyHtml = `${bodyHtml}${buttonHtml}`;
  }

  bodyHtml = bodyHtml.replace(/\{\{EMPLOYEE_NAME\}\}/g, safeName);

  // If {{PHISHING_LINK}} sits on its own paragraph/div line, render as CTA button
  bodyHtml = bodyHtml.replace(
    /<(p|div)([^>]*)>\s*(?:<(?:strong|b|span|em|u)[^>]*>\s*)*\{\{PHISHING_LINK\}\}(?:\s*<\/(?:strong|b|span|em|u)>)*\s*(?:<br\s*\/?>\s*)*<\/\1>/gi,
    buttonHtml
  );

  // Replace any remaining inline {{PHISHING_LINK}}
  bodyHtml = bodyHtml
    .replace(/href="\{\{PHISHING_LINK\}\}"/gi, `href="${safeClickUrl}"`)
    .replace(/\{\{PHISHING_LINK\}\}/g, inlineLinkHtml);

  // Convert uploaded base64 data-URI images into CID inline attachments when
  // sending over SMTP so Gmail, Outlook, and Apple Mail display them reliably.
  const attachments: EmailInlineAttachment[] = [];
  if (params.convertDataImagesToCid && typeof Buffer !== "undefined") {
    let imgIndex = 0;
    bodyHtml = bodyHtml.replace(
      /src="data:image\/(png|jpeg|jpg|gif|webp);base64,([A-Za-z0-9+/=]+)"/gi,
      (_match, rawExt: string, b64: string) => {
        imgIndex += 1;
        const ext = rawExt.toLowerCase() === "jpeg" ? "jpg" : rawExt.toLowerCase();
        const mime =
          ext === "jpg" ? "image/jpeg" : `image/${ext}`;
        const cid = `inline-img-${imgIndex}@rtlshield`;
        attachments.push({
          filename: `image-${imgIndex}.${ext}`,
          content: Buffer.from(b64, "base64"),
          cid,
          contentType: mime,
          contentDisposition: "inline",
        });
        return `src="cid:${cid}"`;
      }
    );
  }

  // Add subtle email-safe default typography spacing on block tags without inline styles
  bodyHtml = bodyHtml
    .replace(/<p>/gi, '<p style="margin:0 0 12px;line-height:1.6;">')
    .replace(
      /<h1>/gi,
      '<h1 style="margin:0 0 14px;font-size:20px;font-weight:600;line-height:1.3;color:#111827;">'
    )
    .replace(
      /<h2>/gi,
      '<h2 style="margin:0 0 12px;font-size:17px;font-weight:600;line-height:1.35;color:#111827;">'
    )
    .replace(
      /<h3>/gi,
      '<h3 style="margin:0 0 10px;font-size:15px;font-weight:600;line-height:1.4;color:#111827;">'
    )
    .replace(/<ul>/gi, '<ul style="margin:0 0 14px;padding-left:20px;line-height:1.6;">')
    .replace(/<ol>/gi, '<ol style="margin:0 0 14px;padding-left:20px;line-height:1.6;">')
    .replace(/<li>/gi, '<li style="margin:0 0 6px;">')
    .replace(
      /<blockquote>/gi,
      '<blockquote style="margin:12px 0;padding:8px 14px;border-left:3px solid #cbd5e1;color:#475569;">'
    );

  const pixelHtml = params.pixelUrl
    ? `<img src="${params.pixelUrl}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;opacity:0;" />`
    : "";

  const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;color:#1e293b;max-width:600px;padding:16px;">${bodyHtml}${pixelHtml}</div>`;

  const rawPlain = stripHtmlToPlainText(params.bodyText);
  const plainWithLink = rawPlain.includes("{{PHISHING_LINK}}")
    ? rawPlain
    : `${rawPlain}\n\n{{PHISHING_LINK}}`;

  const text = plainWithLink
    .replace(/\{\{EMPLOYEE_NAME\}\}/g, params.employeeName)
    .replace(
      /\{\{PHISHING_LINK\}\}/g,
      `${params.linkLabel}: ${params.clickUrl}`
    );

  return { html, text, attachments };
}
