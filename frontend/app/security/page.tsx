"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import AppLayout from "@/app/components/layout/AppLayout";
import { ingestApi } from "@/lib/api";
import { toast } from "sonner";
import { Shield, Mail, Cloud, Lock, Key, CheckCircle, AlertCircle, Loader2 } from "lucide-react";

export default function SecurityPage() {
  const [msConnected, setMsConnected] = useState(false);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [parsingEngine, setParsingEngine] = useState("haiku");
  const [piiMasking, setPiiMasking] = useState(true);
  const [retention, setRetention] = useState("180");

  const connectMs = useMutation({
    mutationFn: () => ingestApi.getMsAuthUrl().then((r) => { window.location.href = r.data.auth_url; }),
    onError: () => toast.error("Failed to get Microsoft auth URL"),
  });

  const connectGoogle = useMutation({
    mutationFn: () => ingestApi.getGoogleAuthUrl().then((r) => { window.location.href = r.data.auth_url; }),
    onError: () => toast.error("Failed to get Google auth URL"),
  });

  return (
    <AppLayout>
      <div className="sticky top-0 z-10 bg-gs-bg/90 backdrop-blur border-b border-gs-border px-7 py-3.5 flex items-center justify-between">
        <h1 className="page-title">Security & Access</h1>
        <button className="btn-primary">Save Config</button>
      </div>

      <div className="p-7 space-y-6">
        {/* Auth status badges */}
        <div className="grid grid-cols-3 gap-3.5">
          <InfoCard icon={Shield} label="Auth Method" value="OAuth 2.0" sub="PKCE + MSAL" />
          <InfoCard icon={Lock} label="Data Encryption" value="AES-256" sub="At rest & in transit" />
          <InfoCard icon={Key} label="Resume Parsing" value="On-Premise" sub="No external API calls" />
        </div>

        {/* Email & Cloud Integrations */}
        <section>
          <h2 className="section-title mb-4">Email & Cloud Integrations</h2>
          <div className="grid grid-cols-2 gap-4">
            <SecurityItem
              icon="📧"
              iconBg="bg-blue-500/15"
              title="Microsoft 365 / Outlook"
              description="Read-only mailbox access via Microsoft Graph API with OAuth 2.0 + MSAL. Scopes limited to Mail.Read. No credentials stored — tokens refreshed per session."
              status={msConnected ? "connected" : "configure"}
              statusLabel={msConnected ? "Connected" : "Connect"}
              onAction={() => connectMs.mutate()}
              loading={connectMs.isPending}
            />
            <SecurityItem
              icon="☁️"
              iconBg="bg-green-500/12"
              title="OneDrive / SharePoint"
              description="Folder-scoped access via Graph API. Only whitelisted folders scanned. Files.Read.Selected scope — no access to other files or user data."
              status={msConnected ? "connected" : "configure"}
              statusLabel={msConnected ? "Connected" : "Connect"}
              onAction={() => connectMs.mutate()}
              loading={connectMs.isPending}
            />
            <SecurityItem
              icon="📬"
              iconBg="bg-amber-500/12"
              title="Gmail / Google Workspace"
              description="OAuth2 with gmail.readonly scope via Google Identity Services. Subject-filter and label rules configurable. Service account supported for org-wide deployment."
              status={googleConnected ? "connected" : "configure"}
              statusLabel={googleConnected ? "Connected" : "Connect"}
              onAction={() => connectGoogle.mutate()}
              loading={connectGoogle.isPending}
            />
            <SecurityItem
              icon="🔐"
              iconBg="bg-gs-accent/15"
              title="Tenant Isolation"
              description="Each tenant's data is stored in isolated PostgreSQL schema partitions with row-level security. No cross-tenant data bleed. Tenant admin controls user roles: Admin, Recruiter, Viewer."
              status="connected"
              statusLabel="Enforced"
            />
          </div>
        </section>

        {/* Parsing Config */}
        <section>
          <h2 className="section-title mb-4">Resume Parsing — Cost & Privacy</h2>
          <div className="card">
            <div className="grid grid-cols-3 gap-5">
              <div>
                <label className="label">Parsing Engine</label>
                <select className="input" value={parsingEngine} onChange={(e) => setParsingEngine(e.target.value)}>
                  <option value="ollama">Local LLM (Ollama/Mistral) — Free</option>
                  <option value="haiku">Claude Haiku API — ₹0.18/resume</option>
                  <option value="spacy">spaCy NER — Free, lower accuracy</option>
                </select>
              </div>
              <div>
                <label className="label">PII Masking</label>
                <select className="input" value={piiMasking ? "on" : "off"} onChange={(e) => setPiiMasking(e.target.value === "on")}>
                  <option value="on">Enabled — Mask before scoring</option>
                  <option value="off">Disabled</option>
                </select>
              </div>
              <div>
                <label className="label">Data Retention Policy</label>
                <select className="input" value={retention} onChange={(e) => setRetention(e.target.value)}>
                  <option value="90">90 days then purge</option>
                  <option value="180">180 days then purge</option>
                  <option value="365">1 year</option>
                  <option value="manual">Manual only</option>
                </select>
              </div>
            </div>

            <div className="mt-5 p-4 bg-gs-card rounded-xl border border-gs-border">
              <p className="text-[11px] font-semibold text-gs-text mb-2">Cost Estimate — {parsingEngine === "ollama" ? "Local Ollama" : parsingEngine === "haiku" ? "Claude Haiku" : "spaCy"}</p>
              <p className="text-[11px] text-gs-muted leading-relaxed">
                {parsingEngine === "ollama"
                  ? "Running Mistral 7B locally via Ollama — ₹0.00/resume. Requires 8GB RAM. Accuracy ~85% vs Claude Haiku."
                  : parsingEngine === "haiku"
                  ? "Claude Haiku API at ~4,000 tokens/resume — approx ₹0.18/resume (₹0.00080/1K tokens). 1,000 resumes ≈ ₹180."
                  : "spaCy NER pipeline — ₹0.00/resume. Best for high volume. Lower accuracy for ambiguous resumes."}
              </p>
            </div>
          </div>
        </section>

        {/* Scoring engine explanation */}
        <section>
          <h2 className="section-title mb-4">AI Scoring — Dual-Pass Validation</h2>
          <div className="card space-y-4">
            <p className="text-[12px] text-gs-muted leading-relaxed">
              The scoring engine uses a <strong className="text-gs-text">dual-pass validation</strong> system.{" "}
              <strong className="text-gs-text">Pass 1</strong> (deterministic) extracts skill overlap, experience gap, and employment health in milliseconds — free.{" "}
              <strong className="text-gs-text">Pass 2</strong> (LLM) validates ambiguous matches and generates the AI synopsis — ~₹0.05/score with Haiku.
            </p>
            <p className="text-[12px] text-gs-muted leading-relaxed">
              A profile parsed for <em className="text-gs-lavender">Full Stack Engineer</em> is automatically re-evaluated against{" "}
              <em className="text-gs-lavender">Frontend</em> and <em className="text-gs-lavender">Backend</em> JDs using cached parse output — <strong className="text-gs-text">zero duplicate parsing cost</strong>.
            </p>
            <div className="flex gap-2.5 flex-wrap pt-1">
              {["Parse once, score many JDs", "Semantic pgvector similarity", "Configurable weights per JD", "Employment health: stability + tenure + company", "Avg cost: ₹0.18/resume"].map((tag) => (
                <span key={tag} className="px-3 py-1.5 text-[10px] rounded-lg bg-gs-accent/10 border border-gs-accent/20 text-gs-lavender font-medium">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}

function InfoCard({ icon: Icon, label, value, sub }: { icon: React.ElementType; label: string; value: string; sub: string }) {
  return (
    <div className="bg-gs-surface border border-gs-border rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon size={14} className="text-gs-accent" />
        <p className="text-[11px] text-gs-muted">{label}</p>
      </div>
      <p className="font-display text-[16px] font-bold text-gs-text">{value}</p>
      <p className="text-[10px] text-score-high mt-0.5">{sub}</p>
    </div>
  );
}

function SecurityItem({ icon, iconBg, title, description, status, statusLabel, onAction, loading }: {
  icon: string; iconBg: string; title: string; description: string;
  status: "connected" | "configure"; statusLabel: string;
  onAction?: () => void; loading?: boolean;
}) {
  return (
    <div className="card flex gap-3">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 ${iconBg}`}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-medium text-gs-text mb-1">{title}</p>
        <p className="text-[11px] text-gs-muted leading-relaxed mb-2">{description}</p>
        {onAction ? (
          <button onClick={onAction} disabled={loading}
            className={`flex items-center gap-1.5 text-[10px] px-3 py-1 rounded-lg font-medium transition-colors ${
              status === "connected"
                ? "bg-score-high/12 text-score-high border border-score-high/30"
                : "bg-score-mid/12 text-score-mid border border-score-mid/30 hover:bg-score-mid/20"
            }`}>
            {loading ? <Loader2 size={10} className="animate-spin" /> : status === "connected" ? <CheckCircle size={10} /> : <AlertCircle size={10} />}
            {statusLabel}
          </button>
        ) : (
          <span className={`inline-flex items-center gap-1.5 text-[10px] px-3 py-1 rounded-lg font-medium ${
            status === "connected"
              ? "bg-score-high/12 text-score-high border border-score-high/30"
              : "bg-score-mid/12 text-score-mid border border-score-mid/30"
          }`}>
            {status === "connected" ? <CheckCircle size={10} /> : <AlertCircle size={10} />}
            {statusLabel}
          </span>
        )}
      </div>
    </div>
  );
}
