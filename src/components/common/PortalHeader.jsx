import React from 'react';
import { motion } from 'framer-motion';
import { FileText, LogOut, ShieldCheck } from 'lucide-react';
import { FALLBACK_LOGO_URL } from '../../config/api';

export default function PortalHeader({
  logoSrc,
  activeRoute,
  onNavigate,
  isAdminLoggedIn,
  onLogout
}) {
  const isAdmin = activeRoute === 'admin';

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
          alt="Logo ELEMENTAR"
          className="h-12 w-12 rounded-xl border border-slate-200 bg-white p-1.5 object-contain shadow-sm"
        />
        <div>
          <div className="text-xs font-black tracking-[0.08em] text-elementar-navy">
            ELEMENTAR
          </div>
          <div className="mt-0.5 text-[10px] font-bold tracking-[0.04em] text-slate-500">
            JURNAL PENDIDIKAN DASAR
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <nav
          aria-label="Navigasi Portal"
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
        >
          <button
            type="button"
            onClick={() => onNavigate('user')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              !isAdmin
                ? 'bg-gradient-to-r from-[#1D5BC1] via-elementar-blue to-elementar-teal text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-elementar-navy'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Form Pengajuan</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              isAdmin
                ? 'bg-gradient-to-r from-[#1D5BC1] via-elementar-blue to-elementar-teal text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-elementar-navy'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Dashboard Admin</span>
          </button>
        </nav>

        {!isAdmin ? (
          <div className="hidden md:inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.08em] text-slate-600 shadow-sm">
            <span className="h-2 w-2 rounded-md bg-emerald-500" />
            <span>Form Bukti Pembayaran Artikel</span>
          </div>
        ) : (
          isAdminLoggedIn && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-elementar-navy shadow-sm transition hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          )
        )}
      </div>
    </motion.header>
  );
}
