"use client";
import { useQuery } from "@tanstack/react-query";
import { jobsApi } from "@/lib/api";
import AppLayout from "@/app/components/layout/AppLayout";
import { JobCard } from "@/app/components/shared/JobCard";
import { JobListItem } from "@/app/components/shared/JobListItem";
import { Loader2, LayoutGrid, List } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { JobStatus } from "@/types";

const STATUS_TABS: Array<{ label: string; value: JobStatus | "all" }> = [
  { label: "All",     value: "all" },
  { label: "Active",  value: "active" },
  { label: "Draft",   value: "draft" },
  { label: "Closed",  value: "closed" },
];

export default function JobsPage() {
  const [statusFilter, setStatusFilter] = useState<JobStatus | "all">("all");
  const [view, setView] = useState<"card" | "list">("card");

  const { data: jobs, isLoading } = useQuery({
    queryKey: ["jobs", statusFilter],
    queryFn: () =>
      jobsApi.list(statusFilter !== "all" ? { status: statusFilter } : {}).then((r) => r.data),
  });

  return (
    <AppLayout>
      <div className="sticky top-0 z-10 bg-gs-bg/90 backdrop-blur border-b border-gs-border px-7 py-3.5 flex items-center justify-between">
        <h1 className="page-title">Job Descriptions</h1>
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
          <Link href="/jobs/new" className="btn-primary">+ Create JD</Link>
        </div>
      </div>

      <div className="p-7">
        {/* Status tabs */}
        <div className="flex gap-1 bg-gs-surface border border-gs-border rounded-xl p-1 mb-6 w-fit">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              className={`px-4 py-1.5 rounded-lg text-[12px] font-medium transition-colors ${
                statusFilter === tab.value
                  ? "bg-gs-accent text-white"
                  : "text-gs-muted hover:text-gs-text"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 text-gs-muted text-sm">
            <Loader2 size={15} className="animate-spin" />Loading...
          </div>
        ) : view === "card" ? (
          <div className="grid grid-cols-2 gap-4">
            {(jobs ?? []).map((job: any) => (
              <JobCard key={job.id} job={job} />
            ))}
            {(!jobs || jobs.length === 0) && (
              <div className="col-span-2 card text-center text-gs-muted text-sm py-14">
                No job descriptions found.{" "}
                <Link href="/jobs/new" className="text-gs-lavender underline">Create your first JD</Link>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {(jobs ?? []).map((job: any) => (
              <JobListItem key={job.id} job={job} />
            ))}
            {(!jobs || jobs.length === 0) && (
              <div className="card text-center text-gs-muted text-sm py-14">
                No job descriptions found.{" "}
                <Link href="/jobs/new" className="text-gs-lavender underline">Create your first JD</Link>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
