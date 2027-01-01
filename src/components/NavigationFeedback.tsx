"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

/**
 * Provides immediate navigation feedback when switching routes:
 *  1. Slim top progress bar
 *  2. Shimmer skeleton overlay below the top bar while the target route renders
 */
export function NavigationFeedback() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const routeKey = `${pathname}?${searchParams?.toString() || ""}`;

  useEffect(() => {
    setNavigating(false);
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, [routeKey]);

  useEffect(() => {
    function handleDocumentClick(e: MouseEvent) {
      if (e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#")) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      if (rawHref.startsWith("/api/")) return;

      try {
        const dest = new URL(anchor.href, window.location.origin);
        if (dest.origin !== window.location.origin) return;

        const currentFull = `${window.location.pathname}${window.location.search}`;
        const destFull = `${dest.pathname}${dest.search}`;
        if (destFull === currentFull) return;

        setNavigating(true);

        if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = setTimeout(() => {
          setNavigating(false);
        }, 12000);
      } catch {
        // Ignore malformed URLs
      }
    }

    document.addEventListener("click", handleDocumentClick, true);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
    };
  }, []);

  if (!navigating) return null;

  const isAuthPage =
    pathname === "/login" ||
    pathname.startsWith("/invite/") ||
    pathname.startsWith("/reset-password/") ||
    pathname.startsWith("/p/");

  return (
    <>
      <div className="fixed top-0 left-0 right-0 z-[60] h-0.5 overflow-hidden bg-[#0369a1]/15 no-print">
        <div className="h-full w-1/2 bg-[#0369a1] animate-nav-progress" />
      </div>

      <div
        className={`fixed right-0 bottom-0 z-40 bg-[#f5f7fa]/95 backdrop-blur-[2px] animate-skeleton-fade overflow-hidden no-print ${
          isAuthPage
            ? "top-0 left-0 flex items-center justify-center"
            : "top-14 lg:top-16 left-0 lg:left-64 pb-16 lg:pb-0"
        }`}
        aria-busy="true"
        aria-live="polite"
      >
        {isAuthPage ? (
          <div className="flex items-center gap-3 rounded-xl border border-slate-900/10 bg-white px-6 py-4 shadow-xs">
            <Loader2
              className="h-4 w-4 animate-spin text-[#0369a1]"
              strokeWidth={1.5}
            />
            <span className="text-sm font-medium text-[#111827]">Loading</span>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 pt-6 lg:py-8 space-y-6">
            {/* Header shimmer */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2.5">
                <div className="h-7 w-56 sm:w-72 rounded-lg skeleton-shimmer" />
                <div className="h-4 w-72 sm:w-96 max-w-[85vw] rounded-md skeleton-shimmer" />
              </div>
              <div className="hidden sm:flex items-center gap-2">
                <div className="h-10 w-28 rounded-lg skeleton-shimmer" />
                <div className="h-10 w-32 rounded-lg skeleton-shimmer" />
              </div>
            </div>

            {/* KPI cards shimmer */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 space-y-3"
                >
                  <div className="h-3 w-24 rounded skeleton-shimmer" />
                  <div className="h-8 w-20 rounded-md skeleton-shimmer" />
                  <div className="h-3 w-32 max-w-full rounded skeleton-shimmer" />
                </div>
              ))}
            </div>

            {/* Main list/table panel shimmer */}
            <div className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="h-5 w-44 rounded-md skeleton-shimmer" />
                <div className="h-4 w-20 rounded skeleton-shimmer" />
              </div>
              <div className="space-y-3 pt-1">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-4 rounded-lg border border-slate-900/6 bg-[#f5f7fa]/60 p-3.5"
                  >
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="h-4 w-48 max-w-[70%] rounded skeleton-shimmer" />
                      <div className="h-3 w-64 max-w-[90%] rounded skeleton-shimmer" />
                    </div>
                    <div className="h-7 w-20 shrink-0 rounded-md skeleton-shimmer" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
