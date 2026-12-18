import { Link } from 'react-router-dom';
import { Mail, MapPin } from 'lucide-react';
import { BrandLogo } from './BrandLogo.tsx';

interface FooterProps {
  variant?: 'full' | 'portal';
}

export function Footer({ variant = 'full' }: FooterProps) {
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
    <footer className="relative z-10 border-t border-zinc-800/80 bg-[#070709]/95">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-12 md:items-start">
          {/* Brand + Quote */}
          <div className="space-y-3 md:col-span-5">
            <BrandLogo size="md" />
            <p className="font-display text-sm font-bold uppercase italic tracking-wider text-zinc-200">
              &ldquo;Consistency beats intensity. Show up, put in the work.&rdquo;
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <a
                href="mailto:support@gymspottr.app"
                className="inline-flex items-center gap-1.5 font-medium text-amber-400 transition hover:text-amber-300"
              >
                <Mail className="h-3.5 w-3.5 text-red-500" />
                <span>support@gymspottr.app</span>
              </a>
              <span className="inline-flex items-center gap-1.5 text-zinc-400">
                <MapPin className="h-3.5 w-3.5 text-red-500" />
                <span>Chandigarh, India</span>
              </span>
            </div>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-4">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-zinc-500">
              Quick Links
            </p>
            <nav className="grid grid-cols-2 gap-y-2.5 gap-x-6 text-xs font-semibold uppercase tracking-wider text-zinc-400 sm:grid-cols-3">
              <Link to="/" className="transition hover:text-red-500">
                Home
              </Link>
              <Link to="/features" className="transition hover:text-red-500">
                Features
              </Link>
              <Link to="/pricing" className="transition hover:text-red-500">
                Pricing
              </Link>
              <Link to="/about" className="transition hover:text-red-500">
                About
              </Link>
              <Link to="/contact" className="transition hover:text-red-500">
                Contact
              </Link>
              <Link to="/login" className="transition hover:text-red-500">
                Login
              </Link>
            </nav>
          </div>

          {/* Copyright & Credit */}
          <div className="space-y-1.5 text-xs md:col-span-3 md:text-right">
            <p className="font-medium text-zinc-300">© 2026 GymSpottr. All rights reserved.</p>
            <p className="text-zinc-500">
              Designed &amp; Built by{' '}
              <span className="font-semibold text-zinc-200">Sarbjeet Singh</span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
