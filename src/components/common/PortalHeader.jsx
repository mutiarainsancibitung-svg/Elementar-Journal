import React from 'react';
import { motion } from 'framer-motion';
import { FALLBACK_LOGO_URL } from '../../config/api';

export default function PortalHeader({ logoSrc }) {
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

      <div className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.08em] text-slate-600 shadow-sm">
        <span className="h-2 w-2 rounded-md bg-emerald-500" />
        <span>Form Bukti Pembayaran Artikel</span>
      </div>
    </motion.header>
  );
}
