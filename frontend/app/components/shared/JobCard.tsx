"use client";
import { Job } from "@/types";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import Link from "next/link";

interface JobCardProps {
  job: Job;
  className?: string;
}

export function JobCard({ job, className }: JobCardProps) {
  const statusBadge: Record<string, string> = {
    active: "badge-active",
    draft:  "badge-draft",
    closed: "badge-closed",
    paused: "badge-paused",
  };

  return (
    <div className={cn("card flex flex-col gap-3", className)}>
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-display text-[15px] font-semibold text-gs-text">{job.title}</h3>
          <p className="text-[11px] text-gs-muted mt-0.5">
            {[job.department, job.work_mode, job.location].filter(Boolean).join(" · ")}
          </p>
        </div>
        <span className={statusBadge[job.status] ?? "badge-draft"}>{job.status}</span>
      </div>

      {/* Dates */}
      <div className="flex gap-4">
        {job.start_date && (
          <div>
            <p className="text-[10px] text-gs-muted">Start</p>
            <p className="text-[12px] font-medium text-gs-text">
              {format(new Date(job.start_date), "MMM d, yyyy")}
            </p>
          </div>
        )}
        {job.end_date && (
          <div>
            <p className="text-[10px] text-gs-muted">Close</p>
            <p className="text-[12px] font-medium text-gs-text">
              {format(new Date(job.end_date), "MMM d, yyyy")}
            </p>
          </div>
        )}
        {job.salary_min && (
          <div>
            <p className="text-[10px] text-gs-muted">Salary</p>
            <p className="text-[12px] font-medium text-gs-text">
              ₹{Math.round(job.salary_min / 100000)}–{Math.round((job.salary_max || 0) / 100000)}L
            </p>
          </div>
        )}
      </div>

      {/* Skills */}
      <div className="flex flex-wrap gap-1.5">
        {job.required_skills.slice(0, 5).map((s) => (
          <span key={s} className="skill-chip">{s}</span>
        ))}
        {job.required_skills.length > 5 && (
          <span className="skill-chip">+{job.required_skills.length - 5}</span>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-gs-border">
        <p className="text-[12px] text-gs-muted">
          <span className="text-gs-lavender font-semibold text-[14px]">{job.match_count}</span>{" "}
          {job.match_count === 1 ? "match" : "matches"}
        </p>
        <Link
          href={`/profiles?job_id=${job.id}`}
          className="btn-outline text-[11px] py-1.5 px-3"
        >
          View Profiles →
        </Link>
      </div>
    </div>
  );
}
