"use client";
import { Profile, ProfileScore } from "@/types";
import { cn } from "@/lib/utils";
import { RefreshCw } from "lucide-react";

const AVATAR_COLORS = [
  { bg: "bg-gs-accent/25", text: "text-gs-lavender" },
  { bg: "bg-score-high/20", text: "text-score-high" },
  { bg: "bg-score-mid/20", text: "text-score-mid" },
  { bg: "bg-score-low/15", text: "text-score-low" },
  { bg: "bg-cyan-500/20", text: "text-cyan-400" },
  { bg: "bg-violet-500/20", text: "text-violet-400" },
];

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? "")
    .join("");
}

interface ProfileListItemProps {
  profile: Profile;
  score?: ProfileScore;
  onClick?: () => void;
  onRescan?: () => void;
}

export function ProfileListItem({
  profile,
  score,
  onClick,
  onRescan,
}: ProfileListItemProps) {
  const colorIdx = profile.full_name.charCodeAt(0) % AVATAR_COLORS.length;
  const av = AVATAR_COLORS[colorIdx];
  const expYears = Math.round((profile.total_experience_months || 0) / 12);

  const scoreColor =
    score && score.total_score >= 80
      ? "text-score-high"
      : score && score.total_score >= 60
        ? "text-score-mid"
        : "text-score-low";

  return (
    <div
      className="flex items-center gap-4 bg-gs-surface border border-gs-border rounded-xl px-5 py-3 hover:border-gs-accent/40 transition-colors cursor-pointer group"
      onClick={onClick}
    >
      {/* Avatar */}
      <div
        className={cn(
          "w-9 h-9 rounded-full flex items-center justify-center font-display font-bold text-[12px] shrink-0",
          av.bg,
          av.text
        )}
      >
        {initials(profile.full_name)}
      </div>

      {/* Name + title */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-[13px] font-medium text-gs-text truncate">
            {profile.full_name}
          </p>
          {profile.parse_status !== "done" && (
            <span
              className={cn(
                "text-[9px] px-2 py-0.5 rounded-full font-medium",
                profile.parse_status === "failed"
                  ? "bg-score-low/15 text-score-low"
                  : profile.parse_status === "processing"
                    ? "bg-gs-accent/15 text-gs-lavender animate-pulse"
                    : "bg-gs-muted/10 text-gs-muted"
              )}
            >
              {profile.parse_status === "failed"
                ? "Failed"
                : profile.parse_status === "processing"
                  ? "Parsing..."
                  : "Queued"}
            </span>
          )}
        </div>
        <p className="text-[11px] text-gs-muted truncate">
          {profile.current_title || "—"}{" "}
          {profile.current_company ? `@ ${profile.current_company}` : ""}
        </p>
      </div>

      {/* Experience */}
      <div className="hidden md:block text-center min-w-[50px]">
        <p className="text-[13px] font-medium text-gs-text">{expYears}y</p>
        <p className="text-[9px] text-gs-muted">exp</p>
      </div>

      {/* Skills */}
      <div className="hidden lg:flex flex-wrap gap-1 max-w-[180px]">
        {profile.skills.slice(0, 3).map((s) => (
          <span key={s} className="skill-chip">
            {s}
          </span>
        ))}
        {profile.skills.length > 3 && (
          <span className="skill-chip">+{profile.skills.length - 3}</span>
        )}
      </div>

      {/* Health */}
      {profile.health_score != null && (
        <div className="text-center min-w-[45px]">
          <p
            className={cn(
              "text-[13px] font-bold",
              profile.health_score >= 80
                ? "text-score-high"
                : profile.health_score >= 60
                  ? "text-score-mid"
                  : "text-score-low"
            )}
          >
            {Math.round(profile.health_score)}
          </p>
          <p className="text-[9px] text-gs-muted">health</p>
        </div>
      )}

      {/* Score */}
      {score && (
        <div className="text-center min-w-[45px]">
          <p className={cn("font-display text-[16px] font-bold", scoreColor)}>
            {Math.round(score.total_score)}
          </p>
          <p className="text-[9px] text-gs-muted">score</p>
        </div>
      )}

      {/* Rescan */}
      {onRescan && (
        <button
          className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg bg-gs-card border border-gs-border text-gs-muted hover:text-gs-text shrink-0"
          title="Re-scan against all JDs"
          onClick={(e) => {
            e.stopPropagation();
            onRescan();
          }}
        >
          <RefreshCw size={12} />
        </button>
      )}
    </div>
  );
}
