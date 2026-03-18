import axios from "axios";

// NEXT_PUBLIC_API_URL is inlined at build time by Next.js.
// Fallback to localhost:8000 for local dev / Docker.
const API_BASE = "http://localhost:8000";

export const api = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  headers: { "Content-Type": "application/json" },
});

// Attach JWT from cookie/store on every request
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    // Dynamic import to avoid SSR issues
    const token = document.cookie
      .split("; ")
      .find((r) => r.startsWith("access_token="))
      ?.split("=")[1];
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auto-logout on 401
api.interceptors.response.use(
  (r) => r,
  (error) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      window.location.href = "/auth/login";
    }
    return Promise.reject(error);
  }
);

// ─── Typed API helpers ────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    api.post("/auth/login", new URLSearchParams({ username: email, password }), {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    }),
  register: (data: { tenant_name: string; email: string; password: string; full_name: string }) =>
    api.post("/auth/register", data),
  bootstrapSuperAdmin: (data: { email: string; password: string; full_name: string }) =>
    api.post("/auth/bootstrap-super-admin", data),
};

export const jobsApi = {
  list: (params?: { status?: string }) => api.get("/jobs/", { params }),
  create: (data: unknown) => api.post("/jobs/", data),
  update: (id: string, data: unknown) => api.patch(`/jobs/${id}`, data),
  delete: (id: string) => api.delete(`/jobs/${id}`),
};

export const profilesApi = {
  list: (params?: Record<string, unknown>) => api.get("/profiles/", { params }),
  get: (id: string) => api.get(`/profiles/${id}`),
  upload: (files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append("files", f));
    return api.post("/profiles/upload", form, { headers: { "Content-Type": "multipart/form-data" } });
  },
  reparse: (id: string) => api.post(`/profiles/${id}/reparse`),
};

export const scoresApi = {
  forJob: (jobId: string, params?: { min_score?: number }) => api.get(`/scores/job/${jobId}`, { params }),
  forProfile: (profileId: string) => api.get(`/scores/profile/${profileId}`),
  trigger: (profileId: string, jobId: string) => api.post(`/scores/trigger/${profileId}/${jobId}`),
  rescan: (profileId: string) => api.post(`/scores/rescan/${profileId}`),
};

export const ingestApi = {
  triggerEmail: (provider: "microsoft" | "google", folder?: string) =>
    api.post("/ingest/email", { provider, folder }),
  getMsAuthUrl: () => api.get("/ingest/ms/auth-url"),
  getGoogleAuthUrl: () => api.get("/ingest/google/auth-url"),
};

export const tenantsApi = {
  getMyTenant: () => api.get("/tenants/me"),
};

export const adminApi = {
  listTenants: () => api.get("/admin/tenants"),
  getTenant: (id: string) => api.get(`/admin/tenants/${id}`),
  createTenant: (data: {
    name: string;
    plan?: string;
    admin_email: string;
    admin_password: string;
    admin_full_name: string;
  }) => api.post("/admin/tenants", data),
  updateTenant: (id: string, data: { name?: string; plan?: string; is_active?: boolean }) =>
    api.patch(`/admin/tenants/${id}`, data),
  uploadLogo: (tenantId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api.post(`/admin/tenants/${tenantId}/logo`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  listTenantUsers: (tenantId: string) => api.get(`/admin/tenants/${tenantId}/users`),
  createTenantUser: (tenantId: string, data: {
    email: string;
    full_name: string;
    password: string;
    role?: string;
  }) => api.post(`/admin/tenants/${tenantId}/users`, data),
  toggleUser: (userId: string) => api.patch(`/admin/users/${userId}/toggle`),
};
