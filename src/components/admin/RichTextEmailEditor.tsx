"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Quote,
  Minus,
  Undo2,
  Redo2,
  RemoveFormatting,
  Eye,
  Pencil,
  Palette,
  ImagePlus,
  Upload,
  Link2,
  X,
} from "lucide-react";
import {
  escapeHtml,
  plainTextToEmailHtml,
  renderSimulatedEmail,
  sanitizeEmailHtml,
} from "@/lib/email-html";

interface RichTextEmailEditorProps {
  value: string;
  onChange: (html: string) => void;
  linkLabel?: string;
  subject?: string;
  variant?: "email" | "document";
  label?: string;
  helperText?: string;
}

const TEXT_COLORS = [
  { label: "Default ink", value: "#111827" },
  { label: "Muted slate", value: "#4b5565" },
  { label: "Cobalt", value: "#0369a1" },
  { label: "Red alert", value: "#b91c1c" },
  { label: "Amber warning", value: "#b45309" },
  { label: "Emerald", value: "#047857" },
];

const IMAGE_WIDTH_OPTIONS = [
  { label: "Signature (140px)", value: "140px" },
  { label: "Logo (220px)", value: "220px" },
  { label: "Medium (380px)", value: "380px" },
  { label: "Full width (100%)", value: "100%" },
];

/**
 * Downscales large uploaded images in the browser so inline email attachments
 * stay crisp yet lightweight (< ~200 KB) for fast SMTP delivery.
 */
async function compressImageFileToDataUrl(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|jpg|gif|webp)$/i.test(file.type)) {
    throw new Error("Please select a PNG, JPG, GIF, or WebP image.");
  }

  // Keep small GIFs intact so animations aren't lost
  if (file.type === "image/gif" && file.size <= 220_000) {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.readAsDataURL(file);
    });
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  // If already small (< 140 KB), preserve original crisp PNG/JPEG directly
  if (rawDataUrl.length <= 190_000) {
    return rawDataUrl;
  }

  // Otherwise scale down onto an offscreen canvas (max 600px wide for email)
  return await new Promise<string>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const maxWidth = 600;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);

      // Preserve transparency for PNG if small enough; fallback to JPEG 0.85
      if (file.type === "image/png") {
        const pngUrl = canvas.toDataURL("image/png");
        if (pngUrl.length <= 280_000) {
          resolve(pngUrl);
          return;
        }
      }
      const jpegUrl = canvas.toDataURL("image/jpeg", 0.85);
      if (jpegUrl.length > 340_000) {
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      } else {
        resolve(jpegUrl);
      }
    };
    img.onerror = () => reject(new Error("Could not process image file."));
    img.src = rawDataUrl;
  });
}

