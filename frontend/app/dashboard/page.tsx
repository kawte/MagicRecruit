"use client";
import { useQuery } from "@tanstack/react-query";
import { jobsApi, profilesApi } from "@/lib/api";
import AppLayout from "@/app/components/layout/AppLayout";
import { JobCard } from "@/app/components/shared/JobCard";
import { ProfileCard } from "@/app/components/shared/ProfileCard";
import { Loader2, TrendingUp, Users, FileText, DollarSign } from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  const { data: jobs, isLoading: jobsLoading } = useQuery({
    queryKey: ["jobs", "active"],
    queryFn: () => jobsApi.list({ status: "active" }).then((r) => r.data),
  });

  const { data: profiles, isLoading: profilesLoading } = useQuery({
    queryKey: ["profiles", "recent"],
    queryFn: () => profilesApi.list({ limit: 6, parse_status: "done" }).then((r) => r.data),
  });

  const totalMatches = jobs?.reduce((sum: number, j: any) => sum + (j.match_count || 0), 0) ?? 0;

  return (
    <AppLayout>
      {/* Topbar */}
      <div className="sticky top-0 z-10 bg-gs-bg/90 backdrop-blur border-b border-gs-border px-7 py-3.5 flex items-center justify-between">
        <h1 className="page-title">Dashboard</h1>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-[11px] text-gs-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-score-high animate-pulse-slow" />
            AI Engine Active
          </span>
          <Link href="/jobs/new" className="btn-primary">+ New JD</Link>
        </div>
      </div>

      <div className="p-7 space-y-7">
        {/* Stats */}
        <div className="grid grid-cols-4 gap-3.5">
          <StatCard label="Active JDs"          value={jobs?.length ?? "—"}    delta="+3 this week"   icon={FileText}    />
          <StatCard label="Profiles Parsed"     value={profiles?.length ?? "—"} delta="+124 this month" icon={Users}    />
          <StatCard label="Total Matches"       value={totalMatches}            delta="across all JDs"  icon={TrendingUp} />
          <StatCard label="Cost / Resume"       value="₹0.18"                  delta="92% below market" icon={DollarSign} />
        </div>

        {/* Active JDs */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title">Active Job Descriptions</h2>
            <Link href="/jobs" className="btn-outline text-[11px] py-1.5 px-3">View All</Link>
          </div>
          {jobsLoading ? (
            <div className="flex items-center gap-2 text-gs-muted text-sm">
              <Loader2 size={15} className="animate-spin" />Loading…
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {(jobs ?? []).slice(0, 4).map((job: any) => (
                <JobCard key={job.id} job={job} />
              ))}
              {(!jobs || jobs.length === 0) && (
                <div className="col-span-2 card text-center text-gs-muted text-sm py-10">
                  No active JDs yet.{" "}
                  <Link href="/jobs/new" className="text-gs-lavender underline">Create one</Link>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Recent Profiles */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title">Recently Parsed Profiles</h2>
            <Link href="/profiles" className="btn-outline text-[11px] py-1.5 px-3">View All</Link>
          </div>
          {profilesLoading ? (
            <div className="flex items-center gap-2 text-gs-muted text-sm">
              <Loader2 size={15} className="animate-spin" />Loading…
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4">
              {(profiles ?? []).map((p: any) => (
                <ProfileCard key={p.id} profile={p} />
              ))}
              {(!profiles || profiles.length === 0) && (
                <div className="col-span-3 card text-center text-gs-muted text-sm py-10">
                  No profiles yet.{" "}
                  <Link href="/profiles" className="text-gs-lavender underline">Upload resumes</Link>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </AppLayout>
  );
}

function StatCard({
  label, value, delta, icon: Icon,
}: {
  label: string; value: string | number; delta: string; icon: React.ElementType;
}) {
  return (
    <div className="bg-gs-surface border border-gs-border rounded-xl p-4">
      <div className="flex items-start justify-between mb-2">
        <p className="text-[11px] text-gs-muted">{label}</p>
        <Icon size={14} className="text-gs-accent opacity-70" />
      </div>
      <p className="font-display text-[26px] font-bold text-gs-text leading-none mb-1">{value}</p>
      <p className="text-[10px] text-score-high">{delta}</p>
    </div>
  );
}
