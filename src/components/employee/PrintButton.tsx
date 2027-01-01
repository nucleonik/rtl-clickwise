"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0369a1] px-4 text-xs font-medium text-white hover:bg-[#075985] cursor-pointer"
    >
      <Printer className="h-3.5 w-3.5" strokeWidth={1.5} />
      <span>Print or save PDF</span>
    </button>
  );
}
