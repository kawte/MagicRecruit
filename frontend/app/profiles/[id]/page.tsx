"use client";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { profilesApi, scoresApi, jobsApi } from "@/lib/api";
import AppLayout from "@/app/components/layout/AppLayout";
import { ScoreRing } from "@/app/components/ui/ScoreRing";
import { HealthDetail } from "@/app/components/ui/HealthBars";
import { SynopsisPanel } from "@/app/components/shared/SynopsisPanel";
import { Loader2, ArrowLeft, RefreshCw, ExternalLink, Briefcase, GraduationCap, Wrench } from "lucide-react";
import { formatExp, scoreColor } from "@/lib/utils";
import type { Profile, ProfileScore } from "@/types";
import { format } from "date-fns";

export default function ProfileDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const { data: profile, isLoading } = useQuery<Profile>({
    queryKey: ["profile", id],
    queryFn: () => profilesApi.get(id).then((r) => r.data),
    refetchInterval: (q) => {
      const d = q.state.data;
      return d?.parse_status === "pending" || d?.parse_status === "processing" ? 2000 : false;
    },
  });

  const { data: scores } = useQuery<ProfileScore[]>({
    queryKey: ["scores", "profile", id],
    queryFn: () => scoresApi.forProfile(id).then((r) => r.data),
    enabled: !!profile && profile.parse_status === "done",
  });

  const { data: jobs } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => jobsApi.list().then((r) => r.data),
  });

  if (isLoading) return (
    <AppLayout>
      <div className="flex items-center justify-center h-64 gap-2 text-gs-muted text-sm">
        <Loader2 size={16} className="animate-spin" />Loading profile…
      </div>
    </AppLayout>
  );

  if (!profile) return (
    <AppLayout>
      <div className="p-7 text-gs-muted text-sm">Profile not found.</div>
    </AppLayout>
  );

  const expYears = Math.floor((profile.total_experience_months || 0) / 12);
  const topScore = scores?.sort((a, b) => b.total_score - a.total_score)[0];
  const topJob = topScore ? jobs?.find((j: any) => j.id === topScore.job_id) : null;

  return (
    <AppLayout>
      <div className="sticky top-0 z-10 bg-gs-bg/90 backdrop-blur border-b border-gs-border px-7 py-3.5 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gs-muted hover:text-gs-text transition-colors">
          <ArrowLeft size={18} />
        </button>
        <h1 className="page-title flex-1">{profile.full_name}</h1>
        <button
          className="btn-outline flex items-center gap-1.5 text-[12px]"
          onClick={() => scoresApi.rescan(id)}
        >
          <RefreshCw size={13} />Re-scan all JDs
        </button>
      </div>

      <div className="p-7 grid grid-cols-3 gap-6">
        {/* Left column */}
        <div className="space-y-5">
          {/* Identity */}
          <div className="card text-center">
            <div className="w-14 h-14 rounded-full bg-gs-accent/20 flex items-center justify-center font-display font-bold text-xl text-gs-lavender mx-auto mb-3">
              {profile.full_name.split(" ").slice(0, 2).map((n) => n[0]).join("")}
            </div>
            <p className="font-display text-[16px] font-semibold">{profile.full_name}</p>
            {profile.current_title && <p className="text-[12px] text-gs-muted mt-0.5">{profile.current_title}</p>}
            {profile.current_company && <p className="text-[11px] text-gs-lavender mt-0.5">{profile.current_company}</p>}

            <div className="flex justify-center gap-4 mt-4 text-[11px] text-gs-muted">
              <span>{expYears} yrs exp</span>
              {profile.notice_period_days && <span>{profile.notice_period_days}d notice</span>}
              {profile.location && <span>{profile.location}</span>}
            </div>

            {profile.linkedin_url && (
              <a href={profile.linkedin_url} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 mt-3 text-[11px] text-gs-lavender hover:underline">
                <ExternalLink size={11} />LinkedIn
              </a>
            )}
          </div>

          {/* Health Score */}
          {profile.health_score != null && profile.health_breakdown && (
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[13px] font-semibold">Employment Health</h3>
                <span className="font-display text-[20px] font-bold"
                  style={{ color: scoreColor(profile.health_score) }}>
                  {Math.round(profile.health_score)}
                </span>
              </div>
              <HealthDetail breakdown={profile.health_breakdown!} overallScore={profile.health_score ?? 0} />
            </div>
          )}

          {/* Skills */}
          <div className="card">
            <h3 className="text-[13px] font-semibold mb-3">Skills</h3>
            <div className="flex flex-wrap gap-1.5">
              {profile.skills.map((s) => (
                <span key={s} className="skill-chip">{s}</span>
              ))}
            </div>
          </div>

          {/* Education */}
          {profile.education?.length > 0 && (
            <div className="card">
              <h3 className="text-[13px] font-semibold mb-3 flex items-center gap-2">
                <GraduationCap size={14} className="text-gs-muted" />Education
              </h3>
              {profile.education.map((edu, i) => (
                <div key={i} className="mb-2 last:mb-0">
                  <p className="text-[12px] font-medium">{edu.degree}</p>
                  <p className="text-[11px] text-gs-muted">{edu.institution}{edu.year ? ` · ${edu.year}` : ""}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right 2 columns */}
        <div className="col-span-2 space-y-5">
          {/* Top synopsis */}
          {topScore && topJob && (
            <SynopsisPanel score={topScore} candidateName={profile.full_name} jobTitle={topJob.title} />
          )}

          {/* Cross-JD scores */}
          {scores && scores.length > 0 && (
            <div className="card">
              <h3 className="section-title mb-4">Cross-JD Match Scores</h3>
              <div className="space-y-2">
                {scores.sort((a, b) => b.total_score - a.total_score).map((s) => {
                  const job = jobs?.find((j: any) => j.id === s.job_id);
                  return (
                    <div key={s.id} className="flex items-center gap-3 bg-gs-card border border-gs-border rounded-lg px-4 py-3">
                      <ScoreRing score={s.total_score} size={40} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-medium">{job?.title ?? s.job_id}</p>
                        <div className="flex gap-1.5 mt-1 flex-wrap">
                          {s.matched_skills.slice(0, 4).map((sk) => (
                            <span key={sk} className="text-[9px] px-2 py-0.5 rounded bg-score-high/6 border border-score-high/30 text-score-high">{sk} ✓</span>
                          ))}
                          {s.missing_skills.slice(0, 2).map((sk) => (
                            <span key={sk} className="text-[9px] px-2 py-0.5 rounded bg-score-low/6 border border-score-low/30 text-score-low">{sk} ✗</span>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Employment History */}
          {profile.employment_history?.length > 0 && (
            <div className="card">
              <h3 className="section-title mb-4 flex items-center gap-2">
                <Briefcase size={14} className="text-gs-muted" />Employment History
              </h3>
              <div className="space-y-5">
                {profile.employment_history.map((role, i) => (
                  <div key={i} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-2 h-2 rounded-full bg-gs-accent mt-1.5 shrink-0" />
                      {i < profile.employment_history.length - 1 && (
                        <div className="w-px flex-1 bg-gs-border mt-1" />
                      )}
                    </div>
                    <div className="flex-1 pb-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-[13px] font-medium">{role.title}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <p className="text-[11px] text-gs-lavender">{role.company}</p>
                            <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${
                              role.company_tier === "tier1" ? "bg-score-high/12 text-score-high" :
                              role.company_tier === "tier2" ? "bg-gs-accent/12 text-gs-lavender" :
                              "bg-gs-muted/10 text-gs-muted"
                            }`}>
                              {role.company_tier === "tier1" ? "FAANG" : role.company_tier === "tier2" ? "Unicorn" : "Startup"}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-gs-muted">
                            {role.start} — {role.is_current ? "Present" : role.end ?? "—"}
                          </p>
                          <p className="text-[10px] text-gs-muted">{formatExp(role.tenure_months)}</p>
                        </div>
                      </div>
                      {role.description && (
                        <p className="text-[11px] text-gs-muted mt-2 leading-relaxed line-clamp-3">
                          {role.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Projects */}
          {profile.projects?.length > 0 && (
            <div className="card">
              <h3 className="section-title mb-4 flex items-center gap-2">
                <Wrench size={14} className="text-gs-muted" />Projects
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {profile.projects.map((p, i) => (
                  <div key={i} className="bg-gs-card border border-gs-border rounded-xl p-3">
                    <p className="text-[12px] font-medium mb-1">{p.name}</p>
                    <p className="text-[10px] text-gs-muted line-clamp-2 mb-2">{p.description}</p>
                    <div className="flex flex-wrap gap-1">
                      {(p.tech_stack ?? []).slice(0, 4).map((t) => (
                        <span key={t} className="skill-chip text-[9px]">{t}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
