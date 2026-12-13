import React from 'react';
import { motion } from 'framer-motion';
import { LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { DEFAULT_BRANDING, FALLBACK_LOGO_URL } from '../../config/api';

export default function PortalHeader({
  logoSrc,
  isAdmin = false,
  isStatus = false,
  isAdminLoggedIn = false,
  currentUser = null,
  branding = DEFAULT_BRANDING,
  onLogout
}) {
  const journalName = branding?.journalName || DEFAULT_BRANDING.journalName;
  const journalSubtitle = branding?.journalSubtitle || DEFAULT_BRANDING.journalSubtitle;
  return (
    <motion.header
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="flex flex-wrap items-center justify-between gap-4"
    >
      <div className="flex items-center gap-3">
        <img
          src={logoSrc || FALLBACK_LOGO_URL}
          onError={(e) => {
            if (e.currentTarget.src !== FALLBACK_LOGO_URL) {
              e.currentTarget.src = FALLBACK_LOGO_URL;
            }
          }}
          alt={`Logo ${journalName}`}
          className="h-12 w-12 rounded-xl border border-slate-200 bg-white p-1.5 object-contain shadow-sm"
        />
        <div>
          <div className="text-xs font-black tracking-[0.08em] text-elementar-navy uppercase">
            {journalName}
          </div>
          <div className="mt-0.5 text-[10px] font-bold tracking-[0.04em] text-slate-500 uppercase">
            {journalSubtitle}
          </div>
        </div>
      </div>

      {!isAdmin ? (
        <div className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.08em] text-slate-600 shadow-sm">
          <span className="h-2 w-2 rounded-md bg-emerald-500" />
          <span>{isStatus ? 'Verifikasi Dokumen Resmi' : 'Form Bukti Pembayaran Artikel'}</span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="hidden sm:inline text-[11px] font-black uppercase tracking-wider text-slate-600">
            Editorial Control Center
          </span>
          {isAdminLoggedIn && currentUser && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-extrabold ${
                currentUser.role === 'Superadmin'
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
                  : 'border-teal-200 bg-teal-50 text-teal-800'
              }`}
            >
              {currentUser.role === 'Superadmin' ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <UserCheck className="h-3.5 w-3.5" />
              )}
              <span>{currentUser.name || currentUser.username}</span>
              <span className="opacity-70">({currentUser.role})</span>
            </span>
          )}
          {isAdminLoggedIn && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-elementar-navy shadow-sm transition hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          )}
        </div>
      )}
    </motion.header>
  );
}
