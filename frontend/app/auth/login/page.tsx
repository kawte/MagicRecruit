"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authApi.login(email, password);
      setAuth(res.data);
      // Role-based redirect
      if (res.data.role === "super_admin") {
        router.push("/admin/tenants");
      } else {
        router.push("/dashboard");
      }
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gs-bg flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <svg width="40" height="40" viewBox="0 0 36 36" fill="none">
            <circle cx="14" cy="13" r="9" fill="#2D1B69" />
            <circle cx="14" cy="13" r="5" fill="#0A0814" />
            <path d="M8 18 Q5 26 14 28 Q22 30 22 24 Q22 20 16 20" stroke="#7B72F0" strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d="M16 20 Q24 18 24 24" stroke="#5B5EF4" strokeWidth="3" fill="none" strokeLinecap="round" />
            <polygon points="22,2 23.5,5.5 27,5.5 24.2,7.8 25.2,11.5 22,9.5 18.8,11.5 19.8,7.8 17,5.5 20.5,5.5" fill="#7B72F0" />
          </svg>
          <div>
            <p className="font-display text-[18px] font-bold text-gs-text">Magic Recruit</p>
            <p className="text-[10px] text-gs-lavender">by genniesphere.ai</p>
          </div>
        </div>

        <div className="card">
          <h2 className="font-display text-[18px] font-semibold text-gs-text mb-6">Sign in</h2>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="label">Password</label>
              <input className="input" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2 py-2.5 mt-2">
              {loading ? <Loader2 size={15} className="animate-spin" /> : null}
              {loading ? "Signing in…" : "Sign In"}
            </button>
          </form>
          <p className="text-center text-[11px] text-gs-muted mt-4">
            No account?{" "}
            <a href="/auth/register" className="text-gs-lavender underline">Create workspace</a>
          </p>
        </div>
      </div>
    </div>
  );
}
