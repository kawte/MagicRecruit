"use client";
import { cn } from "@/lib/utils";

interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function ScoreRing({ score, size = 52, strokeWidth = 5, className }: ScoreRingProps) {
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const filled = (score / 100) * circumference;

  const color =
    score >= 80 ? "#22C55E" :
    score >= 60 ? "#F59E0B" :
    "#EF4444";

  return (
    <div className={cn("relative", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none"
          stroke="var(--gs-border)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${filled} ${circumference}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-display text-[11px] font-bold" style={{ color }}>
          {Math.round(score)}
        </span>
      </div>
    </div>
  );
}

interface ScoreBarProps {
  label: string;
  value: number;
  max?: number;
}

export function ScoreBar({ label, value, max = 100 }: ScoreBarProps) {
  const pct = (value / max) * 100;
  const color = value >= 80 ? "#22C55E" : value >= 60 ? "#F59E0B" : "#EF4444";
  return (
    <div className="flex items-center gap-2 mb-1.5">
      <span className="text-[9px] text-gs-muted w-14 shrink-0">{label}</span>
      <div className="flex-1 h-[3px] bg-gs-muted/15 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="text-[9px] text-gs-muted w-5 text-right">{Math.round(value)}</span>
    </div>
  );
}
