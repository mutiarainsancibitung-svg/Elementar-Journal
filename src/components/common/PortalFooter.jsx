import React from 'react';
import { DEFAULT_BRANDING } from '../../config/api';

export default function PortalFooter({ isAdmin = false, branding = DEFAULT_BRANDING }) {
  const journalName = branding?.journalName || DEFAULT_BRANDING.journalName;
  const journalSubtitle = branding?.journalSubtitle || DEFAULT_BRANDING.journalSubtitle;

  return (
    <footer className="pt-3 text-center text-[11px] leading-relaxed text-slate-500">
      {isAdmin ? (
        <span>
          {journalName} &middot; {journalSubtitle} &middot; Sistem Administrasi Redaksi
        </span>
      ) : (
        <>
          <strong className="font-bold text-slate-600">
            {journalName} &middot; {journalSubtitle}
          </strong>
          <br />
          Pendidikan Guru Madrasah Ibtidaiyah - Fakultas Ilmu Tarbiyah dan Keguruan
          <br />
          UIN Syarif Hidayatullah Jakarta &middot; &copy; 2026
        </>
      )}
    </footer>
  );
}
