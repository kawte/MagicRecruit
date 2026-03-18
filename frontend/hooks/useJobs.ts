"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { jobsApi } from "@/lib/api";
import { toast } from "sonner";
import type { Job, JobCreatePayload, JobStatus } from "@/types";

export function useJobs(status?: JobStatus) {
  return useQuery<Job[]>({
    queryKey: ["jobs", status ?? "all"],
    queryFn: () => jobsApi.list(status ? { status } : {}).then((r) => r.data),
    staleTime: 60_000,
  });
}

export function useCreateJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: JobCreatePayload) => jobsApi.create(data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Job description created");
    },
    onError: (err: any) => toast.error(err.response?.data?.detail || "Failed to create JD"),
  });
}

export function useUpdateJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<JobCreatePayload> }) =>
      jobsApi.update(id, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Job description updated");
    },
    onError: (err: any) => toast.error(err.response?.data?.detail || "Failed to update JD"),
  });
}

export function useDeleteJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => jobsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Job deleted");
    },
  });
}
