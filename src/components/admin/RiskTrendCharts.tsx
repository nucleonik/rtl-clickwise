"use client";

import { useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import type { MonthlyTrendPoint } from "@/lib/analytics";

interface RiskTrendChartsProps {
  points: MonthlyTrendPoint[];
  compact?: boolean;
}

export function RiskTrendCharts({
  points,
  compact = false,
}: RiskTrendChartsProps) {
  const [visible, setVisible] = useState({
    risk: true,
    clickRate: true,
    completion: true,
  });

  if (points.length === 0) return null;

  const width = 680;
  const height = 220;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const xFor = (i: number) =>
    points.length === 1
      ? padLeft + innerW / 2
      : padLeft + (i / (points.length - 1)) * innerW;

  const yFor = (val: number) =>
    padTop + innerH - (Math.max(0, Math.min(100, val)) / 100) * innerH;

  function buildPath(getter: (p: MonthlyTrendPoint) => number): string {
    return points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(getter(p)).toFixed(1)}`)
      .join(" ");
  }

  const latest = points[points.length - 1];
  const prev = points.length >= 2 ? points[points.length - 2] : latest;

  const riskDelta = latest.orgRiskScore - prev.orgRiskScore;
  const clickDelta = latest.phishClickRate - prev.phishClickRate;
  const completionDelta =
    latest.trainingCompletionRate - prev.trainingCompletionRate;

  return (
    <section className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-medium text-[#111827]">
            6-month security progress
          </h2>
          <p className="mt-0.5 text-xs text-[#6b7487]">
            Month-over-month risk score, phishing click rate, and training completion ({points[0]?.quarter} – {latest.quarter})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVisible((v) => ({ ...v, completion: !v.completion }))}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium cursor-pointer ${
              visible.completion
                ? "border-[#0369a1]/30 bg-[#0369a1]/[0.06] text-[#0369a1]"
                : "border-slate-900/10 bg-white text-[#6b7487]"
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-[#0369a1]" />
            <span>Completion</span>
          </button>
          <button
            type="button"
            onClick={() => setVisible((v) => ({ ...v, risk: !v.risk }))}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium cursor-pointer ${
              visible.risk
                ? "border-amber-300 bg-amber-50 text-amber-800"
                : "border-slate-900/10 bg-white text-[#6b7487]"
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-amber-600" />
            <span>Risk score</span>
          </button>
          <button
            type="button"
            onClick={() => setVisible((v) => ({ ...v, clickRate: !v.clickRate }))}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium cursor-pointer ${
              visible.clickRate
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-slate-900/10 bg-white text-[#6b7487]"
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-red-600" />
            <span>Phish clicks</span>
          </button>

          {!compact && (
            <Link
              href="/admin/reports/executive"
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-900/12 bg-white px-2.5 text-xs font-medium text-[#111827] hover:bg-[#eceff4] no-print"
            >
              <FileText className="h-3.5 w-3.5 text-[#0369a1]" strokeWidth={1.5} />
              <span>Executive PDF</span>
            </Link>
          )}
        </div>
      </div>

      {/* SVG Line Chart */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[460px] h-auto"
          role="img"
          aria-label="6-month security progress chart"
        >
          {/* Horizontal grid lines */}
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgba(17,24,39,0.08)"
                  strokeDasharray={tick === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#6b7487] font-mono text-[10px]"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* X-axis labels */}
          {points.map((p, i) => (
            <text
              key={p.monthKey}
              x={xFor(i)}
              y={height - 10}
              textAnchor="middle"
              className="fill-[#6b7487] font-mono text-[10px]"
            >
              {p.label}
            </text>
          ))}

          {/* Training Completion series (Lead cobalt accent) */}
          {visible.completion && (
            <g>
              <path
                d={buildPath((p) => p.trainingCompletionRate)}
                fill="none"
                stroke="#0369a1"
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {points.map((p, i) => (
                <circle
                  key={`c-${p.monthKey}`}
                  cx={xFor(i)}
                  cy={yFor(p.trainingCompletionRate)}
                  r={3.5}
                  fill="#ffffff"
                  stroke="#0369a1"
                  strokeWidth={2}
                >
                  <title>{`${p.label} · Completion: ${p.trainingCompletionRate}%`}</title>
                </circle>
              ))}
            </g>
          )}

          {/* Org Risk Score series (Amber) */}
          {visible.risk && (
            <g>
              <path
                d={buildPath((p) => p.orgRiskScore)}
                fill="none"
                stroke="#d97706"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {points.map((p, i) => (
                <circle
                  key={`r-${p.monthKey}`}
                  cx={xFor(i)}
                  cy={yFor(p.orgRiskScore)}
                  r={3.25}
                  fill="#ffffff"
                  stroke="#d97706"
                  strokeWidth={2}
                >
                  <title>{`${p.label} · Org Risk Score: ${p.orgRiskScore}/100`}</title>
                </circle>
              ))}
            </g>
          )}

          {/* Phishing Click Rate series (Red) */}
          {visible.clickRate && (
            <g>
              <path
                d={buildPath((p) => p.phishClickRate)}
                fill="none"
                stroke="#dc2626"
                strokeWidth={2}
                strokeDasharray="5 3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {points.map((p, i) => (
                <circle
                  key={`p-${p.monthKey}`}
                  cx={xFor(i)}
                  cy={yFor(p.phishClickRate)}
                  r={3.25}
                  fill="#ffffff"
                  stroke="#dc2626"
                  strokeWidth={2}
                >
                  <title>{`${p.label} · Phish Click Rate: ${p.phishClickRate}%`}</title>
                </circle>
              ))}
            </g>
          )}
        </svg>
      </div>

      {/* Month-over-Month Delta Strip */}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3 border-t border-slate-900/8 pt-4 text-xs">
        <div className="flex items-center justify-between rounded-lg bg-[#f5f7fa] px-3 py-2">
          <span className="text-[#6b7487]">Completion ({latest.label})</span>
          <span className="font-mono font-medium tabular-nums text-[#111827]">
            {latest.trainingCompletionRate}%{" "}
            <span
              className={
                completionDelta >= 0 ? "text-emerald-700" : "text-red-700"
              }
            >
              ({completionDelta >= 0 ? "+" : ""}
              {completionDelta}% vs prev)
            </span>
          </span>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-[#f5f7fa] px-3 py-2">
          <span className="text-[#6b7487]">Risk score ({latest.label})</span>
          <span className="font-mono font-medium tabular-nums text-[#111827]">
            {latest.orgRiskScore}/100{" "}
            <span
              className={riskDelta <= 0 ? "text-emerald-700" : "text-red-700"}
            >
              ({riskDelta > 0 ? "+" : ""}
              {riskDelta} vs prev)
            </span>
          </span>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-[#f5f7fa] px-3 py-2">
          <span className="text-[#6b7487]">Phish clicks ({latest.label})</span>
          <span className="font-mono font-medium tabular-nums text-[#111827]">
            {latest.phishClickRate}%{" "}
            <span
              className={clickDelta <= 0 ? "text-emerald-700" : "text-red-700"}
            >
              ({clickDelta > 0 ? "+" : ""}
              {clickDelta}% vs prev)
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}
