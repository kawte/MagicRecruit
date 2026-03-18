"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/lib/api";
import AdminLayout from "@/app/components/layout/AdminLayout";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function NewTenantPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    name: "",
    plan: "free" as "free" | "pro" | "enterprise",
    admin_email: "",
    admin_password: "",
    admin_full_name: "",
  });

  const mutation = useMutation({
    mutationFn: () => adminApi.createTenant(form),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin-tenants"] });
      toast.success("Tenant created successfully");
      router.push(`/admin/tenants/${res.data.id}`);
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.detail || "Failed to create tenant"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.admin_email || !form.admin_password || !form.admin_full_name) {
      toast.error("All fields are required");
      return;
    }
    mutation.mutate();
  };

  return (
    <AdminLayout>
      <div className="sticky top-0 z-10 bg-gs-bg/90 backdrop-blur border-b border-gs-border px-7 py-3.5 flex items-center justify-between">
        <h1 className="page-title">Create Tenant</h1>
        <div className="flex gap-2">
          <button onClick={() => router.back()} className="btn-outline">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={mutation.isPending}
            className="btn-primary flex items-center gap-2"
          >
            {mutation.isPending && (
              <Loader2 size={14} className="animate-spin" />
            )}
            Create Tenant
          </button>
        </div>
      </div>

      <div className="p-7 max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Company Info */}
          <div className="card">
            <h3 className="font-display text-[13px] font-semibold text-gs-lavender mb-4">
              Company Information
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Company Name *</label>
                <input
                  className="input"
                  placeholder="Acme Corp"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label">Plan</label>
                <select
                  className="input"
                  value={form.plan}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      plan: e.target.value as "free" | "pro" | "enterprise",
                    })
                  }
                >
                  <option value="free">Free</option>
                  <option value="pro">Pro</option>
                  <option value="enterprise">Enterprise</option>
                </select>
              </div>
            </div>
          </div>

          {/* Admin User */}
          <div className="card">
            <h3 className="font-display text-[13px] font-semibold text-gs-lavender mb-4">
              Tenant Admin Account
            </h3>
            <p className="text-[11px] text-gs-muted mb-4">
              This user will be the admin of the tenant and can manage their own
              team.
            </p>
            <div className="space-y-4">
              <div>
                <label className="label">Admin Full Name *</label>
                <input
                  className="input"
                  placeholder="John Doe"
                  value={form.admin_full_name}
                  onChange={(e) =>
                    setForm({ ...form, admin_full_name: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <label className="label">Admin Email *</label>
                <input
                  className="input"
                  type="email"
                  placeholder="admin@acme.com"
                  value={form.admin_email}
                  onChange={(e) =>
                    setForm({ ...form, admin_email: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <label className="label">Admin Password *</label>
                <input
                  className="input"
                  type="password"
                  placeholder="Min. 8 characters"
                  value={form.admin_password}
                  onChange={(e) =>
                    setForm({ ...form, admin_password: e.target.value })
                  }
                  minLength={8}
                  required
                />
              </div>
            </div>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
}
