"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/auth-store";
import {
  LayoutDashboard, FileText, Users, Star, Shield, Settings,
  LogOut, Building2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/app/components/ui/ThemeToggle";

const navItems = [
  { href: "/dashboard",  label: "Dashboard",         icon: LayoutDashboard },
  { href: "/jobs",        label: "Job Descriptions",  icon: FileText },
  { href: "/profiles",   label: "Profiles",           icon: Users },
  { href: "/scoring",    label: "AI Scoring",         icon: Star },
  { href: "/security",   label: "Security & Access",  icon: Shield },
  { href: "/settings",   label: "Settings",           icon: Settings },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { clearAuth, role, tenantName, tenantLogo } = useAuthStore();
  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  const handleLogout = () => { clearAuth(); router.push("/auth/login"); };

  return (
    <div className="flex h-screen bg-gs-bg overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[220px] flex-shrink-0 bg-gs-surface border-r border-gs-border flex flex-col py-5">
        {/* Logo */}
        <div className="px-5 pb-5 border-b border-gs-border mb-5">
          <div className="flex items-center gap-2.5">
            <GsLogo />
            <div>
              <div className="font-display text-[13px] font-bold text-gs-text leading-tight">Magic Recruit</div>
              <div className="text-[9px] text-gs-lavender tracking-wide">by genniesphere.ai</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 space-y-0.5">
          <p className="text-[9px] uppercase tracking-widest text-gs-muted px-2 mb-2">Main</p>
          {navItems.slice(0, 4).map((item) => (
            <NavItem key={item.href} item={item} active={pathname.startsWith(item.href)} />
          ))}
          <p className="text-[9px] uppercase tracking-widest text-gs-muted px-2 mt-4 mb-2">Config</p>
          {navItems.slice(4).map((item) => (
            <NavItem key={item.href} item={item} active={pathname.startsWith(item.href)} />
          ))}
        </nav>

        {/* Tenant + Logout */}
        <div className="px-3 mt-4">
          <div className="bg-gs-accent/10 border border-gs-border rounded-xl p-3 mb-3 flex items-center gap-2.5">
            {tenantLogo ? (
              <img
                src={`${apiBase}${tenantLogo}`}
                alt={tenantName || ""}
                className="w-7 h-7 rounded-md object-cover shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-md bg-gs-accent/20 flex items-center justify-center shrink-0">
                <Building2 size={14} className="text-gs-lavender" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-gs-text truncate">
                {tenantName || "My Workspace"}
              </p>
              <p className="text-[10px] text-gs-muted mt-0.5">{role}</p>
            </div>
          </div>
          <ThemeToggle />
          <button onClick={handleLogout}
            className="nav-item text-gs-muted hover:text-red-400 w-full">
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}

function NavItem({ item, active }: { item: typeof navItems[0]; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} className={cn("nav-item", active && "active")}>
      <Icon size={15} className="opacity-80" />
      {item.label}
    </Link>
  );
}

function GsLogo() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none">
      <circle cx="14" cy="13" r="9" fill="#2D1B69" />
      <circle cx="14" cy="13" r="5" fill="rgb(var(--gs-bg))" />
      <path d="M8 18 Q5 26 14 28 Q22 30 22 24 Q22 20 16 20"
            stroke="#7B72F0" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M16 20 Q24 18 24 24" stroke="#5B5EF4" strokeWidth="3" fill="none" strokeLinecap="round" />
      <polygon points="22,2 23.5,5.5 27,5.5 24.2,7.8 25.2,11.5 22,9.5 18.8,11.5 19.8,7.8 17,5.5 20.5,5.5"
               fill="#7B72F0" />
    </svg>
  );
}
