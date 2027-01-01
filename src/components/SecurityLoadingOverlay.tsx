"use client";

import { useEffect, useRef } from "react";
import twoStepAnimation from "@/assets/two-step-check.json";

const RAW_ORG = process.env.NEXT_PUBLIC_ORG_NAME || "RTL Shield";
const ORG_NAME = RAW_ORG.replace(/RTL\s*(ClickWise|Shield)/gi, "RTL Shield");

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/50 px-4 backdrop-blur-xs animate-skeleton-fade"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-900/10 bg-white p-6 sm:p-8 text-center shadow-lg">
        <div className="flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="ReliSource"
            className="h-6 w-auto object-contain"
          />
        </div>

        <div
          ref={containerRef}
          className="mx-auto my-2 h-40 w-40"
          aria-hidden="true"
        />

        <h2 className="text-base font-medium text-[#111827]">{title}</h2>
        <p className="mt-1 text-xs text-[#6b7487]">{subtitle}</p>

        <div className="mt-5 h-1 w-full overflow-hidden rounded-full bg-[#eceff4]">
          <div className="h-full w-1/2 rounded-full bg-[#0369a1] animate-nav-progress" />
        </div>

        <p className="mt-3 text-xs text-[#6b7487]">
          {ORG_NAME} · Secure session
        </p>
      </div>
    </div>
  );
}
