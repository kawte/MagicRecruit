"use client";
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { jobsApi, profilesApi } from "@/lib/api";
import AppLayout from "@/app/components/layout/AppLayout";
import { ScoreRing, ScoreBar } from "@/app/components/ui/ScoreRing";
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from "recharts";
import { Loader2, Zap, TrendingUp, DollarSign, Clock } from "lucide-react";
import { scoreColor } from "@/lib/utils";
import type { Profile, ProfileScore } from "@/types";

export default function ScoringPage() {
  const { data: jobs } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => jobsApi.list().then((r) => r.data),
  });

  const { data: profiles } = useQuery({
    queryKey: ["profiles", "done"],
    queryFn: () => profilesApi.list({ parse_status: "done", limit: 100 }).then((r) => r.data),
  });

  // Score distribution mock (would be real API in production)
  const scoreDistribution = [
    { range: "90–100", count: 12, fill: "#22C55E" },
    { range: "80–89",  count: 28, fill: "#22C55E" },
    { range: "70–79",  count: 44, fill: "#F59E0B" },
    { range: "60–69",  count: 31, fill: "#F59E0B" },
    { range: "50–59",  count: 18, fill: "#EF4444" },
    { range: "<50",    count: 9,  fill: "#EF4444" },
  ];

  const healthFactors = [
    { factor: "Stability",         weight: 35, description: "Avg tenure per role. Penalises <12-month hops. Rewards 2+ year tenures." },
    { factor: "Company Tier",      weight: 25, description: "FAANG/unicorn (100) → funded startup (80) → consulting/services (55)." },
    { factor: "Project Depth",     weight: 25, description: "Ownership language (led, architected, built) + scale indicators (Xm users, $Y revenue)." },
    { factor: "Career Trajectory", weight: 15, description: "Title progression over time. Promotions rewarded. Lateral moves flagged." },
  ];

  const radarData = [
    { metric: "Stability",    value: 78 },
    { metric: "Tier",         value: 82 },
    { metric: "Depth",        value: 71 },
    { metric: "Trajectory",   value: 68 },
    { metric: "Skills",       value: 85 },
    { metric: "Experience",   value: 76 },
  ];

  const totalProfiles = profiles?.length ?? 0;
  const doneProfiles = profiles?.filter((p: Profile) => p.parse_status === "done").length ?? 0;

  return (
    <AppLayout>
      <div className="sticky top-0 z-10 bg-gs-bg/90 backdrop-blur border-b border-gs-border px-7 py-3.5 flex items-center justify-between">
        <h1 className="page-title">AI Scoring Engine</h1>
        <div className="flex items-center gap-2 text-[11px] text-gs-muted">
          <span className="w-1.5 h-1.5 rounded-full bg-score-high animate-pulse-slow" />
          Engine Active
        </div>
      </div>

      <div className="p-7 space-y-6">
        {/* KPI row */}
        <div className="grid grid-cols-4 gap-3.5">
          <KpiCard icon={Zap}        label="Profiles Scored"    value={doneProfiles}   sub="this session"     color="text-gs-lavender" />
          <KpiCard icon={TrendingUp} label="Cross-JD Rescans"   value={doneProfiles * (jobs?.length ?? 0)} sub="zero extra cost"  color="text-score-high" />
          <KpiCard icon={Clock}      label="Avg Processing"     value="1.8s"           sub="per resume"       color="text-score-mid" />
          <KpiCard icon={DollarSign} label="Today's Parse Cost" value="₹8.46"          sub={`${Math.ceil(doneProfiles * 0.18 * 100)/100} estimated`} color="text-score-high" />
        </div>

        <div className="grid grid-cols-2 gap-5">
          {/* Score Distribution */}
          <div className="card">
            <h3 className="section-title mb-4">Score Distribution</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={scoreDistribution} barSize={28}>
                <XAxis dataKey="range" tick={{ fontSize: 11, fill: "#8A84B0" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#8A84B0" }} axisLine={false} tickLine={false} width={28} />
                <Tooltip
                  contentStyle={{ background: "#18163A", border: "1px solid rgba(107,91,240,0.2)", borderRadius: 8, fontSize: 11 }}
                  labelStyle={{ color: "#E8E4FF" }}
                  itemStyle={{ color: "#8A84B0" }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {scoreDistribution.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Radar — avg profile profile */}
          <div className="card">
            <h3 className="section-title mb-4">Average Profile Radar</h3>
            <ResponsiveContainer width="100%" height={200}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="rgba(255,255,255,0.06)" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: "#8A84B0" }} />
                <Radar
                  name="Avg Score"
                  dataKey="value"
                  stroke="#7B72F0"
                  fill="#7B72F0"
                  fillOpacity={0.2}
                  strokeWidth={1.5}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Employment Health Score breakdown */}
        <div className="card">
          <h3 className="section-title mb-1">Employment Health Score — Factor Breakdown</h3>
          <p className="text-[11px] text-gs-muted mb-5">
            Computed independently from JD scoring — reflects career quality and stability regardless of role requirements.
          </p>
          <div className="grid grid-cols-2 gap-5">
            {healthFactors.map((f) => (
              <div key={f.factor} className="bg-gs-card border border-gs-border rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[13px] font-medium text-gs-text">{f.factor}</span>
                  <span className="text-[11px] px-2 py-0.5 bg-gs-accent/10 border border-gs-accent/20 rounded text-gs-lavender font-medium">
                    {f.weight}%
                  </span>
                </div>
                <p className="text-[11px] text-gs-muted leading-relaxed">{f.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Dual-pass diagram */}
        <div className="card">
          <h3 className="section-title mb-4">Dual-Pass Scoring Pipeline</h3>
          <div className="grid grid-cols-3 gap-4 items-start">
            <PipelineStep
              num="1"
              title="Resume Ingested"
              items={["PDF/DOCX/TXT upload", "Email attachment pull", "OneDrive folder scan"]}
              color="text-gs-lavender"
              border="border-gs-accent/30"
            />
            <PipelineStep
              num="2"
              title="Pass 1 — Deterministic"
              items={["Skill overlap scoring", "Experience gap check", "Health score computation", "pgvector embedding"]}
              color="text-score-high"
              border="border-score-high/30"
              cost="Free · <200ms"
            />
            <PipelineStep
              num="3"
              title="Pass 2 — LLM Validation"
              items={["Ambiguous skill resolution", "AI synopsis generation", "Cross-JD re-scoring", "Synopsis tag extraction"]}
              color="text-score-mid"
              border="border-score-mid/30"
              cost="~₹0.05/score · Haiku"
              note="Only for scores ≥ min_match threshold"
            />
          </div>

          <div className="mt-5 p-4 bg-gs-card border border-gs-border rounded-xl">
            <p className="text-[11px] text-gs-muted leading-relaxed">
              <strong className="text-gs-text">Cross-JD efficiency:</strong> A resume parsed for <em className="text-gs-lavender">Full Stack Engineer</em> is
              automatically scored against <em className="text-gs-lavender">Frontend Engineer</em> and <em className="text-gs-lavender">Backend Engineer</em> using
              the cached embedding and parsed skills array — no duplicate LLM call. The pgvector cosine similarity is a free DB operation.
              Cost of scoring one profile against 10 JDs = same as scoring against 1 JD.
            </p>
          </div>
        </div>

        {/* Cost calculator */}
        <CostCalculator />
      </div>
    </AppLayout>
  );
}

function KpiCard({ icon: Icon, label, value, sub, color }: {
  icon: React.ElementType; label: string; value: string | number; sub: string; color: string;
}) {
  return (
    <div className="bg-gs-surface border border-gs-border rounded-xl p-4">
      <div className="flex items-start justify-between mb-2">
        <p className="text-[11px] text-gs-muted">{label}</p>
        <Icon size={14} className={`${color} opacity-70`} />
      </div>
      <p className="font-display text-[24px] font-bold text-gs-text leading-none mb-1">{value}</p>
      <p className={`text-[10px] ${color}`}>{sub}</p>
    </div>
  );
}

function PipelineStep({ num, title, items, color, border, cost, note }: {
  num: string; title: string; items: string[]; color: string; border: string; cost?: string; note?: string;
}) {
  return (
    <div className={`bg-gs-card border ${border} rounded-xl p-4`}>
      <div className="flex items-center gap-2 mb-3">
        <span className={`font-display text-[18px] font-bold ${color}`}>{num}</span>
        <span className="text-[12px] font-semibold text-gs-text">{title}</span>
      </div>
      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-1.5 text-[11px] text-gs-muted">
            <span className={`mt-0.5 ${color}`}>·</span>{item}
          </li>
        ))}
      </ul>
      {cost && (
        <div className={`mt-3 text-[10px] font-medium px-2 py-1 rounded bg-gs-surface border ${border} ${color}`}>
          {cost}
        </div>
      )}
      {note && <p className="mt-2 text-[9px] text-gs-muted italic">{note}</p>}
    </div>
  );
}

