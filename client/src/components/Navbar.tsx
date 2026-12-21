import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  CreditCard,
  Dumbbell,
  Home,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { BrandLogo } from './BrandLogo.tsx';
import { InstallAppButton } from './InstallAppButton.tsx';

export function Navbar() {
  const { user, gym, logout } = useAuth();

  const navItems =
    user?.role === 'OWNER'
      ? [
          { to: '/', label: 'Home', icon: Home, end: true },
          { to: '/owner', label: 'Command Desk', icon: LayoutDashboard, end: true },
          { to: '/owner/members', label: 'Members', icon: Users, end: false },
          { to: '/owner/facility', label: 'Facility', icon: Wrench, end: false },
        ]
      : [
          { to: '/', label: 'Home', icon: Home, end: true },
          { to: '/member', label: 'Floor', icon: Activity, end: true },
          { to: '/member/pass', label: 'Pass & Billing', icon: CreditCard, end: false },
          { to: '/member/equipment', label: 'Equipment', icon: Wrench, end: false },
          { to: '/member/coach', label: 'Coach', icon: Dumbbell, end: false },
        ];

  const mobileGridClass =
    navItems.length >= 5 ? 'grid-cols-5' : navItems.length === 4 ? 'grid-cols-4' : 'grid-cols-3';

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-zinc-800/80 bg-[#070709]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-5">
            <Link to={user?.role === 'OWNER' ? '/owner' : '/member'}>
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

          <div className="flex items-center gap-2 sm:gap-3">
            <InstallAppButton />
            {user && (
              <NavLink
                to={user.role === 'OWNER' ? '/owner/settings' : '/member/settings'}
                title={user.role === 'OWNER' ? 'Owner Profile & Settings' : 'Member Profile & Settings'}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 transition ${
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        className={`no-print fixed inset-x-0 bottom-0 z-40 grid border-t border-zinc-800/80 bg-[#070709]/95 backdrop-blur-md md:hidden ${mobileGridClass}`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 px-1 py-2.5 text-[10px] font-bold uppercase tracking-wider transition ${
                  isActive ? 'text-red-500' : 'text-zinc-500 hover:text-zinc-200'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span className="max-w-full truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </>
  );
}
