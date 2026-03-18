"use client";
import { useState } from "react";
import AppLayout from "@/app/components/layout/AppLayout";
import { toast } from "sonner";
import { User, Users, Key, Building2, Bell, Palette, Copy, RefreshCw, Plus, Trash2 } from "lucide-react";

const MOCK_USERS = [
  { id: "1", name: "Priya Sharma",  email: "priya@acme.com",  role: "admin",     added: "Jan 2025" },
  { id: "2", name: "Rahul Mehta",  email: "rahul@acme.com",  role: "recruiter", added: "Feb 2025" },
  { id: "3", name: "Sara Iyer",    email: "sara@acme.com",   role: "viewer",    added: "Mar 2025" },
];

const ROLE_COLORS: Record<string, string> = {
  admin:     "bg-gs-accent/15 text-gs-lavender border-gs-accent/25",
  recruiter: "bg-score-high/12 text-score-high border-score-high/25",
  viewer:    "bg-gs-muted/10 text-gs-muted border-gs-muted/20",
};

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<"workspace" | "users" | "api" | "notifications">("workspace");
  const [tenantName, setTenantName] = useState("Acme Corp");
  const [tenantSlug, setTenantSlug] = useState("acme");

  const tabs = [
    { id: "workspace",     label: "Workspace",     icon: Building2 },
    { id: "users",         label: "Users & Roles",  icon: Users },
    { id: "api",           label: "API Keys",       icon: Key },
    { id: "notifications", label: "Notifications",  icon: Bell },
  ] as const;

  return (
    <AppLayout>
      <div className="sticky top-0 z-10 bg-gs-bg/90 backdrop-blur border-b border-gs-border px-7 py-3.5 flex items-center justify-between">
        <h1 className="page-title">Settings</h1>
        <button className="btn-primary" onClick={() => toast.success("Settings saved")}>Save Changes</button>
      </div>

      <div className="p-7 flex gap-6">
        {/* Sidebar Tabs */}
        <div className="w-44 shrink-0 space-y-0.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] transition-colors text-left ${
                  activeTab === tab.id
                    ? "bg-gs-accent/20 text-gs-lavender"
                    : "text-gs-muted hover:text-gs-text hover:bg-gs-surface"
                }`}
              >
                <Icon size={13} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 max-w-2xl space-y-5">

          {activeTab === "workspace" && (
            <>
              <Section title="Workspace Identity">
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Company Name">
                    <input className="input" value={tenantName} onChange={(e) => setTenantName(e.target.value)} />
                  </Field>
                  <Field label="Workspace Slug">
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-gs-muted">app.mr/</span>
                      <input className="input pl-14" value={tenantSlug} onChange={(e) => setTenantSlug(e.target.value)} />
                    </div>
                  </Field>
                </div>
              </Section>

              <Section title="Plan & Usage">
                <div className="grid grid-cols-3 gap-3">
                  <UsageStat label="Plan" value="Pro" />
                  <UsageStat label="Profiles" value="847 / ∞" />
                  <UsageStat label="Active JDs" value="12 / 50" />
                </div>
                <div className="mt-4 p-4 bg-gs-accent/8 border border-gs-accent/20 rounded-xl">
                  <p className="text-[12px] text-gs-lavender font-medium mb-1">Pro Plan</p>
                  <p className="text-[11px] text-gs-muted">Unlimited profiles · 50 active JDs · 5 users · Priority support</p>
                </div>
              </Section>

              <Section title="Scoring Defaults">
                <div className="grid grid-cols-3 gap-4">
                  <Field label="Default Skills Weight %">
                    <input className="input" type="number" defaultValue={40} min={0} max={100} />
                  </Field>
                  <Field label="Default Experience Weight %">
                    <input className="input" type="number" defaultValue={30} min={0} max={100} />
                  </Field>
                  <Field label="Default Health Weight %">
                    <input className="input" type="number" defaultValue={30} min={0} max={100} />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <Field label="Default Min Match Score">
                    <input className="input" type="number" defaultValue={60} min={0} max={100} />
                  </Field>
                  <Field label="Cross-JD Rescan Default">
                    <select className="input">
                      <option value="true">Enabled for all new JDs</option>
                      <option value="false">Disabled by default</option>
                    </select>
                  </Field>
                </div>
              </Section>
            </>
          )}

          {activeTab === "users" && (
            <>
              <Section title="Team Members">
                <div className="space-y-2 mb-4">
                  {MOCK_USERS.map((user) => (
                    <div key={user.id} className="flex items-center gap-3 bg-gs-card border border-gs-border rounded-lg px-4 py-3">
                      <div className="w-8 h-8 rounded-full bg-gs-accent/20 flex items-center justify-center text-[11px] font-bold text-gs-lavender font-display">
                        {user.name.split(" ").map((n) => n[0]).join("")}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-medium text-gs-text">{user.name}</p>
                        <p className="text-[10px] text-gs-muted">{user.email}</p>
                      </div>
                      <span className={`text-[9px] px-2 py-0.5 rounded-full font-semibold border ${ROLE_COLORS[user.role]}`}>
                        {user.role}
                      </span>
                      <select className="input w-28 text-[11px] py-1">
                        <option value="admin">Admin</option>
                        <option value="recruiter">Recruiter</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button className="text-gs-muted hover:text-score-low transition-colors">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  className="btn-outline flex items-center gap-2 text-[12px]"
                  onClick={() => toast.info("Invite flow — integrate with your email provider")}
                >
                  <Plus size={13} />
                  Invite Team Member
                </button>
              </Section>

              <Section title="Role Permissions">
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="border-b border-gs-border">
                        <th className="text-left text-gs-muted font-medium pb-2 pr-4">Permission</th>
                        <th className="text-center text-gs-muted font-medium pb-2 px-3">Admin</th>
                        <th className="text-center text-gs-muted font-medium pb-2 px-3">Recruiter</th>
                        <th className="text-center text-gs-muted font-medium pb-2 px-3">Viewer</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gs-border/50">
                      {[
                        ["Create / edit JDs",       true,  true,  false],
                        ["Upload resumes",           true,  true,  false],
                        ["View profiles & scores",   true,  true,  true],
                        ["Trigger email ingest",     true,  true,  false],
                        ["Manage users",             true,  false, false],
                        ["Edit scoring weights",     true,  true,  false],
                        ["View API keys",            true,  false, false],
                        ["Delete profiles",          true,  false, false],
                      ].map(([perm, admin, rec, viewer]) => (
                        <tr key={String(perm)}>
                          <td className="py-2 pr-4 text-gs-text">{String(perm)}</td>
                          {[admin, rec, viewer].map((allowed, i) => (
                            <td key={i} className="text-center py-2 px-3">
                              <span className={allowed ? "text-score-high" : "text-gs-muted/30"}>
                                {allowed ? "✓" : "×"}
                              </span>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            </>
          )}

          {activeTab === "api" && (
            <>
              <Section title="API Keys">
                <p className="text-[11px] text-gs-muted mb-4 leading-relaxed">
                  Use these keys to integrate Magic Recruit into your ATS, HR tools, or internal scripts.
                  Keys are scoped per tenant and inherit the creating user's permissions.
                </p>
                <div className="space-y-3">
                  <ApiKeyRow label="Production Key" keyVal="mr_live_Ks8xPq2mR4nTvL7yW9aFjH0cG" created="Jan 15, 2025" />
                  <ApiKeyRow label="Development Key" keyVal="mr_test_3dNqL0xPR8mKvH7wT2aYcF5gJ" created="Feb 1, 2025" />
                </div>
                <button
                  className="btn-outline flex items-center gap-2 text-[12px] mt-4"
                  onClick={() => toast.success("New API key generated")}
                >
                  <Plus size={13} />
                  Generate New Key
                </button>
              </Section>

              <Section title="Webhook Endpoints">
                <p className="text-[11px] text-gs-muted mb-4">
                  Receive real-time events when profiles are parsed or scored.
                </p>
                <Field label="Webhook URL">
                  <input className="input" placeholder="https://your-app.com/webhooks/magic-recruit" />
                </Field>
                <div className="flex flex-wrap gap-2 mt-3">
                  {["profile.parsed", "profile.scored", "job.match_threshold_crossed"].map((event) => (
                    <label key={event} className="flex items-center gap-1.5 text-[11px] text-gs-muted cursor-pointer">
                      <input type="checkbox" defaultChecked className="accent-gs-accent" />
                      {event}
                    </label>
                  ))}
                </div>
              </Section>
            </>
          )}

          {activeTab === "notifications" && (
            <Section title="Notification Preferences">
              <div className="space-y-3">
                {[
                  { label: "New high-score profile match", sub: "Alert when a profile scores ≥ 85 on any active JD", defaultOn: true },
                  { label: "Parse failures",               sub: "Notify when a resume fails to parse",               defaultOn: true },
                  { label: "Email ingest completed",       sub: "Summary after email inbox scan completes",          defaultOn: false },
                  { label: "JD closing soon",              sub: "3 days before end_date of an active JD",            defaultOn: true },
                  { label: "Weekly digest",                sub: "Summary of new profiles and top matches",           defaultOn: false },
                ].map((item) => (
                  <div key={item.label} className="flex items-start justify-between gap-4 p-4 bg-gs-card border border-gs-border rounded-xl">
                    <div>
                      <p className="text-[12px] font-medium text-gs-text">{item.label}</p>
                      <p className="text-[10px] text-gs-muted mt-0.5">{item.sub}</p>
                    </div>
                    <input type="checkbox" defaultChecked={item.defaultOn} className="mt-1 accent-gs-accent w-4 h-4" />
                  </div>
                ))}
              </div>
            </Section>
          )}

        </div>
      </div>
    </AppLayout>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card">
      <h3 className="font-display text-[13px] font-semibold text-gs-lavender mb-4">{title}</h3>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

function UsageStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-gs-card border border-gs-border rounded-xl p-3 text-center">
      <p className="text-[10px] text-gs-muted mb-1">{label}</p>
      <p className="font-display text-[16px] font-bold text-gs-text">{value}</p>
    </div>
  );
}

function ApiKeyRow({ label, keyVal, created }: { label: string; keyVal: string; created: string }) {
  const masked = keyVal.slice(0, 12) + "••••••••••••••••";
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex items-center gap-3 bg-gs-card border border-gs-border rounded-lg px-4 py-3">
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-medium text-gs-text">{label}</p>
        <p className="text-[10px] font-mono text-gs-muted mt-0.5 truncate">
          {visible ? keyVal : masked}
        </p>
        <p className="text-[9px] text-gs-muted/60 mt-0.5">Created {created}</p>
      </div>
      <button onClick={() => setVisible(!visible)} className="text-gs-muted hover:text-gs-text transition-colors text-[10px]">
        {visible ? "Hide" : "Show"}
      </button>
      <button
        onClick={() => { navigator.clipboard.writeText(keyVal); toast.success("Copied to clipboard"); }}
        className="text-gs-muted hover:text-gs-text transition-colors"
      >
        <Copy size={13} />
      </button>
      <button className="text-gs-muted hover:text-score-mid transition-colors">
        <RefreshCw size={13} />
      </button>
    </div>
  );
}
