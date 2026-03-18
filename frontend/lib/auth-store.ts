import { create } from "zustand";
import { persist } from "zustand/middleware";
import Cookies from "js-cookie";

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  userId: string | null;
  tenantId: string | null;
  role: string | null;
  tenantName: string | null;
  tenantLogo: string | null;
  setAuth: (data: {
    access_token: string;
    refresh_token: string;
    user_id: string;
    tenant_id?: string | null;
    role: string;
    tenant_name?: string | null;
    tenant_logo?: string | null;
  }) => void;
  clearAuth: () => void;
  isAuthenticated: () => boolean;
  isSuperAdmin: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      userId: null,
      tenantId: null,
      role: null,
      tenantName: null,
      tenantLogo: null,

      setAuth: (data) => {
        Cookies.set("access_token", data.access_token, { expires: 1, secure: true, sameSite: "strict" });
        set({
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          userId: data.user_id,
          tenantId: data.tenant_id || null,
          role: data.role,
          tenantName: data.tenant_name || null,
          tenantLogo: data.tenant_logo || null,
        });
      },

      clearAuth: () => {
        Cookies.remove("access_token");
        set({
          accessToken: null, refreshToken: null, userId: null,
          tenantId: null, role: null, tenantName: null, tenantLogo: null,
        });
      },

      isAuthenticated: () => !!get().accessToken,
      isSuperAdmin: () => get().role === "super_admin",
    }),
    {
      name: "mr-auth",
      partialize: (s) => ({
        accessToken: s.accessToken,
        refreshToken: s.refreshToken,
        userId: s.userId,
        tenantId: s.tenantId,
        role: s.role,
        tenantName: s.tenantName,
        tenantLogo: s.tenantLogo,
      }),
    }
  )
);
