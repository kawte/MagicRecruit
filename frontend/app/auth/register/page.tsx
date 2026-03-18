"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { toast } from "sonner";
import { Loader2, CheckCircle } from "lucide-react";
import Link from "next/link";

const FEATURES = [
  "AI-powered resume parsing (₹0.18/resume)",
  "pgvector semantic profile search",
  "Cross-JD scoring — parse once, match all",
  "Employment health score",
  "Outlook & Gmail ingestion",
  "Multitenant — invite your team",
];

export default function RegisterPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    tenant_name: "",
    full_name: "",
    email: "",
    password: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.tenant_name || !form.email || !form.password || !form.full_name) {
      toast.error("All fields are required");
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.register(form);
      setAuth(res.data);
      toast.success("Workspace created!");
      router.push("/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gs-bg flex">
      {/* Left panel */}
      <div className="hidden lg:flex flex-col justify-center w-[420px] shrink-0 px-12 border-r border-gs-border">
        <div className="flex items-center gap-3 mb-10">
          <GsLogo />
          <div>
            <p className="font-display text-[17px] font-bold text-gs-text">Magic Recruit</p>
            <p className="text-[10px] text-gs-lavender">by genniesphere.ai</p>
          </div>
        </div>
        <h2 className="font-display text-[26px] font-bold text-gs-text mb-3 leading-snug">
          AI recruitment,<br />at 92% lower cost.
        </h2>
        <p className="text-[12px] text-gs-muted mb-8 leading-relaxed">
          Parse resumes, score against JDs, and find your best candidates — automatically.
          Powered by pgvector semantic search and configurable AI scoring.
        </p>
        <ul className="space-y-3">
          {FEATURES.map((f) => (
            <li key={f} className="flex items-start gap-2.5 text-[12px] text-gs-muted">
              <CheckCircle size={14} className="text-score-high mt-0.5 shrink-0" />
              {f}
            </li>
          ))}
        </ul>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex items-center justify-center px-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-3 justify-center mb-8">
            <GsLogo />
            <div>
              <p className="font-display text-[16px] font-bold text-gs-text">Magic Recruit</p>
              <p className="text-[10px] text-gs-lavender">by genniesphere.ai</p>
            </div>
          </div>

          <div className="card">
            <h2 className="font-display text-[18px] font-semibold text-gs-text mb-1">Create workspace</h2>
            <p className="text-[11px] text-gs-muted mb-6">Free plan · No credit card required</p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">Company / Workspace Name</label>
                <input
                  className="input"
                  placeholder="Acme Corp"
                  value={form.tenant_name}
                  onChange={(e) => setForm({ ...form, tenant_name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label">Your Name</label>
                <input
                  className="input"
                  placeholder="Priya Sharma"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label">Work Email</label>
                <input
                  className="input"
                  type="email"
                  placeholder="priya@acme.com"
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
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  minLength={8}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full flex items-center justify-center gap-2 py-2.5 mt-2"
              >
                {loading ? <Loader2 size={15} className="animate-spin" /> : null}
                {loading ? "Creating workspace…" : "Create Free Workspace"}
              </button>
            </form>

            <p className="text-center text-[11px] text-gs-muted mt-4">
              Already have an account?{" "}
              <Link href="/auth/login" className="text-gs-lavender underline">Sign in</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function GsLogo() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
      <circle cx="14" cy="13" r="9" fill="#2D1B69" />
      <circle cx="14" cy="13" r="5" fill="#0A0814" />
      <path d="M8 18 Q5 26 14 28 Q22 30 22 24 Q22 20 16 20" stroke="#7B72F0" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M16 20 Q24 18 24 24" stroke="#5B5EF4" strokeWidth="3" fill="none" strokeLinecap="round" />
      <polygon points="22,2 23.5,5.5 27,5.5 24.2,7.8 25.2,11.5 22,9.5 18.8,11.5 19.8,7.8 17,5.5 20.5,5.5" fill="#7B72F0" />
    </svg>
  );
}
