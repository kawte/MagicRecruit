"use client";
import { cn } from "@/lib/utils";
import type { HealthBreakdown } from "@/types";

interface HealthBarsProps {
  score: number;
  breakdown?: HealthBreakdown;
  showLabel?: boolean;
}

export function HealthBars({ score, breakdown, showLabel = true }: HealthBarsProps) {
  const bars = 5;
  const filled = Math.round((score / 100) * bars);
  const label = score >= 80 ? "Excellent" : score >= 60 ? "Good" : "Fair";
  const labelColor = score >= 80 ? "text-score-high" : score >= 60 ? "text-score-mid" : "text-score-low";
  const barColor = score >= 80 ? "bg-score-high" : score >= 60 ? "bg-score-mid" : "bg-score-low";

  return (
    <div className="flex items-center justify-between">
      {showLabel && <span className="text-[10px] text-gs-muted">Employment Health</span>}
      <div className="flex gap-1">
        {Array.from({ length: bars }).map((_, i) => (
          <div
            key={i}
            className={cn("w-4 h-[4px] rounded-full",
              i < filled ? barColor : "bg-gs-muted/15")}
          />
        ))}
      </div>
      {showLabel && <span className={cn("text-[10px] font-semibold", labelColor)}>{label}</span>}
    </div>
  );
}

interface HealthDetailProps {
  breakdown: HealthBreakdown;
  overallScore: number;
}

export function HealthDetail({ breakdown, overallScore }: HealthDetailProps) {
  const rows = [
    { key: "stability",    label: "Stability",         weight: "35%", desc: "Average tenure, penalises short hops" },
    { key: "company_tier", label: "Company Tier",       weight: "25%", desc: "FAANG → unicorn → startup → services" },
    { key: "project_depth",label: "Project Depth",      weight: "25%", desc: "Scale indicators, ownership language" },
    { key: "trajectory",   label: "Career Trajectory",  weight: "15%", desc: "Title progression over time" },
  ] as const;

  return (
    <div className="space-y-3">
      {rows.map(({ key, label, weight, desc }) => {
        const val = breakdown[key];
        const color = val >= 80 ? "#22C55E" : val >= 60 ? "#F59E0B" : "#EF4444";
        return (
          <div key={key}>
            <div className="flex items-center justify-between mb-1">
              <div>
                <span className="text-[12px] font-medium text-gs-text">{label}</span>
                <span className="ml-2 text-[10px] text-gs-muted">({weight})</span>
              </div>
              <span className="text-[12px] font-semibold" style={{ color }}>{val}</span>
            </div>
            <div className="h-1.5 bg-gs-muted/15 rounded-full overflow-hidden mb-1">
              <div className="h-full rounded-full transition-all" style={{ width: `${val}%`, background: color }} />
            </div>
            <p className="text-[10px] text-gs-muted">{desc}</p>
          </div>
        );
      })}
    </div>
  );
}
