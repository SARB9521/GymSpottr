import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BrandLogo } from './components/BrandLogo.tsx';
import { ProtectedRoute } from './components/ProtectedRoute.tsx';
import { PublicLayout } from './components/PublicLayout.tsx';
import { Skeleton } from './components/Skeleton.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { RegisterPage } from './pages/RegisterPage.tsx';

const AboutPage = lazy(() =>
  import('./pages/AboutPage.tsx').then((m) => ({ default: m.AboutPage })),
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage.tsx').then((m) => ({ default: m.ContactPage })),
);
const FeaturesPage = lazy(() =>
  import('./pages/FeaturesPage.tsx').then((m) => ({ default: m.FeaturesPage })),
);
const PricingPage = lazy(() =>
  import('./pages/PricingPage.tsx').then((m) => ({ default: m.PricingPage })),
);
const ScanRedirectPage = lazy(() =>
  import('./pages/ScanRedirectPage.tsx').then((m) => ({ default: m.ScanRedirectPage })),
);

const MemberLayout = lazy(() =>
  import('./pages/MemberDashboard.tsx').then((m) => ({ default: m.MemberLayout })),
);
const MemberFloorPage = lazy(() =>
  import('./pages/MemberDashboard.tsx').then((m) => ({ default: m.MemberFloorPage })),
);
const MemberPassPage = lazy(() =>
  import('./pages/MemberDashboard.tsx').then((m) => ({ default: m.MemberPassPage })),
);
const MemberEquipmentPage = lazy(() =>
  import('./pages/MemberDashboard.tsx').then((m) => ({ default: m.MemberEquipmentPage })),
);
const MemberCoachPage = lazy(() =>
  import('./pages/MemberDashboard.tsx').then((m) => ({ default: m.MemberCoachPage })),
);
const MemberSettingsPage = lazy(() =>
  import('./pages/MemberSettingsPage.tsx').then((m) => ({ default: m.MemberSettingsPage })),
);

const OwnerLayout = lazy(() =>
  import('./pages/OwnerDashboard.tsx').then((m) => ({ default: m.OwnerLayout })),
);
const OwnerOverviewPage = lazy(() =>
  import('./pages/OwnerDashboard.tsx').then((m) => ({ default: m.OwnerOverviewPage })),
);
const OwnerMembersPage = lazy(() =>
  import('./pages/OwnerDashboard.tsx').then((m) => ({ default: m.OwnerMembersPage })),
);
const OwnerFacilityPage = lazy(() =>
  import('./pages/OwnerDashboard.tsx').then((m) => ({ default: m.OwnerFacilityPage })),
);
const OwnerSettingsPage = lazy(() =>
  import('./pages/OwnerSettingsPage.tsx').then((m) => ({ default: m.OwnerSettingsPage })),
);

function RouteFallbackLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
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

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteFallbackLoader />}>
          <Routes>
            {/* Public Marketing, Info & Pricing Routes */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/features" element={<FeaturesPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
            </Route>

            {/* Split-Screen Auth & QR Deep-Link Scan Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/scan" element={<ScanRedirectPage />} />

            {/* Multi-Page Member Portal */}
            <Route element={<ProtectedRoute allowedRole="MEMBER" />}>
              <Route element={<MemberLayout />}>
                <Route path="/member" element={<MemberFloorPage />} />
                <Route path="/member/pass" element={<MemberPassPage />} />
                <Route path="/member/equipment" element={<MemberEquipmentPage />} />
                <Route path="/member/coach" element={<MemberCoachPage />} />
                <Route path="/member/settings" element={<MemberSettingsPage />} />
              </Route>
            </Route>

            {/* Multi-Page Owner Portal */}
            <Route element={<ProtectedRoute allowedRole="OWNER" />}>
              <Route element={<OwnerLayout />}>
                <Route path="/owner" element={<OwnerOverviewPage />} />
                <Route path="/owner/members" element={<OwnerMembersPage />} />
                <Route path="/owner/facility" element={<OwnerFacilityPage />} />
                <Route path="/owner/settings" element={<OwnerSettingsPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
