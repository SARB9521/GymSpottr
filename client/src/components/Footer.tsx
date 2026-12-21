import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Mail, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { BrandLogo } from './BrandLogo.tsx';

interface FooterProps {
  variant?: 'full' | 'portal';
}

export function Footer({ variant = 'full' }: FooterProps) {
  const { user } = useAuth();
  const portalHref = user ? (user.role === 'OWNER' ? '/owner' : '/member') : '/login';

  if (variant === 'portal') {
    return (
      <footer className="no-print relative z-10 border-t border-zinc-800/70 bg-[#070709]/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 py-3 text-center text-xs text-zinc-500 sm:px-6">
          <span>© 2026 GymSpottr</span>
          <span>·</span>
          <span>Chandigarh, India</span>
          <span>·</span>
          <Link to="/contact" className="text-zinc-400 transition hover:text-red-400">
            Support
          </Link>
        </div>
      </footer>
    );
  }

  return (
    <footer className="relative z-10 border-t border-white/10 bg-[#0a0a0d] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-7xl px-3.5 py-10 sm:px-6 sm:py-12">
        <div className="grid grid-cols-2 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Col 1 — Brand */}
          <div className="col-span-2 space-y-3.5 lg:col-span-4">
            <BrandLogo size="md" />
            <p className="font-display text-sm font-bold uppercase italic tracking-wider text-zinc-300">
              &ldquo;Consistency beats intensity. Show up, put in the work.&rdquo;
            </p>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                <span>Systems Live</span>
              </span>
            </div>
          </div>

          {/* Col 2 — PRODUCT */}
          <div className="col-span-1 lg:col-span-2">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-zinc-500">
              Product
            </p>
            <nav className="flex flex-col space-y-1 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Link to="/" className="inline-flex min-h-[44px] w-fit items-center transition hover:text-red-400">
                Home
              </Link>
              <Link to="/features" className="inline-flex min-h-[44px] w-fit items-center transition hover:text-red-400">
                Features
              </Link>
              <Link to="/pricing" className="inline-flex min-h-[44px] w-fit items-center transition hover:text-red-400">
                Pricing
              </Link>
            </nav>
          </div>

          {/* Col 3 — CLUBS & SUPPORT */}
          <div className="col-span-1 lg:col-span-2">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-zinc-500">
              Clubs &amp; Support
            </p>
            <nav className="flex flex-col space-y-1 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Link to="/about" className="inline-flex min-h-[44px] w-fit items-center transition hover:text-red-400">
                About
              </Link>
              <Link to="/contact" className="inline-flex min-h-[44px] w-fit items-center transition hover:text-red-400">
                Contact
              </Link>
              <Link to={portalHref} className="inline-flex min-h-[44px] w-fit items-center transition hover:text-red-400">
                Open Portal
              </Link>
            </nav>
          </div>

          {/* Col 4 — Support & Onboarding Box */}
          <div className="col-span-2 lg:col-span-4">
            <div className="space-y-2.5 rounded-xl border border-zinc-800/90 bg-zinc-900/75 p-4 shadow-md">
              <p className="text-xs font-bold uppercase tracking-wider text-white">Support Desk</p>
              <div className="space-y-1.5 text-xs">
                <a
                  href="mailto:support@gymspottr.app"
                  className="flex items-center gap-2 font-medium text-amber-400 transition hover:text-amber-300"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-red-500" />
                  <span>support@gymspottr.app</span>
                </a>
                <p className="flex items-center gap-2 text-zinc-400">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-red-500" />
                  <span>Mon–Sat · 7:00 AM – 10:00 PM IST</span>
                </p>
                <p className="flex items-center gap-2 text-zinc-400">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-red-500" />
                  <span>Chandigarh, India</span>
                </p>
              </div>
              <div className="pt-1">
                <Link
                  to="/contact"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-700/80 bg-[#070709] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-200 transition hover:border-red-500/50 hover:text-white sm:min-h-0 sm:w-auto sm:py-1.5"
                >
                  <span>Send an inquiry</span>
                  <ArrowRight className="h-3 w-3 text-red-400" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-zinc-800/80 pt-6 text-xs sm:flex-row">
          <p className="text-zinc-400">© 2026 GymSpottr. All rights reserved.</p>
          <p className="text-zinc-500">
            Designed &amp; Built by{' '}
            <a
              href="https://github.com/SARB9521"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-zinc-200 transition hover:text-red-400"
            >
              Sarbjeet Singh
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
