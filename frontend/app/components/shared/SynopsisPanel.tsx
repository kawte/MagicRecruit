"use client";
import { ProfileScore, SynopsisTag } from "@/types";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface SynopsisPanelProps {
  score: ProfileScore;
  candidateName: string;
  jobTitle: string;
}

const tagColors: Record<SynopsisTag["type"], string> = {
  strength: "bg-score-high/10 text-score-high",
  concern:  "bg-score-low/10 text-score-low",
  neutral:  "bg-gs-accent/10 text-gs-lavender",
};

export function SynopsisPanel({ score, candidateName, jobTitle }: SynopsisPanelProps) {
  if (!score.synopsis) return null;

  return (
    <div className="relative bg-gs-surface border border-gs-accent/35 rounded-xl2 p-5 overflow-hidden">
      {/* Glow effect */}
      <div className="absolute top-0 right-0 w-32 h-32 pointer-events-none"
        style={{ background: "radial-gradient(circle at top right, rgba(107,91,240,0.12), transparent 70%)" }}
      />

      <div className="flex items-center gap-2.5 mb-3">
        <span className="flex items-center gap-1.5 px-2.5 py-1 bg-gs-accent/20 border border-gs-accent/35 rounded-full text-[10px] text-gs-lavender font-semibold">
          <Sparkles size={10} />
          AI Synopsis
        </span>
        <span className="font-display text-[14px] font-semibold text-gs-text">{candidateName}</span>
        <span className="text-gs-muted text-[12px]">·</span>
        <span className="text-[12px] text-gs-muted">{jobTitle}</span>
        <span className="ml-auto font-display text-[22px] font-bold"
          style={{ color: score.total_score >= 80 ? "#22C55E" : score.total_score >= 60 ? "#F59E0B" : "#EF4444" }}>
          {Math.round(score.total_score)}%
        </span>
      </div>

      <p className="text-[12px] text-gs-muted leading-relaxed mb-3">
        {score.synopsis}
      </p>

      {score.synopsis_tags && score.synopsis_tags.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {score.synopsis_tags.map((tag, i) => (
            <span key={i} className={cn("text-[10px] px-2.5 py-1 rounded-md font-medium", tagColors[tag.type])}>
              {tag.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
