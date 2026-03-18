"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { jobsApi } from "@/lib/api";
import AppLayout from "@/app/components/layout/AppLayout";
import { toast } from "sonner";
import { Loader2, X, Plus } from "lucide-react";
import type { JobCreatePayload } from "@/types";

const schema = z.object({
  title:                z.string().min(2, "Title required"),
  department:           z.string().optional(),
  description:          z.string().min(20, "Description too short"),
  work_mode:            z.enum(["remote", "hybrid", "onsite"]),
  location:             z.string().optional(),
  salary_min:           z.coerce.number().optional(),
  salary_max:           z.coerce.number().optional(),
  min_experience_years: z.coerce.number().min(0).max(30),
  start_date:           z.string().optional(),
  end_date:             z.string().optional(),
  required_skills:      z.array(z.string()).min(1, "Add at least one skill"),
  nice_to_have_skills:  z.array(z.string()),
  weight_skills:        z.coerce.number().min(0).max(100),
  weight_experience:    z.coerce.number().min(0).max(100),
  weight_health:        z.coerce.number().min(0).max(100),
  min_match_score:      z.coerce.number().min(0).max(100),
  cross_jd_rescan:      z.boolean(),
}).refine(
  (d) => d.weight_skills + d.weight_experience + d.weight_health === 100,
  { message: "Scoring weights must sum to 100", path: ["weight_skills"] }
);

type FormData = z.infer<typeof schema>;

