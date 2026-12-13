import React from 'react';
import { RefreshCw, Search } from 'lucide-react';
import StatusPill from './StatusPill';

export default function SubmissionsTable({
  records,
  totalFiltered,
  loading,
  errorMessage,
  searchText,
  onSearchChange,
  onRefresh,
  onManage
}) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-soft sm:p-6">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="m-0 text-base font-extrabold text-elementar-navy sm:text-lg">
            Daftar Pengajuan Artikel
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Menampilkan {records.length} dari {totalFiltered || 0} pengajuan.
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto sm:min-w-[340px] lg:min-w-[400px]">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari registrasi, judul, penulis, atau email..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-elementar-blue focus:ring-4 focus:ring-blue-500/10"
            />
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-extrabold text-elementar-blue shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Perbarui</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[10px] font-black uppercase tracking-wider text-slate-500">
                <th className="px-3.5 py-3">Registrasi</th>
                <th className="px-3.5 py-3">Artikel &amp; Penulis</th>
                <th className="px-3.5 py-3">Verifikasi</th>
                <th className="px-3.5 py-3">LoA</th>
                <th className="px-3.5 py-3">Invoice</th>
                <th className="px-3.5 py-3">Kuitansi</th>
                <th className="px-3.5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading && records.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Memuat data pengajuan...
                  </td>
                </tr>
              ) : errorMessage ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-rose-600">
                    {errorMessage}
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Belum ada pengajuan atau data tidak ditemukan.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.registration} className="transition hover:bg-slate-50/70">
                    <td className="px-3.5 py-3.5 align-top">
                      <div className="whitespace-nowrap font-extrabold text-elementar-blue">
                        {r.registration}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {r.timestamp}
                      </div>
                    </td>
                    <td className="min-w-[220px] max-w-xs px-3.5 py-3.5 align-top">
                      <div className="font-bold leading-snug text-elementar-navy">{r.title}</div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {(r.authors || []).join(', ') || 'Nama penulis tidak tersedia'}
                      </div>
                      <div className="text-[11px] text-slate-400">{r.email}</div>
                    </td>
                    <td className="px-3.5 py-3.5 align-top">
                      <StatusPill value={r.verification} />
                      {r.verifiedBy && (
                        <div className="mt-1 text-[10px] font-medium text-slate-400">
                          Oleh: {r.verifiedBy}
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-3.5 align-top">
                      <StatusPill value={r.loaStatus} />
                      {String(r.loaEmail || '').startsWith('Terkirim -') && (
                        <div className="mt-1 text-[10px] font-bold text-emerald-700">
                          Email terkirim
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-3.5 align-top">
                      <StatusPill value={r.invoiceStatus} />
                      {String(r.invoiceEmail || '').startsWith('Terkirim -') && (
                        <div className="mt-1 text-[10px] font-bold text-emerald-700">
                          Email terkirim
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-3.5 align-top">
                      <StatusPill value={r.receiptStatus} />
                      {String(r.receiptEmail || '').startsWith('Terkirim -') && (
                        <div className="mt-1 text-[10px] font-bold text-emerald-700">
                          Email terkirim
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-3.5 text-right align-top">
                      <button
                        type="button"
                        onClick={() => onManage(r)}
                        className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-extrabold text-elementar-blue transition hover:bg-blue-100"
                      >
                        Kelola
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
