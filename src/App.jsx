import React, { useCallback, useEffect, useState } from 'react';
import { ADMIN_TOKEN_KEY, ADMIN_USER_KEY, callGas, FALLBACK_LOGO_URL } from './config/api';
import PortalFooter from './components/common/PortalFooter';
import PortalHeader from './components/common/PortalHeader';
import AdminDashboardPage from './pages/AdminDashboardPage';
import UserSubmissionPage from './pages/UserSubmissionPage';

function detectRouteFromLocation() {
  if (typeof window === 'undefined') return 'user';
  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const pageParam = String(params.get('page') || '').toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (pathname.endsWith('/admin') || pageParam === 'admin' || hash === '#/admin' || hash === '#admin') {
    return 'admin';
  }
  return 'user';
}

function updateFavicon(href) {
  if (typeof document === 'undefined' || !href) return;
  let link = document.getElementById('app-favicon') || document.querySelector('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href;
}

export default function App() {
  const [route, setRoute] = useState(detectRouteFromLocation);
  const [logoSrc, setLogoSrc] = useState(FALLBACK_LOGO_URL);
  const [copyrightUrl, setCopyrightUrl] = useState('');
  const [adminToken, setAdminToken] = useState(() => {
    if (typeof window === 'undefined') return '';
    return sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
  });
  const [adminUser, setAdminUser] = useState(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = sessionStorage.getItem(ADMIN_USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const syncRoute = () => setRoute(detectRouteFromLocation());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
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
        if (cfg.logoDataUri) {
          setLogoSrc(cfg.logoDataUri);
          updateFavicon(cfg.logoDataUri);
        }
        if (cfg.copyrightUrl) setCopyrightUrl(cfg.copyrightUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleAuthChange = useCallback((nextToken, nextUser) => {
    setAdminToken((prev) => (prev === (nextToken || '') ? prev : nextToken || ''));
    setAdminUser((prev) => {
      const next = nextUser || null;
      if (!prev && !next) return prev;
      if (
        prev &&
        next &&
        prev.id === next.id &&
        prev.role === next.role &&
        prev.name === next.name &&
        prev.username === next.username
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  function handleLogout() {
    const oldToken = adminToken;
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_USER_KEY);
    setAdminToken('');
    setAdminUser(null);
    if (oldToken) {
      callGas('adminLogout', { token: oldToken }).catch(() => {});
    }
  }

  const isAdmin = route === 'admin';

  return (
    <div className="min-h-screen px-3 py-5 sm:px-6 sm:py-8">
      <div className={`mx-auto w-full space-y-5 ${isAdmin ? 'max-w-7xl' : 'max-w-5xl'}`}>
        <PortalHeader
          logoSrc={logoSrc}
          isAdmin={isAdmin}
          isAdminLoggedIn={Boolean(adminToken)}
          currentUser={adminUser}
          onLogout={handleLogout}
        />

        <main>
          {isAdmin ? (
            <AdminDashboardPage
              token={adminToken}
              currentUser={adminUser}
              onAuthChange={handleAuthChange}
            />
          ) : (
            <UserSubmissionPage copyrightTemplateUrl={copyrightUrl} />
          )}
        </main>

        <PortalFooter isAdmin={isAdmin} />
      </div>
    </div>
  );
}
