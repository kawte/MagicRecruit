export type JobStatus = "draft" | "active" | "paused" | "closed";
export type WorkMode  = "remote" | "hybrid" | "onsite";
export type ParseStatus = "pending" | "processing" | "done" | "failed";
export type IngestSource = "upload" | "email" | "onedrive" | "gdrive" | "manual";
export type UserRole = "super_admin" | "admin" | "recruiter" | "viewer";
export type TenantPlan = "free" | "pro" | "enterprise";

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  logo_url?: string;
  plan: TenantPlan;
  is_active: boolean;
  user_count: number;
  created_at: string;
}

export interface TenantUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface Job {
  id: string;
  title: string;
  department?: string;
  description?: string;
  status: JobStatus;
  work_mode: WorkMode;
  location?: string;
  salary_min?: number;
  salary_max?: number;
  min_experience_years: number;
  start_date?: string;
  end_date?: string;
  required_skills: string[];
  nice_to_have_skills: string[];
  weight_skills: number;
  weight_experience: number;
  weight_health: number;
  min_match_score: number;
  cross_jd_rescan: boolean;
  match_count: number;
  created_at?: string;
}

export interface EmploymentRole {
  company: string;
  title: string;
  start?: string;
  end?: string;
  description?: string;
  is_current?: boolean;
  tenure_months: number;
  company_tier: "tier1" | "tier2" | "tier3";
}

export interface HealthBreakdown {
  stability: number;
  company_tier: number;
  project_depth: number;
  trajectory: number;
}

export interface Profile {
  id: string;
  full_name: string;
  email?: string;
  phone?: string;
  location?: string;
  current_title?: string;
  current_company?: string;
  total_experience_months: number;
  skills: string[];
  employment_history: EmploymentRole[];
  education: Array<{ degree: string; institution: string; year?: number }>;
  projects: Array<{ name: string; description: string; tech_stack: string[] }>;
  certifications: string[];
  health_score?: number;
  health_breakdown?: HealthBreakdown;
  notice_period_days?: number;
  parse_status: ParseStatus;
  ingest_source: IngestSource;
  file_name?: string;
  created_at: string;
}

export interface SynopsisTag {
  label: string;
  type: "strength" | "concern" | "neutral";
}

export interface ProfileScore {
  id: string;
  profile_id: string;
  job_id: string;
  total_score: number;
  skills_score: number;
  experience_score: number;
  health_score: number;
  semantic_score: number;
  matched_skills: string[];
  missing_skills: string[];
  partial_skills: string[];
  synopsis?: string;
  synopsis_tags?: SynopsisTag[];
  scored_at: string;
}

export interface JobCreatePayload {
  title: string;
  department?: string;
  description: string;
  work_mode: WorkMode;
  location?: string;
  salary_min?: number;
  salary_max?: number;
  min_experience_years: number;
  start_date?: string;
  end_date?: string;
  required_skills: string[];
  nice_to_have_skills: string[];
  weight_skills: number;
  weight_experience: number;
  weight_health: number;
  min_match_score: number;
  cross_jd_rescan: boolean;
}
