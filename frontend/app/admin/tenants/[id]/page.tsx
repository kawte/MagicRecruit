"use client";
import { useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/lib/api";
import AdminLayout from "@/app/components/layout/AdminLayout";
import { toast } from "sonner";
import {
  Loader2, Building2, Upload, Plus, UserCheck, UserX, ArrowLeft,
} from "lucide-react";
import { format } from "date-fns";
import type { Tenant, TenantUser } from "@/types";

export default function TenantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: tenant, isLoading } = useQuery<Tenant>({
    queryKey: ["admin-tenant", id],
    queryFn: () => adminApi.getTenant(id).then((r) => r.data),
  });

  const { data: users } = useQuery<TenantUser[]>({
    queryKey: ["admin-tenant-users", id],
    queryFn: () => adminApi.listTenantUsers(id).then((r) => r.data),
  });

  // ─── Logo upload ──────────────────────────────────────
  const logoMutation = useMutation({
    mutationFn: (file: File) => adminApi.uploadLogo(id, file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-tenant", id] });
      qc.invalidateQueries({ queryKey: ["admin-tenants"] });
      toast.success("Logo uploaded");
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.detail || "Upload failed"),
  });

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) logoMutation.mutate(file);
  };

  // ─── Update tenant ───────────────────────────────────
  const updateMutation = useMutation({
    mutationFn: (data: { name?: string; plan?: string; is_active?: boolean }) =>
      adminApi.updateTenant(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-tenant", id] });
      qc.invalidateQueries({ queryKey: ["admin-tenants"] });
      toast.success("Tenant updated");
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.detail || "Update failed"),
  });

  // ─── Add user ─────────────────────────────────────────
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({
    full_name: "",
    email: "",
    password: "",
    role: "recruiter" as string,
  });

  const addUserMutation = useMutation({
    mutationFn: () => adminApi.createTenantUser(id, newUser),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-tenant-users", id] });
      qc.invalidateQueries({ queryKey: ["admin-tenant", id] });
      toast.success("User added");
      setShowAddUser(false);
      setNewUser({ full_name: "", email: "", password: "", role: "recruiter" });
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.detail || "Failed to add user"),
  });

  // ─── Toggle user ──────────────────────────────────────
  const toggleMutation = useMutation({
    mutationFn: (userId: string) => adminApi.toggleUser(userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-tenant-users", id] });
      toast.success("User status toggled");
    },
  });

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="p-7 flex items-center gap-2 text-gs-muted">
          <Loader2 size={15} className="animate-spin" />
          Loading...
        </div>
      </AdminLayout>
    );
  }

  if (!tenant) {
    return (
      <AdminLayout>
        <div className="p-7 text-gs-muted">Tenant not found.</div>
      </AdminLayout>
    );
  }

  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  return (
    <AdminLayout>
      <div className="sticky top-0 z-10 bg-gs-bg/90 backdrop-blur border-b border-gs-border px-7 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/admin/tenants")}
            className="text-gs-muted hover:text-gs-text"
          >
            <ArrowLeft size={16} />
          </button>
          <h1 className="page-title">{tenant.name}</h1>
          <span
            className={`text-[9px] px-2 py-0.5 rounded-full font-medium ${
              tenant.is_active
                ? "bg-score-high/20 text-score-high"
                : "bg-red-500/20 text-red-400"
            }`}
          >
            {tenant.is_active ? "Active" : "Disabled"}
          </span>
        </div>
        <button
          onClick={() =>
            updateMutation.mutate({ is_active: !tenant.is_active })
          }
          className={
            tenant.is_active
              ? "btn-outline text-red-400 border-red-500/30 hover:bg-red-500/10"
              : "btn-primary"
          }
        >
          {tenant.is_active ? "Disable Tenant" : "Enable Tenant"}
        </button>
      </div>

      <div className="p-7 max-w-3xl space-y-5">
        {/* Tenant Info + Logo */}
        <div className="card">
          <h3 className="font-display text-[13px] font-semibold text-gs-lavender mb-4">
            Company Details
          </h3>
          <div className="flex gap-6">
            {/* Logo */}
            <div className="shrink-0">
              <div
                onClick={() => fileRef.current?.click()}
                className="w-20 h-20 rounded-xl bg-gs-accent/10 border-2 border-dashed border-gs-border hover:border-gs-lavender/50 flex items-center justify-center cursor-pointer transition-colors overflow-hidden"
              >
                {tenant.logo_url ? (
                  <img
                    src={`${apiBase}${tenant.logo_url}`}
                    alt="Logo"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center">
                    <Upload size={18} className="text-gs-muted mx-auto" />
                    <p className="text-[8px] text-gs-muted mt-1">Upload</p>
                  </div>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                onChange={handleLogoChange}
                className="hidden"
              />
              {logoMutation.isPending && (
                <p className="text-[10px] text-gs-muted mt-1 text-center">
                  Uploading...
                </p>
              )}
            </div>

            {/* Details */}
            <div className="flex-1 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] text-gs-muted">Company Name</p>
                  <p className="text-[13px] font-medium text-gs-text">
                    {tenant.name}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-gs-muted">Slug</p>
                  <p className="text-[13px] font-mono text-gs-text">
                    {tenant.slug}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-gs-muted">Plan</p>
                  <p className="text-[13px] font-medium text-gs-lavender uppercase">
                    {tenant.plan}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-gs-muted">Created</p>
                  <p className="text-[13px] text-gs-text">
                    {format(new Date(tenant.created_at), "MMM d, yyyy")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Users */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-[13px] font-semibold text-gs-lavender">
              Users ({users?.length ?? 0})
            </h3>
            <button
              onClick={() => setShowAddUser(!showAddUser)}
              className="btn-outline text-[11px] py-1.5 px-3 flex items-center gap-1.5"
            >
              <Plus size={12} />
              Add User
            </button>
          </div>

          {/* Add user form */}
          {showAddUser && (
            <div className="bg-gs-accent/5 border border-gs-border rounded-xl p-4 mb-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Full Name *</label>
                  <input
                    className="input"
                    placeholder="Jane Smith"
                    value={newUser.full_name}
                    onChange={(e) =>
                      setNewUser({ ...newUser, full_name: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label">Email *</label>
                  <input
                    className="input"
                    type="email"
                    placeholder="jane@acme.com"
                    value={newUser.email}
                    onChange={(e) =>
                      setNewUser({ ...newUser, email: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label">Password *</label>
                  <input
                    className="input"
                    type="password"
                    placeholder="Min. 8 characters"
                    value={newUser.password}
                    onChange={(e) =>
                      setNewUser({ ...newUser, password: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label">Role</label>
                  <select
                    className="input"
                    value={newUser.role}
                    onChange={(e) =>
                      setNewUser({ ...newUser, role: e.target.value })
                    }
                  >
                    <option value="admin">Admin</option>
                    <option value="recruiter">Recruiter</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setShowAddUser(false)}
                  className="btn-outline text-[11px] py-1.5"
                >
                  Cancel
                </button>
                <button
                  onClick={() => addUserMutation.mutate()}
                  disabled={addUserMutation.isPending}
                  className="btn-primary text-[11px] py-1.5 flex items-center gap-1.5"
                >
                  {addUserMutation.isPending && (
                    <Loader2 size={12} className="animate-spin" />
                  )}
                  Add User
                </button>
              </div>
            </div>
          )}

          {/* Users list */}
          <div className="space-y-2">
            {(users ?? []).map((user: TenantUser) => (
              <div
                key={user.id}
                className="flex items-center justify-between bg-gs-accent/5 rounded-lg px-4 py-2.5"
              >
                <div>
                  <p className="text-[13px] font-medium text-gs-text">
                    {user.full_name}
                  </p>
                  <p className="text-[11px] text-gs-muted">{user.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-gs-accent/20 text-gs-lavender font-medium">
                    {user.role}
                  </span>
                  <button
                    onClick={() => toggleMutation.mutate(user.id)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      user.is_active
                        ? "text-score-high hover:bg-score-high/10"
                        : "text-red-400 hover:bg-red-500/10"
                    }`}
                    title={user.is_active ? "Disable user" : "Enable user"}
                  >
                    {user.is_active ? (
                      <UserCheck size={14} />
                    ) : (
                      <UserX size={14} />
                    )}
                  </button>
                </div>
              </div>
            ))}
            {(!users || users.length === 0) && (
              <p className="text-[12px] text-gs-muted text-center py-4">
                No users yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
