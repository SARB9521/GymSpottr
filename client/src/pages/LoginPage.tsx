import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { getApiErrorMessage } from '../lib/api.ts';
import type { Role } from '../types/index.ts';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect');

  const initialRole: Role =
    searchParams.get('role')?.toUpperCase() === 'OWNER' ? 'OWNER' : 'MEMBER';

  const [selectedRole, setSelectedRole] = useState<Role>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    if (redirectTarget && redirectTarget.startsWith('/')) {
      return <Navigate to={redirectTarget} replace />;
    }
    return <Navigate to={user.role === 'OWNER' ? '/owner' : '/member'} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedInUser = await login(email, password, selectedRole);
      if (redirectTarget && redirectTarget.startsWith('/')) {
        navigate(redirectTarget, { replace: true });
      } else {
        navigate(loggedInUser.role === 'OWNER' ? '/owner' : '/member', { replace: true });
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to sign in. Check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      <img
        src="/gym-hero.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full object-cover object-center opacity-40"
      />
      <div className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-b from-black/75 via-black/50 to-[#09090b]/90" />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-7 shadow-2xl backdrop-blur-md">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/">
            <BrandLogo size="lg" />
          </Link>
          <Link to="/" className="text-xs text-zinc-400 transition hover:text-zinc-200">
            Back to home
          </Link>
        </div>

        <div className="mb-5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-red-500">
            DAY BY DAY. REPS BY REPS. NEVER SKIP.
          </p>
          <h1 className="font-display mt-1 text-2xl font-black uppercase italic tracking-tight text-white">
            Sign in to GymSpottr
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Choose Member or Owner access and enter your credentials.
          </p>
        </div>

        {/* Member / Owner Login Role Toggle */}
        <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-lg border border-zinc-800 bg-[#070709] p-1">
          <button
            type="button"
            onClick={() => {
              setSelectedRole('MEMBER');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs uppercase tracking-wider transition ${
              selectedRole === 'MEMBER'
                ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-sm shadow-red-700/25'
                : 'bg-zinc-900 font-semibold text-zinc-400 hover:text-white'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Member Login</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedRole('OWNER');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs uppercase tracking-wider transition ${
              selectedRole === 'OWNER'
                ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-sm shadow-red-700/25'
                : 'bg-zinc-900 font-semibold text-zinc-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Owner Login</span>
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/40 bg-red-600/15 px-3.5 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gymspottr.in"
                className="w-full rounded-lg border border-zinc-800 bg-[#070709] py-2.5 pl-9 pr-3.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-red-600"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-zinc-800 bg-[#070709] py-2.5 pl-9 pr-10 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-red-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 transition hover:text-red-400"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-60"
          >
            <span>
              {submitting
                ? 'Signing in...'
                : selectedRole === 'OWNER'
                  ? 'Sign in to Command Desk'
                  : 'Sign in to Member Portal'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-zinc-400">
          Don&apos;t have an account?{' '}
          <Link
            to={
              redirectTarget
                ? `/register?redirect=${encodeURIComponent(redirectTarget)}&role=${selectedRole}`
                : `/register?role=${selectedRole}`
            }
            className="font-semibold text-red-400 hover:text-red-300"
          >
            Join now
          </Link>
        </p>
      </div>
    </div>
  );
}
