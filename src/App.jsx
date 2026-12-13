import React, { useCallback, useEffect, useState } from 'react';
import {
  ADMIN_TOKEN_KEY,
  ADMIN_USER_KEY,
  applyBrandingTheme,
  BRANDING_CACHE_KEY,
  callGas,
  DEFAULT_BRANDING,
  FALLBACK_LOGO_URL
} from './config/api';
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
  const [branding, setBranding] = useState(() => {
    if (typeof window === 'undefined') return DEFAULT_BRANDING;
    try {
      const cached = localStorage.getItem(BRANDING_CACHE_KEY);
      if (cached) {
        const parsed = { ...DEFAULT_BRANDING, ...JSON.parse(cached) };
        applyBrandingTheme(parsed);
        return parsed;
      }
    } catch {
      // Abaikan error storage
    }
    return DEFAULT_BRANDING;
  });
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

  const handleBrandingUpdated = useCallback((nextBranding) => {
    if (!nextBranding) return;
    setBranding((prev) => {
      const merged = { ...prev, ...nextBranding };
      applyBrandingTheme(merged);
      return merged;
    });
    if (nextBranding.logoDataUri) {
      setLogoSrc(nextBranding.logoDataUri);
      updateFavicon(nextBranding.logoDataUri);
    }
  }, []);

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
    const jName = branding?.journalName || DEFAULT_BRANDING.journalName;
    document.title =
      route === 'admin'
        ? `Dashboard Admin | ${jName}`
        : `Pengajuan LoA & Invoice | ${jName}`;
  }, [route, branding?.journalName]);

  useEffect(() => {
    let active = true;
    callGas('getPublicFormConfig')
      .then((cfg) => {
        if (!active || !cfg) return;
        if (cfg.branding) {
          handleBrandingUpdated(cfg.branding);
        } else if (cfg.logoDataUri) {
          setLogoSrc(cfg.logoDataUri);
          updateFavicon(cfg.logoDataUri);
        }
        if (cfg.copyrightUrl) setCopyrightUrl(cfg.copyrightUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [handleBrandingUpdated]);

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
          branding={branding}
          onLogout={handleLogout}
        />

        <main>
          {isAdmin ? (
            <AdminDashboardPage
              token={adminToken}
              currentUser={adminUser}
              branding={branding}
              onAuthChange={handleAuthChange}
              onBrandingUpdated={handleBrandingUpdated}
            />
          ) : (
            <UserSubmissionPage
              copyrightTemplateUrl={copyrightUrl}
              branding={branding}
            />
          )}
        </main>

        <PortalFooter isAdmin={isAdmin} branding={branding} />
      </div>
    </div>
  );
}
