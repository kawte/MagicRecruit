"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { toast } from "sonner";
import { Loader2, Shield } from "lucide-react";

export default function SuperAdminSetupPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name || !form.email || !form.password) {
      toast.error("All fields are required");
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.bootstrapSuperAdmin(form);
      setAuth(res.data);
      toast.success("Super Admin created! Redirecting...");
      router.push("/admin/tenants");
    } catch (err: any) {
      toast.error(
        err.response?.data?.detail || "Failed to create super admin"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gs-bg flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Header */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center">
            <Shield size={20} className="text-red-400" />
          </div>
          <div>
            <p className="font-display text-[18px] font-bold text-gs-text">
              Magic Recruit
            </p>
            <p className="text-[10px] text-red-400 font-semibold uppercase">
              Platform Setup
            </p>
          </div>
        </div>

        <div className="card">
          <h2 className="font-display text-[18px] font-semibold text-gs-text mb-1">
            Create Super Admin
          </h2>
          <p className="text-[11px] text-gs-muted mb-6">
            One-time setup. This account manages all tenants on the platform.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Full Name</label>
              <input
                className="input"
                placeholder="Platform Administrator"
                value={form.full_name}
                onChange={(e) =>
                  setForm({ ...form, full_name: e.target.value })
                }
                required
              />
            </div>
            <div>
              <label className="label">Email</label>
              <input
                className="input"
                type="email"
                placeholder="admin@magicrecruit.ai"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label">Password</label>
              <input
                className="input"
                type="password"
                placeholder="Min. 8 characters"
                value={form.password}
                onChange={(e) =>
                  setForm({ ...form, password: e.target.value })
                }
                minLength={8}
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 py-2.5 mt-2"
            >
              {loading && <Loader2 size={15} className="animate-spin" />}
              {loading ? "Creating..." : "Create Super Admin"}
            </button>
          </form>

          <p className="text-center text-[11px] text-gs-muted mt-4">
            Already set up?{" "}
            <a href="/auth/login" className="text-gs-lavender underline">
              Sign in
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
