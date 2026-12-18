import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import type { Role } from '../types/index.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { Skeleton } from './Skeleton.tsx';

function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#070709] px-4 text-zinc-100">
      <div className="flex w-full max-w-xs flex-col items-center gap-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/90 px-8 py-6 shadow-md">
        <BrandLogo size="md" />
        <div className="w-full space-y-2">
          <Skeleton className="h-2.5 w-full" />
          <Skeleton className="mx-auto h-2.5 w-2/3" />
        </div>
      </div>
    </div>
  );
}

export function ProtectedRoute({ allowedRole }: { allowedRole?: Role }) {
  const { user, token, loading } = useAuth();

  if (loading) {
    return <FullScreenLoader />;
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={user.role === 'OWNER' ? '/owner' : '/member'} replace />;
  }

  return <Outlet />;
}
