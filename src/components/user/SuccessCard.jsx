import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, CheckCircle2, Copy, RotateCcw } from 'lucide-react';

export default function SuccessCard({ result, onReset }) {
  const [copied, setCopied] = useState(false);

  if (!result) return null;

  async function handleCopy() {
    if (!result.registration) return;
    try {
      await navigator.clipboard.writeText(result.registration);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.98, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-4 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 shadow-soft sm:p-8"
    >
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-600 text-white">
        <CheckCircle2 className="h-6 w-6" />
      </div>

      <div>
        <h2 className="m-0 text-xl font-black text-emerald-900">
          Pengajuan Berhasil Dikirim
        </h2>
        <p className="mt-1 mb-0 text-xs leading-relaxed text-emerald-800 sm:text-sm">
          Data pengajuan telah tercatat pada sistem ELEMENTAR. Simpan nomor registrasi berikut untuk referensi komunikasi dengan admin redaksi.
        </p>
      </div>

      <div className="inline-flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-white px-4 py-3 shadow-sm">
        <span className="text-lg font-black tracking-wide text-emerald-700">
          {result.registration}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Tersalin' : 'Salin'}</span>
        </button>
      </div>

      <p className="m-0 text-xs text-slate-600">
        Email: {result.email} &middot; Dikirim: {result.timestamp}
      </p>

      <div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-xs font-extrabold text-emerald-800 transition hover:bg-emerald-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Buat Pengajuan Baru</span>
        </button>
      </div>
    </motion.section>
  );
}
