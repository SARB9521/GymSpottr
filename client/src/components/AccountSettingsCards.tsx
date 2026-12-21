import { useEffect, useState, type FormEvent } from 'react';
import { Building2, Eye, EyeOff, Lock, User as UserIcon } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api.ts';
import type { Gym, User } from '../types/index.ts';
import type { ToastItem } from './ToastStack.tsx';

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

function extractIndianDigits(rawPhone?: string | null): string {
  if (!rawPhone) return '';
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) {
    return digits.slice(2);
  }
  return digits.slice(0, 10);
}

interface ProfileDetailsCardProps {
  user: User | null;
  joinedGym?: Pick<Gym, 'name' | 'masterQrCode'> | null;
  subtitle?: string;
  onSaved: () => Promise<void>;
  onToast: (type: ToastItem['type'], message: string, title?: string) => void;
}

export function ProfileDetailsCard({
  user,
  joinedGym,
  subtitle = 'Update your display name and mobile number',
  onSaved,
  onToast,
}: ProfileDetailsCardProps) {
  const [fullName, setFullName] = useState(() => user?.fullName ?? '');
  const [phoneDigits, setPhoneDigits] = useState(() => extractIndianDigits(user?.phone));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(user?.fullName ?? '');
    setPhoneDigits(extractIndianDigits(user?.phone));
  }, [user?.fullName, user?.phone]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      onToast('error', 'Full name cannot be empty.');
      return;
    }
    if (!INDIAN_MOBILE_REGEX.test(phoneDigits)) {
      onToast('error', 'Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }

    setSaving(true);
    try {
      await api.patch('/auth/profile', {
        fullName: fullName.trim(),
        phone: `+91${phoneDigits}`,
      });
      await onSaved();
      onToast('success', 'Profile details updated.', 'Profile saved');
    } catch (err) {
      onToast('error', getApiErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md sm:p-6">
      <div className="mb-4 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
          <UserIcon className="h-4 w-4" />
        </div>
        <div>
          <h2 className="font-display text-xl font-extrabold uppercase italic text-white">
            Profile Details
          </h2>
          <p className="text-xs text-zinc-400">{subtitle}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">Full Name</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-base text-white outline-none focus:border-red-600 sm:text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">Mobile Number</label>
          <div className="flex overflow-hidden rounded-lg border border-zinc-800 bg-[#070709] focus-within:border-red-600">
            <span className="flex select-none items-center border-r border-zinc-800 bg-zinc-900 px-3 text-xs font-bold text-zinc-300">
              +91
            </span>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              required
              value={phoneDigits}
              onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="9876543210"
              className="tabular-nums min-h-[44px] w-full bg-transparent px-3.5 py-2 text-base text-white placeholder-zinc-500 outline-none sm:text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">Account Email</label>
          <input
            type="email"
            disabled
            value={user?.email ?? ''}
            className="min-h-[44px] w-full cursor-not-allowed rounded-lg border border-zinc-800/70 bg-zinc-950 px-3.5 py-2 text-base text-zinc-400 sm:text-sm"
          />
        </div>

        {joinedGym && (
          <div className="rounded-xl border border-zinc-800 bg-[#070709] p-3.5 text-xs">
            <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-zinc-400">
              <Building2 className="h-3.5 w-3.5 text-red-500" />
              <span>Joined Club</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-white">{joinedGym.name}</span>
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-400">
                {joinedGym.masterQrCode}
              </span>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] w-full rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-50 sm:w-auto"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </section>
  );
}

interface ChangePasswordCardProps {
  onToast: (type: ToastItem['type'], message: string, title?: string) => void;
}

export function ChangePasswordCard({ onToast }: ChangePasswordCardProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      onToast('error', 'New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      onToast('error', 'New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      await api.patch('/auth/password', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onToast('success', 'Your password has been updated.', 'Password changed');
    } catch (err) {
      onToast('error', getApiErrorMessage(err, 'Could not change password.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md sm:p-6">
      <div className="mb-4 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
          <Lock className="h-4 w-4" />
        </div>
        <div>
          <h2 className="font-display text-xl font-extrabold uppercase italic text-white">
            Change Password
          </h2>
          <p className="text-xs text-zinc-400">Keep your account credentials secure</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">Current Password</label>
          <div className="relative">
            <input
              type={showCurrentPw ? 'text' : 'password'}
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] py-2 pl-3.5 pr-11 text-base text-white outline-none focus:border-red-600 sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowCurrentPw((v) => !v)}
              aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
              className="absolute right-1.5 top-1/2 flex min-h-[38px] min-w-[38px] -translate-y-1/2 items-center justify-center text-zinc-400 hover:text-white"
            >
              {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">New Password</label>
          <div className="relative">
            <input
              type={showNewPw ? 'text' : 'password'}
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] py-2 pl-3.5 pr-11 text-base text-white placeholder-zinc-500 outline-none focus:border-red-600 sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowNewPw((v) => !v)}
              aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
              className="absolute right-1.5 top-1/2 flex min-h-[38px] min-w-[38px] -translate-y-1/2 items-center justify-center text-zinc-400 hover:text-white"
            >
              {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            Confirm New Password
          </label>
          <input
            type={showNewPw ? 'text' : 'password'}
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-base text-white outline-none focus:border-red-600 sm:text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] w-full rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-50 sm:w-auto"
        >
          {saving ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </section>
  );
}
