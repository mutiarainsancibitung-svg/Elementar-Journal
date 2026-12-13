import React, { useEffect, useState } from 'react';
import { ADMIN_TOKEN_KEY, callGas, FALLBACK_LOGO_URL } from './config/api';
import PortalFooter from './components/common/PortalFooter';
import PortalHeader from './components/common/PortalHeader';
import AdminDashboardPage from './pages/AdminDashboardPage';
import UserSubmissionPage from './pages/UserSubmissionPage';

function detectRouteFromLocation() {
  if (typeof window === 'undefined') return 'user';
  const pathname = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const pageParam = String(params.get('page') || '').toLowerCase();
  if (pathname.endsWith('/admin') || pageParam === 'admin') {
    return 'admin';
  }
  return 'user';
}

export default function App() {
  const [route, setRoute] = useState(detectRouteFromLocation);
  const [logoSrc, setLogoSrc] = useState(FALLBACK_LOGO_URL);
  const [copyrightUrl, setCopyrightUrl] = useState('');
  const [adminToken, setAdminToken] = useState(() => {
    if (typeof window === 'undefined') return '';
    return sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
  });

  useEffect(() => {
    const onPopState = () => setRoute(detectRouteFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.title =
      route === 'admin'
        ? 'Dashboard Admin | ELEMENTAR'
        : 'Pengajuan LoA & Invoice | ELEMENTAR';
  }, [route]);

  useEffect(() => {
    let active = true;
    callGas('getPublicFormConfig')
      .then((cfg) => {
        if (!active || !cfg) return;
        if (cfg.logoDataUri) setLogoSrc(cfg.logoDataUri);
        if (cfg.copyrightUrl) setCopyrightUrl(cfg.copyrightUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function navigateTo(nextRoute) {
    setRoute(nextRoute);
    const targetPath = nextRoute === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath || window.location.search) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleLogout() {
    const oldToken = adminToken;
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    setAdminToken('');
    if (oldToken) {
      callGas('adminLogout', { token: oldToken }).catch(() => {});
    }
  }

  const maxContainerClass = route === 'admin' ? 'max-w-7xl' : 'max-w-5xl';

  return (
    <div className="min-h-screen px-3 py-5 sm:px-6 sm:py-8">
      <div className={`mx-auto w-full space-y-5 ${maxContainerClass}`}>
        <PortalHeader
          logoSrc={logoSrc}
          activeRoute={route}
          onNavigate={navigateTo}
          isAdminLoggedIn={Boolean(adminToken)}
          onLogout={handleLogout}
        />

        <main>
          {route === 'admin' ? (
            <AdminDashboardPage token={adminToken} onTokenChange={setAdminToken} />
          ) : (
            <UserSubmissionPage copyrightTemplateUrl={copyrightUrl} />
          )}
        </main>

        <PortalFooter isAdmin={route === 'admin'} />
      </div>
    </div>
  );
}
