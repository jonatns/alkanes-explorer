import type { Metadata } from 'next';
import Link from 'next/link';
import { Zap, FileCode, Activity, TestTube, Search } from 'lucide-react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Alkanes Explorer',
  description: 'Block explorer for Alkanes protocol on Bitcoin',
};

const navItems = [
  { path: '/', icon: FileCode, label: 'Contracts' },
  { path: '/transactions', icon: Activity, label: 'Transactions' },
  { path: '/simulate', icon: TestTube, label: 'Simulate' },
  { path: '/trace', icon: Search, label: 'Trace' },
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
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen">
        {/* Header */}
        <header className="border-b border-[#2a2a3a] sticky top-0 bg-[#0a0a0f]/90 backdrop-blur-sm z-50">
          <div className="max-w-7xl mx-auto px-6 py-4">
            <div className="flex items-center justify-between">
              <Link href="/" className="flex items-center gap-3">
                <Zap className="w-8 h-8 text-bitcoin" />
                <span className="text-xl font-bold">Alkanes Explorer</span>
              </Link>
              
              <nav className="flex items-center gap-2">
                {navItems.map(({ path, icon: Icon, label }) => (
                  <Link
                    key={path}
                    href={path}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg transition-colors text-gray-400 hover:text-white hover:bg-[#2a2a3a]"
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden sm:inline">{label}</span>
                  </Link>
                ))}
              </nav>
            </div>
          </div>
        </header>

        {/* Main */}
        <main className="max-w-7xl mx-auto px-6 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}

