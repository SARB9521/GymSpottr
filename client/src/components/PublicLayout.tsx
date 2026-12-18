import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { BrandLogo } from './BrandLogo.tsx';
import { Footer } from './Footer.tsx';

export function PublicLayout() {
  const { user } = useAuth();

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-xs font-bold uppercase tracking-wider transition ${
      isActive ? 'text-red-500' : 'text-zinc-400 hover:text-zinc-100'
    }`;

  return (
    <div className="flex min-h-screen flex-col text-zinc-100">
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#070709]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5 sm:px-6">
          <Link to="/" className="shrink-0">
            <BrandLogo size="sm" />
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/features" className={navLinkClass}>
              Features
            </NavLink>
            <NavLink to="/pricing" className={navLinkClass}>
              Pricing
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to={user.role === 'OWNER' ? '/owner' : '/member'}
                className="rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400"
              >
                Open Portal
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg border border-zinc-800 bg-zinc-900/90 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:border-red-600/40 hover:text-white"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400"
                >
                  Join Now
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile sub-nav */}
        <div className="flex flex-wrap items-center justify-center gap-5 border-t border-zinc-800/70 px-4 py-2 md:hidden">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/features" className={navLinkClass}>
            Features
          </NavLink>
          <NavLink to="/pricing" className={navLinkClass}>
            Pricing
          </NavLink>
          <NavLink to="/about" className={navLinkClass}>
            About
          </NavLink>
          <NavLink to="/contact" className={navLinkClass}>
            Contact
          </NavLink>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