export function RichTextEmailEditor({
  value,
  onChange,
  linkLabel = "",
  subject,
  variant = "email",
  label,
  helperText,
}: RichTextEmailEditorProps) {
  const isDocument = variant === "document";
  const editorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastEmittedRef = useRef<string>("");
  const savedRangeRef = useRef<Range | null>(null);

  const [mode, setMode] = useState<"write" | "preview">("write");
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showImagePanel, setShowImagePanel] = useState(false);
  const [imageTab, setImageTab] = useState<"upload" | "url">("upload");
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [imageAltInput, setImageAltInput] = useState("");
  const [imageWidth, setImageWidth] = useState("140px");
  const [imageError, setImageError] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    unorderedList: false,
    orderedList: false,
    justifyLeft: false,
    justifyCenter: false,
    justifyRight: false,
    block: "p",
  });

  // Sync incoming value (e.g. initial load or clicking a starter template)
  useEffect(() => {
    const el = editorRef.current;
    if (!el || mode !== "write") return;
    const normalized = plainTextToEmailHtml(value);
    if (normalized !== lastEmittedRef.current && el.innerHTML !== normalized) {
      el.innerHTML = normalized;
      lastEmittedRef.current = normalized;
    }
  }, [value, mode]);

  function saveSelection() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editorRef.current?.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }

  function restoreSelection() {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel) return;
    if (
      savedRangeRef.current &&
      el.contains(savedRangeRef.current.commonAncestorContainer)
    ) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  }

  function syncActiveFormats() {
    try {
      const blockRaw = (document.queryCommandValue("formatBlock") || "p")
        .replace(/[<>]/g, "")
        .toLowerCase();
      setActiveFormats({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        underline: document.queryCommandState("underline"),
        strikeThrough: document.queryCommandState("strikeThrough"),
        unorderedList: document.queryCommandState("insertUnorderedList"),
        orderedList: document.queryCommandState("insertOrderedList"),
        justifyLeft: document.queryCommandState("justifyLeft"),
        justifyCenter: document.queryCommandState("justifyCenter"),
        justifyRight: document.queryCommandState("justifyRight"),
        block: ["h1", "h2", "h3", "blockquote"].includes(blockRaw)
          ? blockRaw
          : "p",
      });
    } catch {
      // Ignore browser quirks when selection is outside editable area
    }
  }

  function emitChange() {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    lastEmittedRef.current = html;
    onChange(html);
    syncActiveFormats();
  }

  function execCmd(command: string, commandValue?: string) {
    if (mode !== "write") setMode("write");
    restoreSelection();
    try {
      document.execCommand("styleWithCSS", false, "false");
    } catch {
      // ignore
    }
    document.execCommand(command, false, commandValue);
    saveSelection();
    emitChange();
  }

  function handleBlockChange(blockTag: string) {
    execCmd("formatBlock", `<${blockTag}>`);
  }

  function handleColorSelect(hex: string) {
    setShowColorMenu(false);
    execCmd("foreColor", hex);
  }

  function insertImageHtml(src: string, alt: string, widthVal: string) {
    const safeAlt = escapeHtml(alt.trim() || "Email image");
    const safeSrc = src.replace(/"/g, "&quot;");
    const style =
      widthVal === "100%"
        ? "display:block;width:100%;max-width:100%;height:auto;margin:10px 0;border-radius:4px;"
        : `display:block;width:${widthVal};max-width:100%;height:auto;margin:10px 0;border-radius:4px;`;
    const imgHtml = `<p><img src="${safeSrc}" alt="${safeAlt}" style="${style}"></p>`;

    if (mode !== "write") {
      setMode("write");
      const next = `${plainTextToEmailHtml(value)}${imgHtml}`;
      lastEmittedRef.current = next;
      onChange(next);
      return;
    }

    restoreSelection();
    document.execCommand("insertHTML", false, imgHtml);
    saveSelection();
    emitChange();
  }

  async function handleImageFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError(null);
    setUploadingImage(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      insertImageHtml(
        dataUrl,
        imageAltInput || file.name.replace(/\.[^.]+$/, ""),
        imageWidth
      );
      setShowImagePanel(false);
      setImageAltInput("");
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : "Could not add image."
      );
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleInsertImageUrl() {
    setImageError(null);
    const trimmed = imageUrlInput.trim();
    if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
      setImageError("Enter a valid image URL starting with https:// or http://");
      return;
    }
    insertImageHtml(trimmed, imageAltInput, imageWidth);
    setShowImagePanel(false);
    setImageUrlInput("");
    setImageAltInput("");
  }

  function insertPlaceholder(token: "{{EMPLOYEE_NAME}}" | "{{PHISHING_LINK}}") {
    if (mode !== "write") {
      setMode("write");
      const current = plainTextToEmailHtml(value);
      const next =
        token === "{{PHISHING_LINK}}"
          ? `${current}<p>${token}</p>`
          : `${current} ${token}`;
      lastEmittedRef.current = next;
      onChange(next);
      return;
    }

    const el = editorRef.current;
    if (!el) return;
    restoreSelection();

    if (token === "{{PHISHING_LINK}}") {
      document.execCommand("insertHTML", false, `<p>${token}</p>`);
    } else {
      document.execCommand("insertText", false, token);
    }

    saveSelection();
    emitChange();
  }

  async function handlePaste(e: React.ClipboardEvent<HTMLDivElement>) {
    // Support pasting screenshots / copied images directly into the email body
    const items = Array.from(e.clipboardData.items || []);
    const imageItem = items.find((it) => it.type.startsWith("image/"));
    if (imageItem) {
      const file = imageItem.getAsFile();
      if (file) {
        e.preventDefault();
        try {
          const dataUrl = await compressImageFileToDataUrl(file);
          insertImageHtml(dataUrl, "Pasted image", "220px");
        } catch {
          // Ignore unsupported image format on paste
        }
        return;
      }
    }

    e.preventDefault();
    const htmlData = e.clipboardData.getData("text/html");
    const plainData = e.clipboardData.getData("text/plain");
    if (htmlData) {
      const safe = sanitizeEmailHtml(htmlData);
      document.execCommand("insertHTML", false, safe);
    } else if (plainData) {
      document.execCommand("insertText", false, plainData);
    }
    saveSelection();
    emitChange();
  }

  const previewHtml =
    mode === "preview"
      ? isDocument
        ? sanitizeEmailHtml(plainTextToEmailHtml(value))
        : renderSimulatedEmail({
            bodyText: value,
            employeeName: "Alex Rivera",
            clickUrl: "#preview-link",
            linkLabel: linkLabel || "Verify Account",
            pixelUrl: null,
            convertDataImagesToCid: false,
          }).html
      : "";

  const btnBase =
    "inline-flex h-8 w-8 items-center justify-center rounded-md text-[#4b5565] hover:bg-[#eceff4] hover:text-[#111827] cursor-pointer shrink-0";
  const btnActive = "bg-[#0369a1]/12 text-[#0369a1] hover:bg-[#0369a1]/15";

  return (
    <div className="space-y-1.5">
      {/* Header row: Label + Insert tokens (email only) + Write/Preview toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-medium text-[#111827]">
          {label || (isDocument ? "Full policy text *" : "Simulated email body *")}
        </label>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {!isDocument && (
            <>
              <span className="text-[#6b7487]">Insert:</span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertPlaceholder("{{EMPLOYEE_NAME}}")}
                className="h-7 rounded-md border border-slate-900/10 bg-[#f5f7fa] px-2 font-mono text-[11px] font-medium text-[#111827] hover:bg-[#eceff4] cursor-pointer"
              >
                {"{{EMPLOYEE_NAME}}"}
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertPlaceholder("{{PHISHING_LINK}}")}
                className="h-7 rounded-md border border-[#0369a1]/25 bg-[#0369a1]/[0.06] px-2 font-mono text-[11px] font-medium text-[#0369a1] hover:bg-[#0369a1]/12 cursor-pointer"
              >
                {"{{PHISHING_LINK}}"}
              </button>
            </>
          )}

          <div className="ml-1 inline-flex rounded-lg bg-[#eceff4] p-0.5">
            <button
              type="button"
              onClick={() => setMode("write")}
              className={`inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-medium cursor-pointer ${
                mode === "write"
                  ? "bg-white text-[#111827] shadow-2xs"
                  : "text-[#6b7487] hover:text-[#111827]"
              }`}
            >
              <Pencil className="h-3 w-3" strokeWidth={1.5} />
              <span>Write</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className={`inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-medium cursor-pointer ${
                mode === "preview"
                  ? "bg-white text-[#111827] shadow-2xs"
                  : "text-[#6b7487] hover:text-[#111827]"
              }`}
            >
              <Eye className="h-3 w-3" strokeWidth={1.5} />
              <span>Preview</span>
            </button>
          </div>
        </div>
      </div>

      {/* Editor Shell */}
      <div className="overflow-hidden rounded-xl border border-slate-900/15 bg-white focus-within:border-[#0369a1]">
        {/* Formatting Toolbar */}
        {mode === "write" && (
          <div className="border-b border-slate-900/8 bg-[#f5f7fa]">
            <div className="flex flex-wrap items-center gap-1 px-2.5 py-2">
              {/* Block Style Select */}
              <select
                aria-label="Text style"
                value={activeFormats.block}
                onChange={(e) => handleBlockChange(e.target.value)}
                className="h-8 rounded-md border border-slate-900/10 bg-white px-2 text-xs font-medium text-[#111827] focus:border-[#0369a1] cursor-pointer"
              >
                <option value="p">Paragraph</option>
                <option value="h1">Heading 1</option>
                <option value="h2">Heading 2</option>
                <option value="h3">Heading 3</option>
                <option value="blockquote">Quote</option>
              </select>

              <div className="mx-1 h-5 w-px bg-slate-900/10" />

              {/* Inline styles */}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("bold")}
                className={`${btnBase} ${activeFormats.bold ? btnActive : ""}`}
                title="Bold (Ctrl+B)"
                aria-label="Bold"
              >
                <Bold className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("italic")}
                className={`${btnBase} ${activeFormats.italic ? btnActive : ""}`}
                title="Italic (Ctrl+I)"
                aria-label="Italic"
              >
                <Italic className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("underline")}
                className={`${btnBase} ${
                  activeFormats.underline ? btnActive : ""
                }`}
                title="Underline (Ctrl+U)"
                aria-label="Underline"
              >
                <Underline className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("strikeThrough")}
                className={`${btnBase} ${
                  activeFormats.strikeThrough ? btnActive : ""
                }`}
                title="Strikethrough"
                aria-label="Strikethrough"
              >
                <Strikethrough className="h-4 w-4" strokeWidth={1.75} />
              </button>

              {/* Text Color Popover */}
              <div className="relative">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setShowColorMenu((v) => !v);
                    setShowImagePanel(false);
                  }}
                  className={`${btnBase} ${showColorMenu ? btnActive : ""}`}
                  title="Text color"
                  aria-label="Text color"
                >
                  <Palette className="h-4 w-4" strokeWidth={1.5} />
                </button>
                {showColorMenu && (
                  <div className="absolute left-0 top-9 z-20 flex items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white p-2 shadow-md">
                    {TEXT_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleColorSelect(c.value)}
                        title={c.label}
                        aria-label={c.label}
                        className="h-6 w-6 rounded-md border border-slate-900/15 cursor-pointer"
                        style={{ backgroundColor: c.value }}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="mx-1 h-5 w-px bg-slate-900/10" />

              {/* Lists, quote, divider & image */}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("insertUnorderedList")}
                className={`${btnBase} ${
                  activeFormats.unorderedList ? btnActive : ""
                }`}
                title="Bullet list"
                aria-label="Bullet list"
              >
                <List className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("insertOrderedList")}
                className={`${btnBase} ${
                  activeFormats.orderedList ? btnActive : ""
                }`}
                title="Numbered list"
                aria-label="Numbered list"
              >
                <ListOrdered className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleBlockChange("blockquote")}
                className={`${btnBase} ${
                  activeFormats.block === "blockquote" ? btnActive : ""
                }`}
                title="Quote block"
                aria-label="Quote block"
              >
                <Quote className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("insertHorizontalRule")}
                className={btnBase}
                title="Insert divider line"
                aria-label="Insert divider line"
              >
                <Minus className="h-4 w-4" strokeWidth={1.5} />
              </button>

              {/* Insert Image button */}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  saveSelection();
                  setImageError(null);
                  setShowColorMenu(false);
                  setShowImagePanel((v) => !v);
                }}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium cursor-pointer shrink-0 ${
                  showImagePanel
                    ? btnActive
                    : "text-[#4b5565] hover:bg-[#eceff4] hover:text-[#111827]"
                }`}
                title="Insert image (signature, logo, or banner)"
                aria-label="Insert image"
              >
                <ImagePlus className="h-4 w-4" strokeWidth={1.5} />
                <span className="hidden sm:inline">Image</span>
              </button>

              <div className="mx-1 h-5 w-px bg-slate-900/10" />

              {/* Alignment */}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("justifyLeft")}
                className={`${btnBase} ${
                  activeFormats.justifyLeft ? btnActive : ""
                }`}
                title="Align left"
                aria-label="Align left"
              >
                <AlignLeft className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("justifyCenter")}
                className={`${btnBase} ${
                  activeFormats.justifyCenter ? btnActive : ""
                }`}
                title="Align center"
                aria-label="Align center"
              >
                <AlignCenter className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("justifyRight")}
                className={`${btnBase} ${
                  activeFormats.justifyRight ? btnActive : ""
                }`}
                title="Align right"
                aria-label="Align right"
              >
                <AlignRight className="h-4 w-4" strokeWidth={1.5} />
              </button>

              <div className="mx-1 h-5 w-px bg-slate-900/10" />

              {/* History & Reset */}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("undo")}
                className={btnBase}
                title="Undo"
                aria-label="Undo"
              >
                <Undo2 className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("redo")}
                className={btnBase}
                title="Redo"
                aria-label="Redo"
              >
                <Redo2 className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execCmd("removeFormat")}
                className={btnBase}
                title="Clear formatting"
                aria-label="Clear formatting"
              >
                <RemoveFormatting className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Inline Image Insert Drawer (Upload or URL + Width preset) */}
            {showImagePanel && (
              <div className="border-t border-slate-900/8 bg-white px-3.5 py-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg bg-[#eceff4] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setImageTab("upload");
                        setImageError(null);
                      }}
                      className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 font-medium cursor-pointer ${
                        imageTab === "upload"
                          ? "bg-white text-[#111827] shadow-2xs"
                          : "text-[#6b7487] hover:text-[#111827]"
                      }`}
                    >
                      <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Upload file</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setImageTab("url");
                        setImageError(null);
                      }}
                      className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 font-medium cursor-pointer ${
                        imageTab === "url"
                          ? "bg-white text-[#111827] shadow-2xs"
                          : "text-[#6b7487] hover:text-[#111827]"
                      }`}
                    >
                      <Link2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Image URL</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowImagePanel(false)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6b7487] hover:bg-[#eceff4] hover:text-[#111827] cursor-pointer"
                    aria-label="Close image panel"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>

                {/* Shared Width + Alt controls */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#4b5565] mb-1">
                      Display size
                    </label>
                    <select
                      value={imageWidth}
                      onChange={(e) => setImageWidth(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-900/15 bg-white px-2.5 text-xs text-[#111827] focus:border-[#0369a1]"
                    >
                      {IMAGE_WIDTH_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4b5565] mb-1">
                      Alt text (optional)
                    </label>
                    <input
                      type="text"
                      value={imageAltInput}
                      onChange={(e) => setImageAltInput(e.target.value)}
                      placeholder="e.g., Company signature logo"
                      className="h-9 w-full rounded-lg border border-slate-900/15 bg-white px-2.5 text-xs text-[#111827] focus:border-[#0369a1]"
                    />
                  </div>
                </div>

                {imageTab === "upload" ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-dashed border-slate-900/15 bg-[#f5f7fa] px-3.5 py-2.5">
                    <div className="text-xs text-[#4b5565]">
                      Upload a PNG, JPG, WebP, or GIF (embedded inline via CID so Gmail &amp; Outlook display it cleanly).
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/gif,image/webp"
                      onChange={handleImageFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#0369a1] px-3 text-xs font-medium text-white hover:bg-[#075985] disabled:opacity-60 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{uploadingImage ? "Adding..." : "Choose image"}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      placeholder="https://example.com/signature-logo.png"
                      className="h-9 flex-1 rounded-lg border border-slate-900/15 bg-white px-3 text-xs text-[#111827] focus:border-[#0369a1]"
                    />
                    <button
                      type="button"
                      onClick={handleInsertImageUrl}
                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-[#0369a1] px-4 text-xs font-medium text-white hover:bg-[#075985] cursor-pointer"
                    >
                      Insert image
                    </button>
                  </div>
                )}

                {imageError && (
                  <p className="text-xs text-red-700">{imageError}</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Editable Canvas OR Rendered Preview */}
        {mode === "write" ? (
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label={label || (isDocument ? "Full policy text" : "Simulated email body")}
            onInput={emitChange}
            onBlur={saveSelection}
            onKeyUp={() => {
              saveSelection();
              syncActiveFormats();
            }}
            onMouseUp={() => {
              saveSelection();
              syncActiveFormats();
            }}
            onPaste={handlePaste}
            className={`${
              isDocument ? "min-h-[300px] max-h-[560px]" : "min-h-[220px] max-h-[460px]"
            } overflow-y-auto px-4 py-3.5 text-sm leading-relaxed text-[#111827] focus:outline-none [&_p]:mb-3 [&_p:last-child]:mb-0 [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mb-2.5 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1 [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-300 [&_blockquote]:pl-3 [&_blockquote]:text-[#4b5565] [&_hr]:my-4 [&_hr]:border-slate-200 [&_a]:text-[#0369a1] [&_a]:underline [&_img]:max-w-full [&_img]:h-auto`}
          />
        ) : isDocument ? (
          <div className="bg-[#f5f7fa] p-4 sm:p-6">
            <div
              className="mx-auto max-w-3xl rounded-xl border border-slate-900/10 bg-white p-5 sm:p-7 text-sm leading-relaxed text-[#111827] shadow-2xs [&_p]:mb-3 [&_p:last-child]:mb-0 [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mb-2.5 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1 [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-300 [&_blockquote]:pl-3 [&_blockquote]:text-[#4b5565] [&_hr]:my-4 [&_hr]:border-slate-200 [&_a]:text-[#0369a1] [&_a]:underline [&_img]:max-w-full [&_img]:h-auto"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
          </div>
        ) : (
          <div className="bg-[#f5f7fa] p-4 sm:p-5">
            <div className="mx-auto max-w-[600px] overflow-hidden rounded-xl border border-slate-900/10 bg-white shadow-2xs">
              {subject && (
                <div className="border-b border-slate-900/8 bg-[#f5f7fa]/60 px-4 py-2.5 text-xs text-[#6b7487]">
                  Subject:{" "}
                  <strong className="font-medium text-[#111827]">
                    {subject.replace(/\{\{EMPLOYEE_NAME\}\}/g, "Alex Rivera")}
                  </strong>
                </div>
              )}
              <div
                className="text-sm text-[#111827]"
                onClick={(e) => {
                  const target = e.target as HTMLElement;
                  if (target.closest("a")) e.preventDefault();
                }}
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            </div>
            <p className="mt-2.5 text-center text-xs text-[#6b7487]">
              Preview rendered with sample recipient{" "}
              <span className="font-medium text-[#4b5565]">Alex Rivera</span>
            </p>
          </div>
        )}
      </div>

      {helperText !== undefined ? (
        helperText ? <p className="text-xs text-[#6b7487]">{helperText}</p> : null
      ) : isDocument ? (
        <p className="text-xs text-[#6b7487]">
          Format headings, numbered clauses, callouts, and insert or paste policy diagrams directly.
        </p>
      ) : (
        <p className="text-xs text-[#6b7487]">
          Place{" "}
          <code className="rounded bg-[#eceff4] px-1 py-0.5 font-mono text-[11px] text-[#111827]">
            {"{{PHISHING_LINK}}"}
          </code>{" "}
          on its own line for a button, or inside a sentence for an inline link. You can also upload or paste signature images directly.
        </p>
      )}
    </div>
  );
}
