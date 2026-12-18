import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, QrCode, ShieldCheck, UserCheck } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { getApiErrorMessage } from '../lib/api.ts';

type RegisterRole = 'MEMBER' | 'OWNER';

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

export function RegisterPage() {
  const { user, registerOwner, registerMember } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect');

  const initialRole: RegisterRole =
    searchParams.get('role')?.toUpperCase() === 'OWNER' ? 'OWNER' : 'MEMBER';

  const [role, setRole] = useState<RegisterRole>(initialRole);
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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <img
        src="/gym-hero.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full object-cover object-center opacity-40"
      />
      <div className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-b from-black/75 via-black/50 to-[#09090b]/90" />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-7 shadow-2xl backdrop-blur-md">
        <div className="mb-5 flex items-center justify-between">
          <Link to="/">
            <BrandLogo size="lg" />
          </Link>
          <Link to="/" className="text-xs text-zinc-400 transition hover:text-zinc-200">
            Back to home
          </Link>
        </div>

        <div className="mb-5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-red-500">
            YOUR ONLY COMPETITION IS IN THE MIRROR.
          </p>
          <h1 className="font-display mt-1 text-2xl font-black uppercase italic tracking-tight text-white">
            Create account
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Choose member access or set up a new gym workspace.
          </p>
        </div>

        {/* Role Toggle */}
        <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-lg border border-zinc-800 bg-[#070709] p-1">
          <button
            type="button"
            onClick={() => {
              setRole('MEMBER');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs uppercase tracking-wider transition ${
              role === 'MEMBER'
                ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-sm shadow-red-700/25'
                : 'font-semibold text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Gym Member</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('OWNER');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs uppercase tracking-wider transition ${
              role === 'OWNER'
                ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-sm shadow-red-700/25'
                : 'font-semibold text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Gym Owner</span>
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/40 bg-red-600/15 px-3.5 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Rohan Verma"
              className="w-full rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-600"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Mobile Number (+91)
            </label>
            <div className="flex overflow-hidden rounded-lg border border-zinc-800 bg-[#070709] focus-within:border-red-600">
              <span className="inline-flex shrink-0 select-none items-center border-r border-zinc-800 bg-zinc-900 px-3 font-mono text-xs font-semibold text-amber-400">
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
                className="tabular-nums w-full bg-transparent px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none"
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
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rohan@club.in"
                className="w-full rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 chars"
                  className="w-full rounded-lg border border-zinc-800 bg-[#070709] py-2 pl-3 pr-9 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 transition hover:text-red-400"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          {role === 'OWNER' ? (
            <div className="space-y-3 rounded-xl border border-zinc-800 bg-[#070709]/80 p-3.5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-zinc-400">Gym Name</label>
                  <input
                    type="text"
                    required
                    value={gymName}
                    onChange={(e) => setGymName(e.target.value)}
                    placeholder="IronPulse Fitness"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-400">Capacity</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={maxCapacity}
                    onChange={(e) => setMaxCapacity(e.target.value)}
                    className="tabular-nums w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-red-600"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Address</label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Sector 17, Chandigarh"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-600"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                <QrCode className="h-3.5 w-3.5 text-red-500" />
                <span>Gym Master QR Code</span>
              </label>
              <input
                type="text"
                required
                value={masterQrCode}
                onChange={(e) => setMasterQrCode(e.target.value.toUpperCase())}
                placeholder="GYM-XXXXXX"
                className="w-full rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 font-mono text-sm uppercase text-white placeholder-zinc-500 outline-none focus:border-red-600"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-60"
          >
            <span>
              {submitting
                ? 'Creating account...'
                : role === 'OWNER'
                  ? 'Create gym workspace'
                  : 'Create member account'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-zinc-400">
          Already have an account?{' '}
          <Link
            to={redirectTarget ? `/login?redirect=${encodeURIComponent(redirectTarget)}` : '/login'}
            className="font-semibold text-red-400 hover:text-red-300"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
