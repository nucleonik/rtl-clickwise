"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

/**
 * Provides instant (0ms) visual feedback whenever the user clicks any internal
 * navigation link or button:
 *  1. Animated top progress bar
 *  2. Full-page skeleton loader overlay below the navbar until the target route renders
 */
export function NavigationFeedback() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const routeKey = `${pathname}?${searchParams?.toString() || ""}`;

  // Clear loader as soon as Next.js finishes committing the new route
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
      if (rawHref.startsWith("/api/")) return; // e.g., CSV export download

      try {
        const dest = new URL(anchor.href, window.location.origin);
        if (dest.origin !== window.location.origin) return;

        const currentFull = `${window.location.pathname}${window.location.search}`;
        const destFull = `${dest.pathname}${dest.search}`;
        if (destFull === currentFull) return;

        setNavigating(true);

        // Safety fallback so overlay can never get stuck if navigation is cancelled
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
      {/* Sleek animated top progress bar */}
      <div className="fixed top-0 left-0 right-0 z-[60] h-1 overflow-hidden bg-blue-100 no-print">
        <div className="h-full w-1/2 rounded-full bg-blue-600 animate-nav-progress" />
      </div>

      {/* Instant skeleton loader overlay (keeps sidebar & top bar visible on desktop) */}
      <div
        className={`fixed right-0 bottom-0 z-40 bg-slate-50/95 backdrop-blur-[2px] animate-skeleton-fade overflow-hidden no-print ${
          isAuthPage
            ? "top-0 left-0 flex items-center justify-center"
            : "top-16 left-0 lg:left-64"
        }`}
        aria-busy="true"
        aria-live="polite"
      >
        {isAuthPage ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-8 py-6 shadow-lg">
            <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
            <span className="text-sm font-semibold text-slate-700">
              Loading page...
            </span>
          </div>
        ) : (
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-2.5 animate-pulse">
                <div className="h-7 w-60 rounded-lg bg-slate-200" />
                <div className="h-4 w-80 max-w-full rounded bg-slate-200/80" />
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-xs">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading...
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 animate-pulse">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-28 rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="h-3 w-24 rounded bg-slate-200" />
                  <div className="mt-4 h-8 w-16 rounded bg-slate-200" />
                  <div className="mt-3 h-3 w-28 rounded bg-slate-100" />
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 animate-pulse">
              <div className="h-5 w-48 rounded bg-slate-200" />
              <div className="h-14 w-full rounded-xl bg-slate-100" />
              <div className="h-14 w-full rounded-xl bg-slate-100" />
              <div className="h-14 w-full rounded-xl bg-slate-100" />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
