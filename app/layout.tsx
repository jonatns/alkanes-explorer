import type { Metadata } from "next";
import Link from "next/link";
import { FileCode, Activity, TestTube, Search } from "lucide-react";
import HexagonLogo from "@/components/HexagonLogo";
import "./globals.css";

export const metadata: Metadata = {
  title: "Alkanes Explorer",
  description: "Block explorer for Alkanes protocol on Bitcoin",
};

const navItems = [
  { path: "/", icon: FileCode, label: "Contracts" },
  { path: "/transactions", icon: Activity, label: "Transactions" },
  { path: "/simulate", icon: TestTube, label: "Simulate" },
  { path: "/trace", icon: Search, label: "Trace" },
];

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased">
        {/* Header */}
        <header className="border-b border-border sticky top-0 bg-surface/80 backdrop-blur-md z-50">
          <div className="max-w-7xl mx-auto px-6 py-4">
            <div className="flex items-center justify-between">
              <Link href="/" className="flex items-center gap-3 group">
                <HexagonLogo
                  size={36}
                  className="group-hover:scale-105 transition-transform duration-200"
                />
                <span className="text-xl font-semibold tracking-tight">
                  Alkanes
                  <span className="text-alkane-400 ml-1">Explorer</span>
                </span>
              </Link>

              <nav className="flex items-center gap-1">
                {navItems.map(({ path, icon: Icon, label }) => (
                  <Link key={path} href={path} className="nav-link">
                    <Icon className="w-4 h-4" />
                    <span className="hidden sm:inline">{label}</span>
                  </Link>
                ))}
              </nav>
            </div>
          </div>
        </header>

        {/* Main */}
        <main className="max-w-7xl mx-auto px-6 py-10">{children}</main>

        {/* Footer */}
        <footer className="border-t border-border mt-20">
          <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-text-dim">
            <div className="flex items-center gap-2">
              <HexagonLogo size={20} />
              <span>Alkanes Explorer</span>
            </div>
            <div className="flex items-center gap-6">
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                GitHub
              </a>
              <a
                href="https://docs.alkanes.io"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                Docs
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
