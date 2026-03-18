"use client";
import { Job } from "@/types";
import { format } from "date-fns";
import Link from "next/link";

interface JobListItemProps {
  job: Job;
}

export function JobListItem({ job }: JobListItemProps) {
  const statusBadge: Record<string, string> = {
    active: "badge-active",
    draft: "badge-draft",
    closed: "badge-closed",
    paused: "badge-paused",
  };

  return (
    <div className="flex items-center gap-4 bg-gs-surface border border-gs-border rounded-xl px-5 py-3.5 hover:border-gs-accent/40 transition-colors">
      {/* Title + meta */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="text-[13px] font-semibold text-gs-text truncate">
            {job.title}
          </h3>
          <span className={statusBadge[job.status] ?? "badge-draft"}>
            {job.status}
          </span>
        </div>
        <p className="text-[11px] text-gs-muted mt-0.5 truncate">
          {[job.department, job.work_mode, job.location].filter(Boolean).join(" · ")}
        </p>
      </div>

      {/* Skills */}
      <div className="hidden lg:flex flex-wrap gap-1 max-w-[200px]">
        {job.required_skills.slice(0, 3).map((s) => (
          <span key={s} className="skill-chip">{s}</span>
        ))}
        {job.required_skills.length > 3 && (
          <span className="skill-chip">+{job.required_skills.length - 3}</span>
        )}
      </div>

      {/* Dates */}
      <div className="hidden md:block text-right min-w-[80px]">
        {job.end_date ? (
          <p className="text-[11px] text-gs-muted">
            Closes {format(new Date(job.end_date), "MMM d")}
          </p>
        ) : (
          <p className="text-[11px] text-gs-muted">No deadline</p>
        )}
        {job.salary_min ? (
          <p className="text-[11px] text-gs-text">
            ₹{Math.round(job.salary_min / 100000)}–
            {Math.round((job.salary_max || 0) / 100000)}L
          </p>
        ) : null}
      </div>

      {/* Match count */}
      <div className="text-center min-w-[50px]">
        <p className="font-display text-[16px] font-bold text-gs-lavender">
          {job.match_count}
        </p>
        <p className="text-[9px] text-gs-muted">
          {job.match_count === 1 ? "match" : "matches"}
        </p>
      </div>

      {/* Action */}
      <Link
        href={`/profiles?job_id=${job.id}`}
        className="btn-outline text-[11px] py-1.5 px-3 shrink-0"
      >
        View →
      </Link>
    </div>
  );
}
