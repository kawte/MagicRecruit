"use client";
import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/lib/api";
import AdminLayout from "@/app/components/layout/AdminLayout";
import Link from "next/link";
import { Loader2, Building2, Users, Plus } from "lucide-react";
import { format } from "date-fns";
import type { Tenant } from "@/types";

export default function TenantsPage() {
  const { data: tenants, isLoading } = useQuery({
    queryKey: ["admin-tenants"],
    queryFn: () => adminApi.listTenants().then((r) => r.data),
  });

  return (
    <AdminLayout>
      <div className="sticky top-0 z-10 bg-gs-bg/90 backdrop-blur border-b border-gs-border px-7 py-3.5 flex items-center justify-between">
        <h1 className="page-title">Tenants</h1>
        <Link href="/admin/tenants/new" className="btn-primary flex items-center gap-2">
          <Plus size={14} />
          Create Tenant
        </Link>
      </div>

      <div className="p-7">
        {isLoading ? (
          <div className="flex items-center gap-2 text-gs-muted text-sm">
            <Loader2 size={15} className="animate-spin" />
            Loading tenants...
          </div>
        ) : (
          <div className="space-y-3">
            {(tenants ?? []).map((tenant: Tenant) => (
              <Link
                key={tenant.id}
                href={`/admin/tenants/${tenant.id}`}
                className="card flex items-center gap-4 hover:border-gs-lavender/40 transition-colors"
              >
                {/* Logo */}
                <div className="w-10 h-10 rounded-lg bg-gs-accent/20 flex items-center justify-center shrink-0 overflow-hidden">
                  {tenant.logo_url ? (
                    <img
                      src={`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}${tenant.logo_url}`}
                      alt={tenant.name}
                      className="w-full h-full object-cover rounded-lg"
                    />
                  ) : (
                    <Building2 size={18} className="text-gs-lavender" />
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-[14px] font-semibold text-gs-text">
                      {tenant.name}
                    </h3>
                    <span
                      className={`text-[9px] px-2 py-0.5 rounded-full font-medium ${
                        tenant.is_active
                          ? "bg-score-high/20 text-score-high"
                          : "bg-red-500/20 text-red-400"
                      }`}
                    >
                      {tenant.is_active ? "Active" : "Disabled"}
                    </span>
                    <span className="text-[9px] px-2 py-0.5 rounded-full bg-gs-accent/20 text-gs-lavender font-medium uppercase">
                      {tenant.plan}
                    </span>
                  </div>
                  <p className="text-[11px] text-gs-muted mt-0.5">
                    {tenant.slug} · Created{" "}
                    {format(new Date(tenant.created_at), "MMM d, yyyy")}
                  </p>
                </div>

                {/* User count */}
                <div className="flex items-center gap-1.5 text-gs-muted">
                  <Users size={13} />
                  <span className="text-[12px] font-medium">{tenant.user_count}</span>
                </div>
              </Link>
            ))}

            {(!tenants || tenants.length === 0) && (
              <div className="card text-center text-gs-muted text-sm py-14">
                No tenants yet.{" "}
                <Link
                  href="/admin/tenants/new"
                  className="text-gs-lavender underline"
                >
                  Create the first tenant
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
