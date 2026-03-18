"use client";
import { Profile, ProfileScore, Job } from "@/types";
import { ScoreRing, ScoreBar } from "@/app/components/ui/ScoreRing";
import { HealthBars } from "@/app/components/ui/HealthBars";
import { cn } from "@/lib/utils";

const AVATAR_COLORS = [
  { bg: "bg-gs-accent/25", text: "text-gs-lavender" },
  { bg: "bg-score-high/20", text: "text-score-high" },
  { bg: "bg-score-mid/20", text: "text-score-mid" },
  { bg: "bg-score-low/15", text: "text-score-low" },
  { bg: "bg-cyan-500/20", text: "text-cyan-400" },
  { bg: "bg-violet-500/20", text: "text-violet-400" },
];

function initials(name: string) {
  return name.split(" ").slice(0, 2).map((n) => n[0]?.toUpperCase() ?? "").join("");
}

interface ProfileCardProps {
  profile: Profile;
  score?: ProfileScore;
  jobs?: Job[];
  onClick?: () => void;
}

export function ProfileCard({ profile, score, jobs, onClick }: ProfileCardProps) {
  const colorIdx = profile.full_name.charCodeAt(0) % AVATAR_COLORS.length;
  const av = AVATAR_COLORS[colorIdx];
  const expYears = Math.round((profile.total_experience_months || 0) / 12);

  return (
    <div
      className="card hover:border-gs-accent/50 transition-colors cursor-pointer animate-fade-in"
      onClick={onClick}
    >
      {/* Header */}
      <div className="flex items-start gap-3 mb-3">
        <div className={cn("w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-[13px] shrink-0", av.bg, av.text)}>
          {initials(profile.full_name)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-medium text-gs-text truncate">{profile.full_name}</p>
          <p className="text-[11px] text-gs-muted truncate">
            {expYears}y · {[profile.current_company].filter(Boolean).join(", ") || "—"}
          </p>
        </div>
        {profile.parse_status !== "done" && (
          <ParseStatusBadge status={profile.parse_status} />
        )}
      </div>

      {/* Score */}
      {score ? (
        <>
          <div className="flex items-center gap-3 mb-2.5">
            <ScoreRing score={score.total_score} size={50} />
            <div className="flex-1">
              <ScoreBar label="Skills" value={score.skills_score} />
              <ScoreBar label="Experience" value={score.experience_score} />
              <ScoreBar label="Health" value={score.health_score} />
            </div>
          </div>

          {/* JD match chips */}
          {jobs && score && (
            <div className="flex gap-1.5 flex-wrap mb-2.5">
              {score.matched_skills.slice(0, 3).map((s) => (
                <span key={s} className="text-[9px] px-2 py-0.5 rounded bg-score-high/6 border border-score-high/30 text-score-high">
                  {s} ✓
                </span>
              ))}
              {score.partial_skills.slice(0, 2).map((s) => (
                <span key={s} className="text-[9px] px-2 py-0.5 rounded bg-score-mid/6 border border-score-mid/30 text-score-mid">
                  {s} ~
                </span>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="mb-2.5">
          {/* skills preview when no score */}
          <div className="flex flex-wrap gap-1 mb-2.5">
            {profile.skills.slice(0, 4).map((s) => (
              <span key={s} className="skill-chip">{s}</span>
            ))}
            {profile.skills.length > 4 && (
              <span className="skill-chip">+{profile.skills.length - 4}</span>
            )}
          </div>
        </div>
      )}

      {/* Health */}
      {profile.health_score != null && (
        <div className="pt-2.5 border-t border-gs-border">
          <HealthBars score={profile.health_score} />
        </div>
      )}
    </div>
  );
}

function ParseStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    pending:    { label: "Queued",     cls: "bg-gs-muted/10 text-gs-muted" },
    processing: { label: "Parsing…",  cls: "bg-gs-accent/15 text-gs-lavender animate-pulse" },
    failed:     { label: "Failed",    cls: "bg-score-low/15 text-score-low" },
  };
  const s = map[status] ?? map.pending;
  return (
    <span className={cn("text-[9px] px-2 py-0.5 rounded-full font-medium", s.cls)}>
      {s.label}
    </span>
  );
}
