import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  QrCode,
  User,
  Users,
} from 'lucide-react';
import { AuthBackdrop } from '../components/AuthBackdrop.tsx';
import { AuthRoleSelector } from '../components/AuthRoleSelector.tsx';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { getApiErrorMessage } from '../lib/api.ts';
import type { Role } from '../types/index.ts';

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

export function RegisterPage() {
  const { user, registerOwner, registerMember } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect');

  const initialRole: Role =
    searchParams.get('role')?.toUpperCase() === 'OWNER' ? 'OWNER' : 'MEMBER';

  const [role, setRole] = useState<Role>(initialRole);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [gymName, setGymName] = useState('');
  const [address, setAddress] = useState('');
  const [maxCapacity, setMaxCapacity] = useState('60');

  const [masterQrCode, setMasterQrCode] = useState('');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const paramRole = searchParams.get('role')?.toUpperCase();
    if (paramRole === 'OWNER' || paramRole === 'MEMBER') {
      setRole(paramRole);
    }
  }, [searchParams]);

  if (user) {
    if (redirectTarget && redirectTarget.startsWith('/')) {
      return <Navigate to={redirectTarget} replace />;
    }
    return <Navigate to={user.role === 'OWNER' ? '/owner' : '/member'} replace />;
  }

  const handlePhoneChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').slice(0, 10);
    setPhoneDigits(digitsOnly);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!INDIAN_MOBILE_REGEX.test(phoneDigits)) {
      setError('Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      return;
    }

    const formattedPhone = `+91${phoneDigits}`;
    setSubmitting(true);

    try {
      if (role === 'OWNER') {
        await registerOwner({
          fullName,
          email,
          phone: formattedPhone,
          password,
          gymName,
          address,
          maxCapacity: Math.max(1, Number(maxCapacity) || 60),
        });
        navigate(redirectTarget && redirectTarget.startsWith('/') ? redirectTarget : '/owner', {
          replace: true,
        });
      } else {
        await registerMember({
          fullName,
          email,
          phone: formattedPhone,
          password,
          masterQrCode,
        });
        navigate(redirectTarget && redirectTarget.startsWith('/') ? redirectTarget : '/member', {
          replace: true,
        });
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Registration failed. Please check your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  const isPhoneValidOrEmpty = phoneDigits.length === 0 || INDIAN_MOBILE_REGEX.test(phoneDigits);

  return (
    <div className="relative isolate flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#050507] px-3.5 py-8 pb-safe sm:px-4 sm:py-10">
      <AuthBackdrop />

      <div className="relative z-10 mx-auto w-full max-w-[460px] rounded-2xl border border-white/10 bg-zinc-950/85 p-4 shadow-[0_0_50px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link to="/" aria-label="GymSpottr home">
            <BrandLogo size="lg" />
          </Link>
          <p className="mt-4 text-[11px] font-bold uppercase tracking-widest text-red-500">
            YOUR ONLY COMPETITION IS IN THE MIRROR.
          </p>
          <h1 className="font-display mt-1 text-2xl font-black uppercase italic tracking-tight text-white">
            Create your account
          </h1>
        </div>

        {/* Visual Role Selector Cards */}
        <AuthRoleSelector
          selectedRole={role}
          onSelect={(nextRole) => {
            setRole(nextRole);
            setError('');
          }}
        />

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/40 bg-red-600/15 px-3.5 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">Full Name</label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Rohan Verma"
                className="min-h-[44px] w-full rounded-lg border border-white/10 bg-[#070709]/90 py-2 pl-9 pr-3 text-base text-white placeholder-zinc-500 outline-none transition focus:border-red-600 sm:text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Mobile Number (+91)
            </label>
            <div className="flex overflow-hidden rounded-lg border border-white/10 bg-[#070709]/90 transition focus-within:border-red-600">
              <span className="inline-flex shrink-0 select-none items-center border-r border-white/10 bg-zinc-900/90 px-3 font-mono text-xs font-semibold text-amber-400">
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                required
                maxLength={10}
                value={phoneDigits}
                onChange={(e) => handlePhoneChange(e.target.value)}
                placeholder="9876543210"
                className="tabular-nums min-h-[44px] w-full bg-transparent px-3 py-2 text-base text-white placeholder-zinc-500 outline-none sm:text-sm"
              />
            </div>
            {!isPhoneValidOrEmpty && phoneDigits.length === 10 && (
              <p className="mt-1 text-[11px] text-red-400">
                Must start with 6, 7, 8, or 9.
              </p>
            )}
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="rohan@club.in"
                  className="min-h-[44px] w-full rounded-lg border border-white/10 bg-[#070709]/90 py-2 pl-9 pr-3 text-base text-white placeholder-zinc-500 outline-none transition focus:border-red-600 sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 chars"
                  className="min-h-[44px] w-full rounded-lg border border-white/10 bg-[#070709]/90 py-2 pl-9 pr-11 text-base text-white placeholder-zinc-500 outline-none transition focus:border-red-600 sm:text-sm"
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
          </div>

          {role === 'OWNER' ? (
            <div className="space-y-3 rounded-xl border border-white/10 bg-[#070709]/75 p-3.5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-zinc-400">Gym Name</label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      required
                      value={gymName}
                      onChange={(e) => setGymName(e.target.value)}
                      placeholder="IronPulse Fitness"
                      className="min-h-[44px] w-full rounded-lg border border-white/10 bg-zinc-900/90 py-2 pl-9 pr-3 text-base text-white placeholder-zinc-500 outline-none transition focus:border-red-600 sm:text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-400">Capacity</label>
                  <div className="relative">
                    <Users className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="number"
                      min={1}
                      required
                      value={maxCapacity}
                      onChange={(e) => setMaxCapacity(e.target.value)}
                      className="tabular-nums min-h-[44px] w-full rounded-lg border border-white/10 bg-zinc-900/90 py-2 pl-8 pr-2.5 text-base text-white outline-none transition focus:border-red-600 sm:text-sm"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Address</label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Sector 17, Chandigarh"
                    className="min-h-[44px] w-full rounded-lg border border-white/10 bg-zinc-900/90 py-2 pl-9 pr-3 text-base text-white placeholder-zinc-500 outline-none transition focus:border-red-600 sm:text-sm"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Gym Master QR Code
              </label>
              <div className="relative">
                <QrCode className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-red-500" />
                <input
                  type="text"
                  required
                  value={masterQrCode}
                  onChange={(e) => setMasterQrCode(e.target.value.toUpperCase())}
                  placeholder="GYM-XXXXXX"
                  className="min-h-[44px] w-full rounded-lg border border-white/10 bg-[#070709]/90 py-2 pl-9 pr-3 font-mono text-base uppercase text-white placeholder-zinc-500 outline-none transition focus:border-red-600 sm:text-sm"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/25 transition hover:from-red-600 hover:to-red-400 disabled:opacity-60"
          >
            <span>
              {submitting
                ? 'Creating account...'
                : role === 'OWNER'
                  ? 'Register as Gym Owner'
                  : 'Register as Member'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 flex flex-col items-center gap-2 border-t border-white/10 pt-4 text-xs text-zinc-400">
          <p>
            Already have an account?{' '}
            <Link
              to={
                redirectTarget
                  ? `/login?redirect=${encodeURIComponent(redirectTarget)}&role=${role}`
                  : `/login?role=${role}`
              }
              className="font-semibold text-red-400 hover:text-red-300"
            >
              Sign in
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
