"use client";

import { useEffect, useRef } from "react";
import twoStepAnimation from "@/assets/two-step-check.json";

const RAW_ORG = process.env.NEXT_PUBLIC_ORG_NAME || "RTL Shield";
const ORG_NAME = RAW_ORG.replace(/RTL\s*ClickWise/gi, "RTL Shield");

interface SecurityLoadingOverlayProps {
  title: string;
  subtitle: string;
}

export function SecurityLoadingOverlay({
  title,
  subtitle,
}: SecurityLoadingOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let destroyed = false;
    let instance: { destroy: () => void } | null = null;

    import("lottie-web/build/player/lottie_light").then((mod) => {
      if (destroyed || !containerRef.current) return;
      const lottie = mod.default || mod;
      instance = lottie.loadAnimation({
        container: containerRef.current,
        renderer: "svg",
        loop: true,
        autoplay: true,
        animationData: twoStepAnimation,
      });
    });

    return () => {
      destroyed = true;
      try {
        instance?.destroy();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 px-4 backdrop-blur-sm animate-skeleton-fade"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-2xl">
        <div className="flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="ReliSource"
            className="h-7 w-auto object-contain"
          />
        </div>

        {/* Two Step Check Lottie Animation */}
        <div
          ref={containerRef}
          className="mx-auto my-3 h-44 w-44"
          aria-hidden="true"
        />

        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <p className="mt-1 text-xs text-slate-500">{subtitle}</p>

        {/* Smooth indeterminate bar */}
        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-blue-100">
          <div className="h-full w-1/2 rounded-full bg-blue-600 animate-nav-progress" />
        </div>

        <p className="mt-3 text-[11px] font-medium text-slate-400">
          {ORG_NAME} · Secure Session
        </p>
      </div>
    </div>
  );
}
