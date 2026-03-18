import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { Toaster } from "sonner";
import { ThemeInitializer } from "./theme-initializer";

export const metadata: Metadata = {
  title: "Magic Recruit — genniesphere.ai",
  description: "AI-powered recruitment platform",
  icons: { icon: "/favicon.ico" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        {/* Prevent flash: read theme from localStorage before paint */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const stored = JSON.parse(localStorage.getItem('mr-theme') || '{}');
                const theme = stored?.state?.theme || 'dark';
                document.documentElement.className = theme;
              } catch(e) {}
            `,
          }}
        />
      </head>
      <body>
        <Providers>
          <ThemeInitializer />
          {children}
          <Toaster
            toastOptions={{
              style: {
                background: "rgb(var(--gs-surface))",
                border: "1px solid rgb(var(--gs-border) / var(--gs-border-a))",
                color: "rgb(var(--gs-text))",
              },
            }}
          />
        </Providers>
      </body>
    </html>
  );
}
