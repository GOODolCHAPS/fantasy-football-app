'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Trophy,
  CloudSun,
  Users,
  BarChart2,
  Bot,
  Menu,
  X,
  Newspaper,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { useSleeperUsername } from '@/hooks/useSleeperUsername';

const NAV_ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/leagues', label: 'Leagues', icon: Trophy },
  { href: '/players', label: 'Players', icon: BarChart2 },
  { href: '/news', label: 'News', icon: Newspaper },
  { href: '/weather', label: 'Weather', icon: CloudSun },
  { href: '/rookies', label: 'Rookies', icon: Users },
  { href: '/assistant', label: 'AI Expert', icon: Bot },
];

export default function NavBar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { username, setUsername } = useSleeperUsername();
  const [usernameInput, setUsernameInput] = useState(username);

  useEffect(() => {
    setUsernameInput(username);
  }, [username]);

  function applyUsername() {
    setUsername(usernameInput);
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-64 min-h-screen bg-[#0d1320] border-r border-white/5 fixed left-0 top-0 z-40">
        {/* Logo */}
        <div className="p-6 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center text-xl">
              🏈
            </div>
            <div>
              <h1 className="font-bold text-white text-sm">Fantasy HQ</h1>
              <p className="text-xs text-slate-500">{username}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-1.5">
            <input
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="Sleeper username"
              className="w-full rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none"
            />
            <button
              onClick={applyUsername}
              className="rounded-md bg-blue-600 px-2 py-1 text-[11px] text-white hover:bg-blue-500"
            >
              Set
            </button>
          </div>
        </div>

        {/* Nav links */}
        <nav className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== '/' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all',
                  active
                    ? 'bg-blue-500/15 text-blue-400 border border-blue-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                )}
              >
                <Icon size={18} />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-white/5">
          <p className="text-xs text-slate-600 text-center">Powered by Sleeper API</p>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-[#0d1320]/95 backdrop-blur border-b border-white/5">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">🏈</span>
            <span className="font-bold text-white text-sm">Fantasy HQ</span>
          </div>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Mobile menu dropdown */}
        {mobileOpen && (
          <div className="border-t border-white/5 bg-[#0d1320] p-3 space-y-1">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || (href !== '/' && pathname.startsWith(href));
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all',
                    active
                      ? 'bg-blue-500/15 text-blue-400'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  )}
                >
                  <Icon size={18} />
                  {label}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      {/* Mobile bottom navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#0d1320]/95 backdrop-blur border-t border-white/5">
        <div className="grid grid-cols-7">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== '/' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex flex-col items-center gap-1 py-2 text-[10px] font-medium transition-all',
                  active ? 'text-blue-400' : 'text-slate-500 hover:text-slate-300'
                )}
              >
                <Icon size={20} />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
