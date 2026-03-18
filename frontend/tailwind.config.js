/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        gs: {
          bg:       "rgb(var(--gs-bg) / <alpha-value>)",
          surface:  "rgb(var(--gs-surface) / <alpha-value>)",
          card:     "rgb(var(--gs-card) / <alpha-value>)",
          border:   "rgb(var(--gs-border) / var(--gs-border-a))",
          accent:   "rgb(var(--gs-accent) / <alpha-value>)",
          text:     "rgb(var(--gs-text) / <alpha-value>)",
          muted:    "rgb(var(--gs-muted) / <alpha-value>)",
          lavender: "rgb(var(--gs-lavender) / <alpha-value>)",
          purple:   "rgb(var(--gs-purple) / <alpha-value>)",
          // Static brand colors
          violet:   "#2D1B69",
          blue:     "#5B5EF4",
          light:    "#A89CF7",
        },
        score: {
          high: "#22C55E",
          mid:  "#F59E0B",
          low:  "#EF4444",
        },
      },
      fontFamily: {
        sans:    ["DM Sans", "sans-serif"],
        display: ["Syne", "sans-serif"],
        mono:    ["JetBrains Mono", "monospace"],
      },
      borderRadius: {
        xl2: "1.25rem",
      },
      animation: {
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "fade-in": "fadeIn 0.2s ease-out",
        "slide-up": "slideUp 0.25s ease-out",
      },
      keyframes: {
        fadeIn:  { from: { opacity: 0 }, to: { opacity: 1 } },
        slideUp: { from: { opacity: 0, transform: "translateY(8px)" }, to: { opacity: 1, transform: "translateY(0)" } },
      },
    },
  },
  plugins: [],
};
