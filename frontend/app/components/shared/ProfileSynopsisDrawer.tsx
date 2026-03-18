"use client";
import { useQuery } from "@tanstack/react-query";
import { scoresApi, jobsApi } from "@/lib/api";
import { ScoreRing, ScoreBar } from "@/app/components/ui/ScoreRing";
import { HealthBars } from "@/app/components/ui/HealthBars";
import {
  X, Sparkles, Briefcase, GraduationCap, MapPin, Clock,
  ExternalLink, ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatExp, scoreColor } from "@/lib/utils";
import Link from "next/link";
import type { Profile, ProfileScore, SynopsisTag } from "@/types";

interface ProfileSynopsisDrawerProps {
  profile: Profile;
  /** Pre-loaded score for the currently selected job (optional) */
  currentJobScore?: ProfileScore;
  onClose: () => void;
}

const tagColors: Record<SynopsisTag["type"], string> = {
  strength: "bg-score-high/10 text-score-high border-score-high/20",
  concern: "bg-score-low/10 text-score-low border-score-low/20",
  neutral: "bg-gs-accent/10 text-gs-lavender border-gs-accent/20",
};

export function ProfileSynopsisDrawer({
  profile,
  currentJobScore,
  onClose,
}: ProfileSynopsisDrawerProps) {
  const { data: allScores } = useQuery<ProfileScore[]>({
    queryKey: ["scores", "profile", profile.id],
    queryFn: () => scoresApi.forProfile(profile.id).then((r) => r.data),
  });

  const { data: jobs } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => jobsApi.list().then((r) => r.data),
  });

  const expYears = Math.floor((profile.total_experience_months || 0) / 12);
  const expMonths = (profile.total_experience_months || 0) % 12;

  // Best score for synopsis display
  const bestScore =
    currentJobScore ??
    allScores?.sort((a, b) => b.total_score - a.total_score)[0];
  const bestJob = bestScore
    ? jobs?.find((j: any) => j.id === bestScore.job_id)
    : null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 z-40 animate-fade-in"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="fixed top-0 right-0 h-full w-[520px] max-w-[90vw] bg-gs-bg border-l border-gs-border z-50 overflow-y-auto animate-slide-left">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-gs-bg/95 backdrop-blur border-b border-gs-border px-6 py-4 flex items-center gap-3">
          <div
            className={cn(
              "w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-[13px] shrink-0",
              "bg-gs-accent/25 text-gs-lavender"
            )}
          >
            {profile.full_name
              .split(" ")
              .slice(0, 2)
              .map((n) => n[0]?.toUpperCase())
              .join("")}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[15px] font-display font-semibold text-gs-text truncate">
              {profile.full_name}
            </p>
            <p className="text-[11px] text-gs-muted truncate">
              {profile.current_title || "No title"}
              {profile.current_company ? ` @ ${profile.current_company}` : ""}
            </p>
          </div>
          <Link
            href={`/profiles/${profile.id}`}
            className="btn-outline text-[10px] py-1 px-2.5 flex items-center gap-1"
          >
            Full Profile <ChevronRight size={10} />
          </Link>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gs-muted hover:text-gs-text hover:bg-gs-surface transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Quick Stats */}
          <div className="grid grid-cols-4 gap-3">
            <StatBox
              label="Experience"
              value={`${expYears}y${expMonths > 0 ? ` ${expMonths}m` : ""}`}
            />
            <StatBox
              label="Health"
              value={
                profile.health_score != null
                  ? `${Math.round(profile.health_score)}`
                  : "—"
              }
              color={
                profile.health_score != null
                  ? scoreColor(profile.health_score)
                  : undefined
              }
            />
            <StatBox
              label="Notice"
              value={
                profile.notice_period_days
                  ? `${profile.notice_period_days}d`
                  : "—"
              }
            />
            <StatBox
              label="Location"
              value={profile.location || "—"}
              small
            />
          </div>

          {/* AI Synopsis */}
          {bestScore?.synopsis && (
            <div className="relative bg-gs-surface border border-gs-accent/35 rounded-xl p-5 overflow-hidden">
              <div
                className="absolute top-0 right-0 w-32 h-32 pointer-events-none"
                style={{
                  background:
                    "radial-gradient(circle at top right, rgba(107,91,240,0.12), transparent 70%)",
                }}
              />
              <div className="flex items-center gap-2 mb-3">
                <span className="flex items-center gap-1.5 px-2.5 py-1 bg-gs-accent/20 border border-gs-accent/35 rounded-full text-[10px] text-gs-lavender font-semibold">
                  <Sparkles size={10} />
                  AI Synopsis
                </span>
                {bestJob && (
                  <span className="text-[11px] text-gs-muted">
                    vs {bestJob.title}
                  </span>
                )}
                <span
                  className="ml-auto font-display text-[20px] font-bold"
                  style={{ color: scoreColor(bestScore.total_score) }}
                >
                  {Math.round(bestScore.total_score)}%
                </span>
              </div>
              <p className="text-[12px] text-gs-muted leading-relaxed mb-3">
                {bestScore.synopsis}
              </p>
              {bestScore.synopsis_tags && bestScore.synopsis_tags.length > 0 && (
                <div className="flex gap-2 flex-wrap">
                  {bestScore.synopsis_tags.map((tag, i) => (
                    <span
                      key={i}
                      className={cn(
                        "text-[10px] px-2.5 py-1 rounded-md font-medium border",
                        tagColors[tag.type]
                      )}
                    >
                      {tag.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Score Breakdown (if we have a score) */}
          {bestScore && (
            <div className="card">
              <h3 className="text-[13px] font-semibold text-gs-text mb-3">
                Score Breakdown
                {bestJob && (
                  <span className="text-[11px] text-gs-muted font-normal ml-2">
                    — {bestJob.title}
                  </span>
                )}
              </h3>
              <div className="flex items-center gap-4">
                <ScoreRing score={bestScore.total_score} size={64} strokeWidth={6} />
                <div className="flex-1">
                  <ScoreBar label="Skills" value={bestScore.skills_score} />
                  <ScoreBar
                    label="Experience"
                    value={bestScore.experience_score}
                  />
                  <ScoreBar label="Health" value={bestScore.health_score} />
                  <ScoreBar label="Semantic" value={bestScore.semantic_score} />
                </div>
              </div>

              {/* Skills match */}
              <div className="mt-4 space-y-2">
                {bestScore.matched_skills.length > 0 && (
                  <div>
                    <p className="text-[10px] text-gs-muted mb-1.5">
                      Matched Skills
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {bestScore.matched_skills.map((s) => (
                        <span
                          key={s}
                          className="text-[10px] px-2 py-0.5 rounded bg-score-high/8 border border-score-high/25 text-score-high"
                        >
                          {s} ✓
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {bestScore.missing_skills.length > 0 && (
                  <div>
                    <p className="text-[10px] text-gs-muted mb-1.5">
                      Missing Skills
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {bestScore.missing_skills.map((s) => (
                        <span
                          key={s}
                          className="text-[10px] px-2 py-0.5 rounded bg-score-low/8 border border-score-low/25 text-score-low"
                        >
                          {s} ✗
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {bestScore.partial_skills.length > 0 && (
                  <div>
                    <p className="text-[10px] text-gs-muted mb-1.5">
                      Partial Match
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {bestScore.partial_skills.map((s) => (
                        <span
                          key={s}
                          className="text-[10px] px-2 py-0.5 rounded bg-score-mid/8 border border-score-mid/25 text-score-mid"
                        >
                          {s} ~
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Skills */}
          <div className="card">
            <h3 className="text-[13px] font-semibold text-gs-text mb-3">
              Skills ({profile.skills.length})
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {profile.skills.map((s) => (
                <span key={s} className="skill-chip">
                  {s}
                </span>
              ))}
              {profile.skills.length === 0 && (
                <span className="text-[11px] text-gs-muted">
                  No skills extracted
                </span>
              )}
            </div>
          </div>

          {/* Employment Health */}
          {profile.health_score != null && profile.health_breakdown && (
            <div className="card">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[13px] font-semibold text-gs-text">
                  Employment Health
                </h3>
                <span
                  className="font-display text-[18px] font-bold"
                  style={{ color: scoreColor(profile.health_score) }}
                >
                  {Math.round(profile.health_score)}
                </span>
              </div>
              <div className="space-y-2.5">
                {(
                  [
                    {
                      key: "stability" as const,
                      label: "Stability",
                      desc: "Avg tenure, hop penalties",
                    },
                    {
                      key: "company_tier" as const,
                      label: "Company Tier",
                      desc: "FAANG > Unicorn > Startup",
                    },
                    {
                      key: "project_depth" as const,
                      label: "Project Depth",
                      desc: "Ownership & scale indicators",
                    },
                    {
                      key: "trajectory" as const,
                      label: "Trajectory",
                      desc: "Title progression",
                    },
                  ] as const
                ).map(({ key, label, desc }) => {
                  const val = profile.health_breakdown![key];
                  return (
                    <div key={key}>
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-[11px] text-gs-text">
                          {label}
                        </span>
                        <span
                          className="text-[11px] font-semibold"
                          style={{ color: scoreColor(val) }}
                        >
                          {val}
                        </span>
                      </div>
                      <div className="h-1 bg-gs-muted/15 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${val}%`,
                            background: scoreColor(val),
                          }}
                        />
                      </div>
                      <p className="text-[9px] text-gs-muted mt-0.5">{desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Employment History (condensed) */}
          {profile.employment_history?.length > 0 && (
            <div className="card">
              <h3 className="text-[13px] font-semibold text-gs-text mb-3 flex items-center gap-2">
                <Briefcase size={13} className="text-gs-muted" />
                Experience ({profile.employment_history.length} roles)
              </h3>
              <div className="space-y-2.5">
                {profile.employment_history.slice(0, 4).map((role, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 bg-gs-card/50 rounded-lg px-3 py-2.5"
                  >
                    <div className="w-1.5 h-1.5 rounded-full bg-gs-accent mt-1.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-medium text-gs-text truncate">
                        {role.title}
                      </p>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-gs-lavender">
                          {role.company}
                        </span>
                        {role.company_tier && (
                          <span
                            className={cn(
                              "text-[8px] px-1.5 py-0.5 rounded font-medium",
                              role.company_tier === "tier1"
                                ? "bg-score-high/12 text-score-high"
                                : role.company_tier === "tier2"
                                  ? "bg-gs-accent/12 text-gs-lavender"
                                  : "bg-gs-muted/10 text-gs-muted"
                            )}
                          >
                            {role.company_tier === "tier1"
                              ? "FAANG"
                              : role.company_tier === "tier2"
                                ? "Unicorn"
                                : "Startup"}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[10px] text-gs-muted">
                        {formatExp(role.tenure_months)}
                      </p>
                      <p className="text-[9px] text-gs-muted">
                        {role.start} — {role.is_current ? "Now" : role.end || "—"}
                      </p>
                    </div>
                  </div>
                ))}
                {profile.employment_history.length > 4 && (
                  <Link
                    href={`/profiles/${profile.id}`}
                    className="text-[11px] text-gs-lavender hover:underline block text-center"
                  >
                    +{profile.employment_history.length - 4} more roles
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* Education */}
          {profile.education?.length > 0 && (
            <div className="card">
              <h3 className="text-[13px] font-semibold text-gs-text mb-3 flex items-center gap-2">
                <GraduationCap size={13} className="text-gs-muted" />
                Education
              </h3>
              {profile.education.map((edu, i) => (
                <div key={i} className="mb-2 last:mb-0">
                  <p className="text-[12px] font-medium text-gs-text">
                    {edu.degree}
                  </p>
                  <p className="text-[11px] text-gs-muted">
                    {edu.institution}
                    {edu.year ? ` · ${edu.year}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Cross-JD Scores */}
          {allScores && allScores.length > 0 && (
            <div className="card">
              <h3 className="text-[13px] font-semibold text-gs-text mb-3">
                All JD Matches ({allScores.length})
              </h3>
              <div className="space-y-2">
                {allScores
                  .sort((a, b) => b.total_score - a.total_score)
                  .map((s) => {
                    const job = jobs?.find((j: any) => j.id === s.job_id);
                    return (
                      <div
                        key={s.id}
                        className="flex items-center gap-3 bg-gs-card/50 rounded-lg px-3 py-2"
                      >
                        <ScoreRing score={s.total_score} size={34} strokeWidth={3} />
                        <div className="flex-1 min-w-0">
                          <p className="text-[12px] font-medium text-gs-text truncate">
                            {job?.title ?? "Unknown JD"}
                          </p>
                          <div className="flex gap-1 mt-0.5">
                            {s.matched_skills.slice(0, 2).map((sk) => (
                              <span
                                key={sk}
                                className="text-[8px] px-1.5 py-0.5 rounded bg-score-high/6 text-score-high"
                              >
                                {sk}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function StatBox({
  label,
  value,
  color,
  small,
}: {
  label: string;
  value: string;
  color?: string;
  small?: boolean;
}) {
  return (
    <div className="bg-gs-surface border border-gs-border rounded-xl p-3 text-center">
      <p className="text-[9px] text-gs-muted uppercase tracking-wider mb-1">
        {label}
      </p>
      <p
        className={cn(
          "font-display font-bold",
          small ? "text-[11px]" : "text-[15px]"
        )}
        style={color ? { color } : undefined}
      >
        {value}
      </p>
    </div>
  );
}
