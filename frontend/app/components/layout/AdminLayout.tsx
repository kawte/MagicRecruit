"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/auth-store";
import { Building2, Users, LogOut, Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/app/components/ui/ThemeToggle";

const navItems = [
  { href: "/admin/tenants", label: "Tenants", icon: Building2 },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { clearAuth } = useAuthStore();

  const handleLogout = () => {
    clearAuth();
    router.push("/auth/login");
  };

  return (
    <div className="flex h-screen bg-gs-bg overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[220px] flex-shrink-0 bg-gs-surface border-r border-gs-border flex flex-col py-5">
        {/* Logo */}
        <div className="px-5 pb-5 border-b border-gs-border mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-[34px] h-[34px] rounded-lg bg-gs-accent/20 flex items-center justify-center">
              <Shield size={18} className="text-gs-lavender" />
            </div>
            <div>
              <div className="font-display text-[13px] font-bold text-gs-text leading-tight">
                Magic Recruit
              </div>
              <div className="text-[9px] text-red-400 font-semibold tracking-wide uppercase">
                Super Admin
              </div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 space-y-0.5">
          <p className="text-[9px] uppercase tracking-widest text-gs-muted px-2 mb-2">
            Management
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn("nav-item", active && "active")}
              >
                <Icon size={15} className="opacity-80" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="px-3 mt-4">
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 mb-3">
            <p className="text-[12px] font-medium text-gs-text">Platform Admin</p>
            <p className="text-[10px] text-red-400 mt-0.5">super_admin</p>
          </div>
          <ThemeToggle />
          <button
            onClick={handleLogout}
            className="nav-item text-gs-muted hover:text-red-400 w-full"
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
