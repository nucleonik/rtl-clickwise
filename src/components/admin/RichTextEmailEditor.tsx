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
} from "lucide-react";
import {
  plainTextToEmailHtml,
  renderSimulatedEmail,
  sanitizeEmailHtml,
} from "@/lib/email-html";

interface RichTextEmailEditorProps {
  value: string;
  onChange: (html: string) => void;
  linkLabel: string;
  subject?: string;
}

const TEXT_COLORS = [
  { label: "Default ink", value: "#111827" },
  { label: "Muted slate", value: "#4b5565" },
  { label: "Cobalt", value: "#0369a1" },
  { label: "Red alert", value: "#b91c1c" },
  { label: "Amber warning", value: "#b45309" },
  { label: "Emerald", value: "#047857" },
];

export function RichTextEmailEditor({
  value,
  onChange,
  linkLabel,
  subject,
}: RichTextEmailEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedRef = useRef<string>("");
  const savedRangeRef = useRef<Range | null>(null);

  const [mode, setMode] = useState<"write" | "preview">("write");
  const [showColorMenu, setShowColorMenu] = useState(false);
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

  function handlePaste(e: React.ClipboardEvent<HTMLDivElement>) {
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
      ? renderSimulatedEmail({
          bodyText: value,
          employeeName: "Alex Rivera",
          clickUrl: "#preview-link",
          linkLabel: linkLabel || "Verify Account",
          pixelUrl: null,
        }).html
      : "";

  const btnBase =
    "inline-flex h-8 w-8 items-center justify-center rounded-md text-[#4b5565] hover:bg-[#eceff4] hover:text-[#111827] cursor-pointer shrink-0";
  const btnActive = "bg-[#0369a1]/12 text-[#0369a1] hover:bg-[#0369a1]/15";

  return (
    <div className="space-y-1.5">
      {/* Header row: Label + Insert tokens + Write/Preview toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-medium text-[#111827]">
          Simulated email body *
        </label>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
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
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-900/8 bg-[#f5f7fa] px-2.5 py-2">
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
                onClick={() => setShowColorMenu((v) => !v)}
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

            {/* Lists & quote/divider */}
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
        )}

        {/* Editable Canvas OR Rendered Inbox Preview */}
        {mode === "write" ? (
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label="Simulated email body"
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
            className="min-h-[220px] max-h-[420px] overflow-y-auto px-4 py-3.5 text-sm leading-relaxed text-[#111827] focus:outline-none [&_p]:mb-3 [&_p:last-child]:mb-0 [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mb-2.5 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1 [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-300 [&_blockquote]:pl-3 [&_blockquote]:text-[#4b5565] [&_hr]:my-4 [&_hr]:border-slate-200 [&_a]:text-[#0369a1] [&_a]:underline"
          />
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

      <p className="text-xs text-[#6b7487]">
        Place{" "}
        <code className="rounded bg-[#eceff4] px-1 py-0.5 font-mono text-[11px] text-[#111827]">
          {"{{PHISHING_LINK}}"}
        </code>{" "}
        on its own line for a button, or inside a sentence for an inline link.
      </p>
    </div>
  );
}
