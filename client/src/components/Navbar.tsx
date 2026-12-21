import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Activity,
  CreditCard,
  Dumbbell,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { BrandLogo } from './BrandLogo.tsx';
import { InstallAppButton } from './InstallAppButton.tsx';

export function Navbar() {
  const { user, gym, logout } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const navItems =
    user?.role === 'OWNER'
      ? [
          { to: '/', label: 'Home', mobileLabel: 'Home', icon: Home, end: true },
          { to: '/owner', label: 'Command Desk', mobileLabel: 'Desk', icon: LayoutDashboard, end: true },
          { to: '/owner/members', label: 'Members', mobileLabel: 'Members', icon: Users, end: false },
          { to: '/owner/facility', label: 'Facility', mobileLabel: 'Facility', icon: Wrench, end: false },
        ]
      : [
          { to: '/', label: 'Home', mobileLabel: 'Home', icon: Home, end: true },
          { to: '/member', label: 'Floor', mobileLabel: 'Floor', icon: Activity, end: true },
          { to: '/member/pass', label: 'Pass & Billing', mobileLabel: 'Pass', icon: CreditCard, end: false },
          { to: '/member/equipment', label: 'Equipment', mobileLabel: 'Gear', icon: Wrench, end: false },
          { to: '/member/coach', label: 'Coach', mobileLabel: 'Coach', icon: Dumbbell, end: false },
        ];

  const mobileGridClass =
    navItems.length >= 5 ? 'grid-cols-5' : navItems.length === 4 ? 'grid-cols-4' : 'grid-cols-3';

  const settingsPath = user?.role === 'OWNER' ? '/owner/settings' : '/member/settings';

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-zinc-800/80 bg-[#070709]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-2">
          <div className="flex min-w-0 items-center gap-3 md:gap-5">
            <Link to={user?.role === 'OWNER' ? '/owner' : '/member'} className="min-w-0">
              <BrandLogo
                size="sm"
                subtitle={gym ? `${gym.name} · ${gym.masterQrCode}` : undefined}
              />
            </Link>

            <nav className="hidden items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/60 p-1 md:flex">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs uppercase tracking-wider transition ${
                        isActive
                          ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 text-white font-extrabold shadow-sm shadow-red-700/25'
                          : 'font-semibold text-zinc-400 hover:text-zinc-100'
                      }`
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <div className="hidden sm:block">
              <InstallAppButton />
            </div>

            {user && (
              <NavLink
                to={settingsPath}
                title={user.role === 'OWNER' ? 'Owner Profile & Settings' : 'Member Profile & Settings'}
                className={({ isActive }) =>
                  `inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border px-2.5 py-1.5 transition md:min-h-0 md:min-w-0 ${
                    isActive
                      ? 'border-red-500/60 bg-red-600/15 text-white'
                      : 'border-zinc-800 bg-zinc-900/60 text-zinc-200 hover:border-red-600/40 hover:text-white'
                  }`
                }
              >
                <div className="hidden text-right lg:block">
                  <p className="text-xs font-medium leading-tight text-zinc-100">
                    {user.fullName}
                  </p>
                  <p className="text-[11px] leading-tight text-zinc-400">
                    {user.role === 'OWNER' ? 'Owner' : 'Member'}
                  </p>
                </div>
                <Settings className="h-4 w-4 text-red-400" />
              </NavLink>
            )}

            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white sm:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close portal menu' : 'Open portal menu'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/80 text-zinc-200 transition hover:border-red-600/40 hover:text-white md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Down Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-zinc-800/80 bg-[#070709]/98 px-3.5 py-3 backdrop-blur-lg md:hidden">
            <nav className="flex flex-col gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 text-xs font-bold uppercase tracking-wider transition ${
                        isActive
                          ? 'border border-red-500/40 bg-red-600/15 text-red-300'
                          : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0 text-red-400" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}

              {user && (
                <NavLink
                  to={settingsPath}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 text-xs font-bold uppercase tracking-wider transition ${
                      isActive
                        ? 'border border-red-500/40 bg-red-600/15 text-red-300'
                        : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                    }`
                  }
                >
                  <Settings className="h-4 w-4 shrink-0 text-red-400" />
                  <span>Profile &amp; Settings</span>
                </NavLink>
              )}
            </nav>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
              <InstallAppButton className="min-h-[44px] px-3.5" />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/90 px-4 text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:border-red-500/40 hover:text-white"
              >
                <LogOut className="h-4 w-4 text-red-400" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className={`no-print fixed inset-x-0 bottom-0 z-40 grid border-t border-zinc-800/80 bg-[#070709]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden ${mobileGridClass}`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-bold uppercase leading-none tracking-wide transition ${
                  isActive
                    ? 'bg-red-600/10 text-red-400'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="max-w-full truncate">{item.mobileLabel}</span>
            </NavLink>
          );
        })}
      </nav>
    </>
  );
}
