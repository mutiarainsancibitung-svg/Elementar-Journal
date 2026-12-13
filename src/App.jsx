import React, { useEffect, useState } from 'react';
import { callGas, FALLBACK_LOGO_URL } from './config/api';
import PortalFooter from './components/common/PortalFooter';
import PortalHeader from './components/common/PortalHeader';
import UserSubmissionPage from './pages/UserSubmissionPage';

export default function App() {
  const [logoSrc, setLogoSrc] = useState(FALLBACK_LOGO_URL);
  const [copyrightUrl, setCopyrightUrl] = useState('');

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

  return (
    <div className="min-h-screen px-3 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto w-full max-w-5xl space-y-5">
        <PortalHeader logoSrc={logoSrc} />

        <main>
          <UserSubmissionPage copyrightTemplateUrl={copyrightUrl} />
        </main>

        <PortalFooter />
      </div>
    </div>
  );
}
