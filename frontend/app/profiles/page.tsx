"use client";
import { Suspense } from "react";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { profilesApi, jobsApi, scoresApi } from "@/lib/api";
import AppLayout from "@/app/components/layout/AppLayout";
import { ProfileCard } from "@/app/components/shared/ProfileCard";
import { ProfileListItem } from "@/app/components/shared/ProfileListItem";
import { ProfileSynopsisDrawer } from "@/app/components/shared/ProfileSynopsisDrawer";
import { UploadDropzone } from "@/app/components/shared/UploadDropzone";
import { SynopsisPanel } from "@/app/components/shared/SynopsisPanel";
import { Loader2, Search, Upload, Mail, RefreshCw, LayoutGrid, List } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Profile, ProfileScore } from "@/types";

function ProfilesContent() {
  const searchParams = useSearchParams();
  const defaultJobId = searchParams.get("job_id") ?? "";

  const [jobId, setJobId]           = useState(defaultJobId);
  const [minScore, setMinScore]     = useState(60);
  const [minExp, setMinExp]         = useState(0);
  const [healthMin, setHealthMin]   = useState(0);
  const [searchQ, setSearchQ]       = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [view, setView] = useState<"card" | "list">("card");

  const qc = useQueryClient();

  const { data: jobs } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => jobsApi.list().then((r) => r.data),
  });

  const { data: profiles, isLoading } = useQuery({
    queryKey: ["profiles", jobId, minScore, minExp, healthMin, searchQ],
    queryFn: () =>
      profilesApi.list({
        ...(jobId ? { job_id: jobId } : {}),
        min_score: minScore,
        min_experience_years: minExp,
        health_min: healthMin,
        ...(searchQ ? { search: searchQ } : {}),
        limit: 50,
      }).then((r) => r.data),
  });

  const { data: scores } = useQuery({
    queryKey: ["scores", "job", jobId],
    queryFn: () => scoresApi.forJob(jobId, { min_score: minScore }).then((r) => r.data),
    enabled: !!jobId,
  });

  const scoreMap: Record<string, ProfileScore> = {};
  (scores ?? []).forEach((s: ProfileScore) => { scoreMap[s.profile_id] = s; });

  const topScore = scores?.length
    ? scores.reduce((best: ProfileScore, s: ProfileScore) => s.total_score > best.total_score ? s : best, scores[0])
    : null;
  const topProfile = topScore ? profiles?.find((p: Profile) => p.id === topScore.profile_id) : null;

  const rescanMutation = useMutation({
    mutationFn: (profileId: string) => scoresApi.rescan(profileId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["scores"] }); toast.success("Rescan queued"); },
  });

  return (
    <>
      <div className="sticky top-0 z-10 bg-gs-bg/90 backdrop-blur border-b border-gs-border px-7 py-3.5 flex items-center justify-between">
        <h1 className="page-title">Profile Database</h1>
        <div className="flex items-center gap-3">
          {/* View toggle */}
          <div className="flex bg-gs-surface border border-gs-border rounded-lg p-0.5">
            <button
              onClick={() => setView("card")}
              className={cn(
                "p-1.5 rounded-md transition-colors",
                view === "card" ? "bg-gs-accent text-white" : "text-gs-muted hover:text-gs-text"
              )}
              title="Card view"
            >
              <LayoutGrid size={14} />
            </button>
            <button
              onClick={() => setView("list")}
              className={cn(
                "p-1.5 rounded-md transition-colors",
                view === "list" ? "bg-gs-accent text-white" : "text-gs-muted hover:text-gs-text"
              )}
              title="List view"
            >
              <List size={14} />
            </button>
          </div>
          <button onClick={() => setShowUpload(!showUpload)} className="btn-outline flex items-center gap-1.5">
            <Upload size={13} />Upload
          </button>
          <button className="btn-outline flex items-center gap-1.5">
            <Mail size={13} />From Email
          </button>
        </div>
      </div>

      <div className="p-7 space-y-5">
        {showUpload && (
          <div className="card animate-slide-up">
            <h3 className="section-title mb-4">Upload Resumes</h3>
            <UploadDropzone onSuccess={() => { qc.invalidateQueries({ queryKey: ["profiles"] }); setShowUpload(false); }} />
          </div>
        )}

        {/* Filters */}
        <div className="card">
          <div className="flex gap-3 items-end flex-wrap">
            <div className="flex flex-col gap-1.5 flex-1 min-w-[200px]">
              <label className="label">Semantic Search</label>
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gs-muted" />
                <input
                  className="input pl-8"
                  placeholder="e.g. microservices architect with fintech experience"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Match JD</label>
              <select className="input w-48" value={jobId} onChange={(e) => setJobId(e.target.value)}>
                <option value="">All profiles</option>
                {(jobs ?? []).map((j: any) => (
                  <option key={j.id} value={j.id}>{j.title}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Min Score</label>
              <select className="input" value={minScore} onChange={(e) => setMinScore(Number(e.target.value))}>
                <option value={0}>Any</option>
                <option value={60}>60+</option>
                <option value={70}>70+</option>
                <option value={80}>80+</option>
                <option value={90}>90+</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Experience</label>
              <select className="input" value={minExp} onChange={(e) => setMinExp(Number(e.target.value))}>
                <option value={0}>Any</option>
                <option value={2}>2+ yrs</option>
                <option value={4}>4+ yrs</option>
                <option value={7}>7+ yrs</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Health Score</label>
              <select className="input" value={healthMin} onChange={(e) => setHealthMin(Number(e.target.value))}>
                <option value={0}>Any</option>
                <option value={80}>Excellent (80+)</option>
                <option value={60}>Good (60+)</option>
              </select>
            </div>
            <div className="ml-auto flex items-center gap-2 px-4 py-2 bg-gs-accent/10 border border-gs-accent/25 rounded-xl">
              <span className="font-display text-[20px] font-bold text-gs-lavender">{profiles?.length ?? 0}</span>
              <span className="text-[12px] text-gs-lavender">matched</span>
            </div>
          </div>
        </div>

        {topProfile && topScore && jobId && (
          <SynopsisPanel
            score={topScore}
            candidateName={topProfile.full_name}
            jobTitle={jobs?.find((j: any) => j.id === jobId)?.title ?? ""}
          />
        )}

        {isLoading ? (
          <div className="flex items-center gap-2 text-gs-muted text-sm">
            <Loader2 size={15} className="animate-spin" />Loading profiles...
          </div>
        ) : view === "card" ? (
          <div className="grid grid-cols-3 gap-4">
            {(profiles ?? []).map((profile: Profile) => (
              <div key={profile.id} className="relative group">
                <ProfileCard
                  profile={profile}
                  score={scoreMap[profile.id]}
                  onClick={() => setSelectedProfile(profile)}
                />
                <button
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded bg-gs-card border border-gs-border text-gs-muted hover:text-gs-text"
                  title="Re-scan against all JDs"
                  onClick={() => rescanMutation.mutate(profile.id)}
                >
                  <RefreshCw size={11} />
                </button>
              </div>
            ))}
            {(!profiles || profiles.length === 0) && (
              <div className="col-span-3 card text-center text-gs-muted text-sm py-14">
                No profiles match the current filters.
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {(profiles ?? []).map((profile: Profile) => (
              <ProfileListItem
                key={profile.id}
                profile={profile}
                score={scoreMap[profile.id]}
                onClick={() => setSelectedProfile(profile)}
                onRescan={() => rescanMutation.mutate(profile.id)}
              />
            ))}
            {(!profiles || profiles.length === 0) && (
              <div className="card text-center text-gs-muted text-sm py-14">
                No profiles match the current filters.
              </div>
            )}
          </div>
        )}

        {/* Profile Synopsis Drawer */}
        {selectedProfile && (
          <ProfileSynopsisDrawer
            profile={selectedProfile}
            currentJobScore={scoreMap[selectedProfile.id]}
            onClose={() => setSelectedProfile(null)}
          />
        )}
      </div>
    </>
  );
}

export default function ProfilesPage() {
  return (
    <AppLayout>
      <Suspense fallback={
        <div className="flex items-center justify-center h-64 gap-2 text-gs-muted text-sm">
          <Loader2 size={16} className="animate-spin" />Loading…
        </div>
      }>
        <ProfilesContent />
      </Suspense>
    </AppLayout>
  );
}