export default function NewJobPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [skillInput, setSkillInput] = useState("");
  const [niceInput, setNiceInput] = useState("");

  const { register, handleSubmit, watch, setValue, control, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      work_mode: "remote",
      min_experience_years: 3,
      required_skills: [],
      nice_to_have_skills: [],
      weight_skills: 40,
      weight_experience: 30,
      weight_health: 30,
      min_match_score: 60,
      cross_jd_rescan: true,
    },
  });

  const mutation = useMutation({
    mutationFn: (data: JobCreatePayload) => jobsApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Job description created");
      router.push("/jobs");
    },
    onError: (err: any) => toast.error(err.response?.data?.detail || "Failed to create JD"),
  });

  const skills = watch("required_skills");
  const niceSkills = watch("nice_to_have_skills");

  const addSkill = (field: "required_skills" | "nice_to_have_skills", input: string, setInput: (s: string) => void) => {
    const val = input.trim().toLowerCase();
    if (!val) return;
    const current = watch(field);
    if (!current.includes(val)) setValue(field, [...current, val]);
    setInput("");
  };

  const removeSkill = (field: "required_skills" | "nice_to_have_skills", s: string) =>
    setValue(field, watch(field).filter((x) => x !== s));

  const onSubmit = (data: FormData) => mutation.mutate(data as JobCreatePayload);

  return (
    <AppLayout>
      <div className="sticky top-0 z-10 bg-gs-bg/90 backdrop-blur border-b border-gs-border px-7 py-3.5 flex items-center justify-between">
        <h1 className="page-title">Create Job Description</h1>
        <div className="flex gap-2">
          <button onClick={() => router.back()} className="btn-outline">Cancel</button>
          <button onClick={handleSubmit(onSubmit)} disabled={mutation.isPending} className="btn-primary flex items-center gap-2">
            {mutation.isPending && <Loader2 size={14} className="animate-spin" />}
            Save & Activate
          </button>
        </div>
      </div>

      <div className="p-7 max-w-3xl space-y-5">
        {/* Basic */}
        <Section title="Basic Information">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Job Title *" error={errors.title?.message}>
              <input className="input" placeholder="e.g. Senior Full Stack Engineer" {...register("title")} />
            </Field>
            <Field label="Department">
              <input className="input" placeholder="Engineering" {...register("department")} />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-4 mt-4">
            <Field label="Start Date">
              <input className="input" type="date" {...register("start_date")} />
            </Field>
            <Field label="Close Date">
              <input className="input" type="date" {...register("end_date")} />
            </Field>
            <Field label="Work Mode">
              <select className="input" {...register("work_mode")}>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">On-site</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-4 mt-4">
            <Field label="Min Experience (Years)">
              <input className="input" type="number" min={0} {...register("min_experience_years")} />
            </Field>
            <Field label="Salary Min (₹)">
              <input className="input" type="number" placeholder="1800000" {...register("salary_min")} />
            </Field>
            <Field label="Salary Max (₹)">
              <input className="input" type="number" placeholder="2800000" {...register("salary_max")} />
            </Field>
          </div>
          <Field label="Job Description *" error={errors.description?.message} className="mt-4">
            <textarea className="input min-h-[100px]" placeholder="Describe the role, responsibilities, and expectations…" {...register("description")} />
          </Field>
        </Section>

        {/* Skills */}
        <Section title="Skills & Requirements">
          <Field label="Required Skills *" error={errors.required_skills?.message}>
            <div className="flex gap-2 mb-2">
              <input
                className="input flex-1"
                placeholder="Type a skill and press Enter"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill("required_skills", skillInput, setSkillInput); } }}
              />
              <button type="button" onClick={() => addSkill("required_skills", skillInput, setSkillInput)} className="btn-outline px-3">
                <Plus size={14} />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {skills.map((s) => (
                <span key={s} className="skill-chip flex items-center gap-1">
                  {s}
                  <button onClick={() => removeSkill("required_skills", s)}><X size={9} /></button>
                </span>
              ))}
            </div>
          </Field>

          <Field label="Good-to-Have Skills" className="mt-4">
            <div className="flex gap-2 mb-2">
              <input
                className="input flex-1"
                placeholder="Optional skills…"
                value={niceInput}
                onChange={(e) => setNiceInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill("nice_to_have_skills", niceInput, setNiceInput); } }}
              />
              <button type="button" onClick={() => addSkill("nice_to_have_skills", niceInput, setNiceInput)} className="btn-outline px-3">
                <Plus size={14} />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {niceSkills.map((s) => (
                <span key={s} className="skill-chip flex items-center gap-1 opacity-70">
                  {s}
                  <button onClick={() => removeSkill("nice_to_have_skills", s)}><X size={9} /></button>
                </span>
              ))}
            </div>
          </Field>
        </Section>

        {/* Scoring Config */}
        <Section title="AI Scoring Configuration">
          <div className="grid grid-cols-3 gap-4">
            <Field label="Skills Weight %" error={(errors as any).weight_skills?.message}>
              <input className="input" type="number" min={0} max={100} {...register("weight_skills")} />
            </Field>
            <Field label="Experience Weight %">
              <input className="input" type="number" min={0} max={100} {...register("weight_experience")} />
            </Field>
            <Field label="Health Score Weight %">
              <input className="input" type="number" min={0} max={100} {...register("weight_health")} />
            </Field>
          </div>
          <p className="text-[10px] text-gs-muted mt-1.5">Must sum to 100. Currently: {(watch("weight_skills") || 0) + (watch("weight_experience") || 0) + (watch("weight_health") || 0)}</p>
          <div className="grid grid-cols-2 gap-4 mt-4">
            <Field label="Minimum Match Score to Display">
              <input className="input" type="number" min={0} max={100} {...register("min_match_score")} />
            </Field>
            <Field label="Cross-JD Re-scan">
              <select className="input" {...register("cross_jd_rescan", { setValueAs: (v) => v === "true" || v === true })}>
                <option value="true">Enabled — auto-scan all JDs</option>
                <option value="false">Disabled</option>
              </select>
            </Field>
          </div>
        </Section>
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

function Field({ label, error, children, className }: {
  label: string; error?: string; children: React.ReactNode; className?: string;
}) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      {children}
      {error && <p className="text-[10px] text-score-low mt-1">{error}</p>}
    </div>
  );
}
