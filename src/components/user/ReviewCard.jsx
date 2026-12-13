import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Eye, ShieldCheck } from 'lucide-react';
import { formatRupiahInput } from '../../config/api';
import StatusAlert from '../common/StatusAlert';

export default function ReviewCard({
  submission,
  confirmed,
  onConfirmChange,
  onPreviewFile,
  onBack,
  onSubmit,
  submitting,
  errorMessage
}) {
  if (!submission) return null;

  const corresponding =
    submission.authors.find((a) => a.corresponding) || submission.authors[0];

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:p-7"
    >
      <div>
        <h2 className="m-0 text-lg font-extrabold text-elementar-navy">
          Periksa Kembali Data Pengajuan
        </h2>
        <p className="mt-1 mb-0 text-xs text-slate-500">
          Pastikan seluruh informasi dan dokumen sudah benar. Setelah pengajuan dikirim, data tidak dapat diubah melalui formulir ini.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200">
        <div className="grid grid-cols-1 gap-1 border-b border-slate-100 px-4 py-3 text-xs sm:grid-cols-[210px_1fr] sm:gap-4">
          <div className="font-bold text-slate-500">Email</div>
          <div className="break-words font-semibold text-elementar-navy">
            {submission.email}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1 border-b border-slate-100 px-4 py-3 text-xs sm:grid-cols-[210px_1fr] sm:gap-4">
          <div className="font-bold text-slate-500">Judul Artikel</div>
          <div className="break-words font-semibold text-elementar-navy">
            {submission.title}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1 border-b border-slate-100 px-4 py-3 text-xs sm:grid-cols-[210px_1fr] sm:gap-4">
          <div className="font-bold text-slate-500">Daftar Penulis</div>
          <div className="font-semibold text-elementar-navy">
            <ol className="m-0 list-decimal space-y-1 pl-4">
              {submission.authors.map((a, idx) => (
                <li key={idx}>
                  {a.name} &mdash; {a.institution}
                  {a.corresponding && (
                    <span className="ml-1.5 inline-block rounded-lg bg-blue-50 px-2 py-0.5 text-[10px] font-extrabold text-elementar-blue">
                      Corresponding
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1 border-b border-slate-100 px-4 py-3 text-xs sm:grid-cols-[210px_1fr] sm:gap-4">
          <div className="font-bold text-slate-500">Corresponding Author</div>
          <div className="break-words font-semibold text-elementar-navy">
            {corresponding?.name || '-'}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1 border-b border-slate-100 px-4 py-3 text-xs sm:grid-cols-[210px_1fr] sm:gap-4">
          <div className="font-bold text-slate-500">
            Institusi Corresponding Author
          </div>
          <div className="break-words font-semibold text-elementar-navy">
            {corresponding?.institution || '-'}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1 border-b border-slate-100 px-4 py-3 text-xs sm:grid-cols-[210px_1fr] sm:gap-4">
          <div className="font-bold text-slate-500">Nominal Yang Dibayarkan</div>
          <div className="break-words font-semibold text-elementar-navy">
            {formatRupiahInput(submission.amount) || submission.amount}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1 border-b border-slate-100 px-4 py-3 text-xs sm:grid-cols-[210px_1fr] sm:gap-4">
          <div className="font-bold text-slate-500">Bukti Pembayaran</div>
          <div>
            <button
              type="button"
              onClick={() => onPreviewFile('payment')}
              className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-extrabold text-elementar-blue transition hover:bg-blue-100"
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="break-all">{submission.paymentFile.name}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1 px-4 py-3 text-xs sm:grid-cols-[210px_1fr] sm:gap-4">
          <div className="font-bold text-slate-500">
            Surat Pernyataan Hak Cipta
          </div>
          <div>
            <button
              type="button"
              onClick={() => onPreviewFile('copyright')}
              className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-extrabold text-elementar-blue transition hover:bg-blue-100"
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="break-all">{submission.copyrightFile.name}</span>
            </button>
          </div>
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => onConfirmChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-elementar-blue"
        />
        <span>
          Saya telah memeriksa seluruh rangkuman di atas dan menyatakan bahwa data serta dokumen yang saya kirim sudah benar. Saya memahami bahwa setelah menekan tombol konfirmasi, pengajuan tidak dapat diubah kembali melalui formulir.
        </span>
      </label>

      {errorMessage && <StatusAlert variant="error">{errorMessage}</StatusAlert>}

      <div className="flex flex-col-reverse justify-between gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs font-extrabold text-slate-600 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali Perbaiki Data</span>
        </button>
        <button
          type="button"
          disabled={!confirmed || submitting}
          onClick={onSubmit}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1D5BC1] via-elementar-blue to-elementar-teal px-6 py-3 text-xs font-extrabold text-white shadow-md transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
        >
          <ShieldCheck className="h-4 w-4" />
          <span>{submitting ? 'Mengirim...' : 'Konfirmasi & Kirim Pengajuan'}</span>
        </button>
      </div>
    </motion.section>
  );
}
