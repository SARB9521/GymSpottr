import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { BrandLogo } from './BrandLogo.tsx';
import { Footer } from './Footer.tsx';
import { InstallAppButton } from './InstallAppButton.tsx';

const PUBLIC_NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/features', label: 'Features', end: false },
  { to: '/pricing', label: 'Pricing', end: false },
  { to: '/about', label: 'About', end: false },
  { to: '/contact', label: 'Contact', end: false },
] as const;

export function PublicLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-xs font-bold uppercase tracking-wider transition ${
      isActive ? 'text-red-500' : 'text-zinc-400 hover:text-zinc-100'
    }`;

  const mobileNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-[44px] items-center rounded-lg px-3 text-xs font-bold uppercase tracking-wider transition ${
      isActive
        ? 'bg-red-600/15 text-red-400 border border-red-500/30'
        : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
    }`;

  const portalPath = user ? (user.role === 'OWNER' ? '/owner' : '/member') : '/login';

  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-hidden text-zinc-100">
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#070709]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6">
          <Link to="/" className="shrink-0">
            <BrandLogo size="sm" />
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {PUBLIC_NAV_LINKS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <InstallAppButton />
            </div>

            {user ? (
              <Link
                to={portalPath}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400"
              >
                Open Portal
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden min-h-[40px] items-center rounded-lg border border-zinc-800 bg-zinc-900/90 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:border-red-600/40 hover:text-white sm:inline-flex"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="hidden min-h-[40px] items-center rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 sm:inline-flex"
                >
                  Join Now
                </Link>
                <Link
                  to="/login"
                  className="inline-flex min-h-[44px] items-center rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 sm:hidden"
                >
                  Open Portal
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/80 text-zinc-200 transition hover:border-red-600/40 hover:text-white md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Collapsible Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-zinc-800/80 bg-[#070709]/95 px-4 py-3 backdrop-blur-lg md:hidden">
            <nav className="flex flex-col gap-1">
              {PUBLIC_NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={mobileNavLinkClass}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="mt-3 flex flex-col gap-2 border-t border-zinc-800/80 pt-3 sm:hidden">
              {!user && (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 text-xs font-bold uppercase tracking-wider text-zinc-200"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-3 text-xs font-extrabold uppercase tracking-wider text-white"
                  >
                    Join Now
                  </Link>
                </div>
              )}
              <div className="flex justify-center">
                <InstallAppButton />
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 flex-1">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
