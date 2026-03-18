"use client";
import { useThemeStore } from "@/lib/theme-store";
import { Sun, Moon } from "lucide-react";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useThemeStore();

  return (
    <button
      onClick={toggleTheme}
      className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] text-gs-muted",
        "hover:bg-gs-accent/10 hover:text-gs-text transition-all duration-150",
        "border-none bg-transparent cursor-pointer w-full",
        className
      )}
      title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
      {theme === "dark" ? "Light Mode" : "Dark Mode"}
    </button>
  );
}
