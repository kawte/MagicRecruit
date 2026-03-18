"use client";
import { useEffect } from "react";
import { useThemeStore } from "@/lib/theme-store";

export function ThemeInitializer() {
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.className = theme;
  }, [theme]);

  return null;
}
