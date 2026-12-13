import React from 'react';

export default function StatusPill({ value }) {
  const text = value || 'Belum diproses';
  let cls = 'border-slate-200 bg-slate-100 text-slate-600';

  if (
    text === 'Diterima' ||
    text === 'LoA Terbit' ||
    text === 'Invoice Terbit' ||
    text === 'Kuitansi Terbit' ||
    text.startsWith('Terkirim -')
  ) {
    cls = 'border-emerald-200 bg-emerald-50 text-emerald-700';
  } else if (text.startsWith('Gagal')) {
    cls = 'border-rose-200 bg-rose-50 text-rose-700';
  } else if (text.startsWith('Menunggu')) {
    cls = 'border-amber-200 bg-amber-50 text-amber-800';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-bold ${cls}`}
    >
      {text === 'Menunggu Proses' && (
        <span className="h-2 w-2 animate-pulse rounded-sm bg-amber-500" />
      )}
      <span>{text}</span>
    </span>
  );
}
