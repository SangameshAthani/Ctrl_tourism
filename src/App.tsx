import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { I18nProvider } from './context/I18nContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { VoiceConciergeDrawer } from './components/VoiceConciergeDrawer';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { DestinationDetailPage } from './pages/DestinationDetailPage';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { SmartPlannerPage } from './pages/SmartPlannerPage';
import { Heritage3DPage } from './pages/Heritage3DPage';
import { StatesExplorerPage } from './pages/StatesExplorerPage';
import { AuthPage } from './pages/AuthPage';
import { TouristDashboardPage } from './pages/TouristDashboardPage';
import { BusinessDashboardPage } from './pages/BusinessDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AboutPage, ContactPage, PrivacyPage, TermsPage } from './pages/StaticInfoPages';

function AppShell({ mapsQuotaExceeded }: { mapsQuotaExceeded: boolean }) {
  const location = useLocation();
  const isFullBleed3D = location.pathname === '/heritage-3d';

  if (isFullBleed3D) {
    return (
      <Routes>
        <Route path="/heritage-3d" element={<Heritage3DPage />} />
      </Routes>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFBF9] text-[#111827]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/destinations/:id" element={<DestinationDetailPage />} />
          <Route path="/listings/:id" element={<ListingDetailPage />} />
          <Route path="/planner" element={<SmartPlannerPage />} />
          <Route path="/states" element={<StatesExplorerPage />} />
          <Route path="/heritage-3d" element={<Heritage3DPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/dashboard" element={<TouristDashboardPage />} />
          <Route path="/business" element={<BusinessDashboardPage />} />
          <Route path="/guide" element={<BusinessDashboardPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
        </Routes>
      </main>

      <Footer />
      <VoiceConciergeDrawer />
    </div>
  );
}

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  return (
    <I18nProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppShell mapsQuotaExceeded={mapsQuotaExceeded} />
        </BrowserRouter>
      </AuthProvider>
    </I18nProvider>
  );
}
