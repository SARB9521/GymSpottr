import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { Lock, User as UserIcon } from 'lucide-react';
import { ChangePasswordCard, ProfileDetailsCard } from '../components/AccountSettingsCards.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type { MemberPortalContext } from './MemberDashboard.tsx';

type MemberSettingsTab = 'profile' | 'security';

export function MemberSettingsPage() {
  const { user, gym, refreshProfile } = useAuth();
  const { pushToast } = useOutletContext<MemberPortalContext>();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') === 'security' ? 'security' : 'profile';
  const [activeTab, setActiveTab] = useState<MemberSettingsTab>(initialTab);

  const selectTab = (tab: MemberSettingsTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'profile' ? {} : { tab }, { replace: true });
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-red-500">
          Member Account
        </p>
        <h1 className="font-display mt-1 text-3xl font-black uppercase italic tracking-tight text-white">
          Profile &amp; Settings
        </h1>
      </div>

      {/* Segmented Tabs matching Owner Settings */}
      <div
        role="tablist"
        aria-label="Member settings sections"
        className="grid w-full grid-cols-2 gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/90 p-1.5 sm:inline-flex sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'profile'}
          onClick={() => selectTab('profile')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs uppercase tracking-wider transition sm:min-h-0 ${
            activeTab === 'profile'
              ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-md shadow-red-700/20'
              : 'font-semibold text-zinc-400 hover:text-white'
          }`}
        >
          <UserIcon className="h-3.5 w-3.5" />
          <span>Profile</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'security'}
          onClick={() => selectTab('security')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs uppercase tracking-wider transition sm:min-h-0 ${
            activeTab === 'security'
              ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-md shadow-red-700/20'
              : 'font-semibold text-zinc-400 hover:text-white'
          }`}
        >
          <Lock className="h-3.5 w-3.5" />
          <span>Security</span>
        </button>
      </div>

      {activeTab === 'profile' && (
        <div className="max-w-2xl">
          <ProfileDetailsCard
            user={user}
            joinedGym={gym ? { name: gym.name, masterQrCode: gym.masterQrCode } : null}
            subtitle="Manage your member name, phone number, and joined gym code"
            onSaved={refreshProfile}
            onToast={pushToast}
          />
        </div>
      )}

      {activeTab === 'security' && (
        <div className="max-w-2xl">
          <ChangePasswordCard onToast={pushToast} />
        </div>
      )}
    </div>
  );
}
