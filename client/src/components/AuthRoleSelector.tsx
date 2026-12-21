import { Check, ShieldCheck, UserCheck } from 'lucide-react';
import type { Role } from '../types/index.ts';

interface AuthRoleSelectorProps {
  selectedRole: Role;
  onSelect: (role: Role) => void;
}

const ROLE_OPTIONS: Array<{
  role: Role;
  title: string;
  helper: string;
  icon: typeof UserCheck;
}> = [
  {
    role: 'MEMBER',
    title: 'Member',
    helper: 'Access your digital pass, streaks & AI coach',
    icon: UserCheck,
  },
  {
    role: 'OWNER',
    title: 'Gym Owner',
    helper: 'Manage occupancy, UPI billing & equipment',
    icon: ShieldCheck,
  },
];

export function AuthRoleSelector({ selectedRole, onSelect }: AuthRoleSelectorProps) {
  const activeOption =
    ROLE_OPTIONS.find((item) => item.role === selectedRole) ?? ROLE_OPTIONS[0]!;

  return (
    <div className="mb-5 space-y-2.5">
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Account role">
        {ROLE_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isSelected = selectedRole === option.role;
          return (
            <button
              key={option.role}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelect(option.role)}
              className={`relative flex min-h-[44px] flex-col items-start gap-2 rounded-xl border p-3 text-left transition sm:p-3.5 ${
                isSelected
                  ? 'border-red-500/80 bg-gradient-to-br from-red-600/20 via-red-700/10 to-zinc-900/90 text-white shadow-lg shadow-red-900/30 ring-1 ring-red-500/30'
                  : 'border-white/10 bg-zinc-900/60 text-zinc-400 hover:border-white/20 hover:bg-zinc-900/90 hover:text-zinc-200'
              }`}
            >
              {isSelected && (
                <span className="absolute right-2.5 top-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-white shadow-sm">
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                  isSelected
                    ? 'border-red-500/50 bg-red-500/20 text-red-400'
                    : 'border-white/10 bg-zinc-950/80 text-zinc-400'
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <span className="text-xs font-extrabold uppercase tracking-wider">
                {option.title}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-center text-[11px] text-zinc-400">{activeOption.helper}</p>
    </div>
  );
}
