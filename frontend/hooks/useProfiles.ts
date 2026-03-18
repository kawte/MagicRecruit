"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { profilesApi } from "@/lib/api";
import type { Profile } from "@/types";

/**
 * useProfiles — fetches profiles and auto-polls every 3s
 * if any profile is still in "pending" or "processing" state.
 * Stops polling once all are done or failed.
 */
export function useProfiles(params?: Record<string, unknown>) {
  const qc = useQueryClient();

  const query = useQuery<Profile[]>({
    queryKey: ["profiles", params],
    queryFn: () => profilesApi.list(params).then((r) => r.data),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return false;
      const hasPending = data.some(
        (p) => p.parse_status === "pending" || p.parse_status === "processing"
      );
      return hasPending ? 3000 : false;
    },
  });

  return query;
}

/**
 * useProfile — single profile with auto-poll until parsed
 */
export function useProfile(id: string | null) {
  return useQuery<Profile>({
    queryKey: ["profile", id],
    queryFn: () => profilesApi.get(id!).then((r) => r.data),
    enabled: !!id,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return false;
      return data.parse_status === "pending" || data.parse_status === "processing"
        ? 2000
        : false;
    },
  });
}