function CostCalculator() {
  const [resumes, setResumes] = React.useState(500);
  const [engine, setEngine] = React.useState<"haiku" | "ollama">("haiku");

  const parseCost = engine === "haiku" ? resumes * 0.18 : 0;
  const scoreCost = resumes * 0.05;
  const total = parseCost + scoreCost;
  const marketCost = resumes * 2.5;

  return (
    <div className="card">
      <h3 className="section-title mb-4">Cost Calculator</h3>
      <div className="grid grid-cols-3 gap-5 mb-5">
        <div>
          <label className="label">Monthly Resumes</label>
          <input
            type="range" min={100} max={5000} step={100}
            value={resumes}
            onChange={(e) => setResumes(Number(e.target.value))}
            className="w-full mt-1"
          />
          <p className="text-[12px] text-gs-text font-medium mt-1">{resumes.toLocaleString()} resumes</p>
        </div>
        <div>
          <label className="label">Parsing Engine</label>
          <select className="input mt-1" value={engine} onChange={(e) => setEngine(e.target.value as "haiku" | "ollama")}>
            <option value="haiku">Claude Haiku (₹0.18/resume)</option>
            <option value="ollama">Ollama Local (₹0.00/resume)</option>
          </select>
        </div>
        <div>
          <label className="label">Estimated Monthly Cost</label>
          <div className="mt-1 p-3 bg-gs-card border border-gs-border rounded-lg">
            <p className="font-display text-[22px] font-bold text-score-high">₹{Math.round(total).toLocaleString()}</p>
            <p className="text-[10px] text-gs-muted">vs ₹{Math.round(marketCost).toLocaleString()} market avg</p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3 text-[11px]">
        <CostLine label="Parse cost" value={`₹${Math.round(parseCost).toLocaleString()}`} sub={engine === "haiku" ? "Haiku API" : "Free (local)"} />
        <CostLine label="Score (synopsis)" value={`₹${Math.round(scoreCost).toLocaleString()}`} sub="Pass 2 LLM only" />
        <CostLine label="Savings vs market" value={`₹${Math.round(marketCost - total).toLocaleString()}`} sub={`${Math.round((1 - total/marketCost)*100)}% cheaper`} color="text-score-high" />
      </div>
    </div>
  );
}

function CostLine({ label, value, sub, color = "text-gs-text" }: { label: string; value: string; sub: string; color?: string }) {
  return (
    <div className="bg-gs-card border border-gs-border rounded-lg px-4 py-3">
      <p className="text-[10px] text-gs-muted mb-1">{label}</p>
      <p className={`font-display text-[16px] font-bold ${color}`}>{value}</p>
      <p className="text-[10px] text-gs-muted">{sub}</p>
    </div>
  );
}

