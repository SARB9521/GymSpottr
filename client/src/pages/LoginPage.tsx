import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { AuthBackdrop } from '../components/AuthBackdrop.tsx';
import { AuthRoleSelector } from '../components/AuthRoleSelector.tsx';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { getApiErrorMessage } from '../lib/api.ts';
import type { Role } from '../types/index.ts';

const DEMO_CREDENTIALS: Record<
  Role,
  ReadonlyArray<{ label: string; email: string; password: string }>
> = {
  OWNER: [
    {
      label: 'Demo Owner',
      email: 'owner@demo.gymspottr.app',
      password: 'Demopswd',
    },
  ],
  MEMBER: [
    {
      label: 'Demo Member 1',
      email: 'member1@demo.gymspottr.app',
      password: 'Demopswd',
    },
    {
      label: 'Demo Member 2',
      email: 'member2@demo.gymspottr.app',
      password: 'Demopswd',
    },
  ],
};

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
  const [demoReady, setDemoReady] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const demoAccounts = DEMO_CREDENTIALS[selectedRole];

  const handleFillDemo = (account: { email: string; password: string }) => {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
    setDemoReady(true);
  };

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
    <div className="relative isolate flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#050507] px-3.5 py-8 pb-safe sm:px-4 sm:py-12">
      <AuthBackdrop />

      <div className="relative z-10 mx-auto w-full max-w-[460px] rounded-2xl border border-white/10 bg-zinc-950/85 p-4 shadow-[0_0_50px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link to="/" aria-label="GymSpottr home">
            <BrandLogo size="lg" />
          </Link>
          <p className="mt-4 text-[11px] font-bold uppercase tracking-widest text-red-500">
            DAY BY DAY. REPS BY REPS. NEVER SKIP.
          </p>
          <h1 className="font-display mt-1 text-2xl font-black uppercase italic tracking-tight text-white">
            Sign in to GymSpottr
          </h1>
        </div>

        {/* Visual Role Selector Cards */}
        <AuthRoleSelector
          selectedRole={selectedRole}
          onSelect={(nextRole) => {
            setSelectedRole(nextRole);
            setError('');
            setDemoReady(false);
          }}
        />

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
                onChange={(e) => {
                  setEmail(e.target.value);
                  setDemoReady(false);
                }}
                placeholder="you@gymspottr.in"
                className="min-h-[44px] w-full rounded-lg border border-white/10 bg-[#070709]/90 py-2.5 pl-9 pr-3.5 text-base text-white placeholder-zinc-500 outline-none transition focus:border-red-600 sm:text-sm"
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
                onChange={(e) => {
                  setPassword(e.target.value);
                  setDemoReady(false);
                }}
                placeholder="••••••••"
                className="min-h-[44px] w-full rounded-lg border border-white/10 bg-[#070709]/90 py-2.5 pl-9 pr-11 text-base text-white placeholder-zinc-500 outline-none transition focus:border-red-600 sm:text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 flex min-h-[38px] min-w-[38px] -translate-y-1/2 items-center justify-center rounded-md p-1 text-zinc-400 transition hover:text-red-400"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/25 transition hover:from-red-600 hover:to-red-400 disabled:opacity-60"
          >
            <span>
              {submitting
                ? 'Signing in...'
                : selectedRole === 'OWNER'
                  ? 'Sign In as Gym Owner'
                  : 'Sign In as Member'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Role-specific Demo Credentials Helper */}
        <div className="mt-4 space-y-2">
          <div className={demoAccounts.length > 1 ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1'}>
            {demoAccounts.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => handleFillDemo(account)}
                className="min-h-[42px] rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:border-red-500/40 hover:bg-zinc-900 hover:text-white"
              >
                {account.label}
              </button>
            ))}
          </div>
          {demoReady && (
            <p className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Demo credentials ready</span>
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-col items-center gap-2 border-t border-white/10 pt-5 text-xs text-zinc-400">
          <p>
            Don&apos;t have an account?{' '}
            <Link
              to={
                redirectTarget
                  ? `/register?redirect=${encodeURIComponent(redirectTarget)}&role=${selectedRole}`
                  : `/register?role=${selectedRole}`
              }
              className="font-semibold text-red-400 hover:text-red-300"
            >
              Create account
            </Link>
          </p>
          <Link to="/" className="text-[11px] text-zinc-500 transition hover:text-zinc-300">
            ← Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
