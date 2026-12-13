import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Clock, ExternalLink, Eye, Play, UserCheck, X, Zap } from 'lucide-react';
import { PUBLICATION_MONTHS, safeDriveUrl } from '../../config/api';
import StatusAlert from '../common/StatusAlert';
import StatusPill from './StatusPill';

export default function AdminEditorModal({
  record,
  busy,
  feedback,
  onClose,
  onPreviewDoc,
  onQueueVerification,
  onExecuteAll
}) {
  const [actions, setActions] = useState({ invoice: true, receipt: true, loa: true });
  const [volume, setVolume] = useState('');
  const [issue, setIssue] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!record) return;
    const invBusyOrDone =
      record.invoiceStatus === 'Invoice Terbit' || record.invoiceStatus === 'Menunggu Proses';
    const recBusyOrDone =
      record.receiptStatus === 'Kuitansi Terbit' || record.receiptStatus === 'Menunggu Proses';
    const loaBusyOrDone =
      record.loaStatus === 'LoA Terbit' || record.loaStatus === 'Menunggu Proses';

    setActions({
      invoice: !invBusyOrDone,
      receipt: !recBusyOrDone,
      loa: !loaBusyOrDone
    });
    setVolume(record.volume || '');
    setIssue(record.issue || '');
    setMonth(record.publicationMonth || '');
    setYear(record.publicationYear || '');
    setLocalError('');
  }, [record]);

  useEffect(() => {
    if (!record) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [record, onClose]);

  if (!record) return null;

  const invDone = record.invoiceStatus === 'Invoice Terbit';
  const invQueued = record.invoiceStatus === 'Menunggu Proses';
  const recDone = record.receiptStatus === 'Kuitansi Terbit';
  const recQueued = record.receiptStatus === 'Menunggu Proses';
  const loaDone = record.loaStatus === 'LoA Terbit';
  const loaQueued = record.loaStatus === 'Menunggu Proses';

  const invLocked = invDone || invQueued;
  const recLocked = recDone || recQueued;
  const loaLocked = loaDone || loaQueued;

  const allCompleted =
    invDone &&
    recDone &&
    loaDone &&
    String(record.loaEmail || '').startsWith('Terkirim -') &&
    String(record.invoiceEmail || '').startsWith('Terkirim -') &&
    String(record.receiptEmail || '').startsWith('Terkirim -');

  const docs = [
    { label: 'Bukti Pembayaran', url: safeDriveUrl(record.paymentUrl) },
    { label: 'Surat Pernyataan Hak Cipta', url: safeDriveUrl(record.copyrightUrl) },
    { label: 'PDF LoA', url: safeDriveUrl(record.loaPdfUrl) },
    { label: 'PDF Invoice', url: safeDriveUrl(record.invoicePdfUrl) },
    { label: 'PDF Kuitansi', url: safeDriveUrl(record.receiptPdfUrl) }
  ].filter((d) => Boolean(d.url));

  const verificationLinks = [
    { label: 'Link Verifikasi LoA', url: record.loaStatusUrl },
    { label: 'Link Verifikasi Invoice', url: record.invoiceStatusUrl },
    { label: 'Link Verifikasi Kuitansi', url: record.receiptStatusUrl }
  ].filter((item) => /^https?:\/\//i.test(String(item.url || '').trim()));

  const alertMessage = localError || (feedback && feedback.text);
  const alertVariant = localError
    ? 'error'
    : feedback && feedback.type === 'ok'
    ? 'success'
    : 'error';

  function validatePublicationIfNeeded(needsLoa) {
    const updates = {
      volume: volume.trim(),
      issue: issue.trim(),
      publicationMonth: month.trim(),
      publicationYear: year.trim()
    };
    if (
      needsLoa &&
      !loaDone &&
      (!updates.volume || !updates.issue || !updates.publicationMonth || !updates.publicationYear)
    ) {
      setLocalError(
        'Lengkapi Volume, Issue, Bulan Terbit, dan Tahun Terbit sebelum menyimpan verifikasi LoA.'
      );
      return null;
    }
    return updates;
  }

  function handleQuickVerifySave() {
    setLocalError('');
    if (!actions.invoice && !actions.receipt && !actions.loa) {
      setLocalError('Pilih minimal satu dokumen (Invoice, Kuitansi, atau LoA) untuk diverifikasi.');
      return;
    }
    const updates = validatePublicationIfNeeded(actions.loa);
    if (!updates) return;
    onQueueVerification(actions, updates);
  }

  function handleSyncFallback() {
    setLocalError('');
    const updates = validatePublicationIfNeeded(true);
    if (!updates) return;
    onExecuteAll(updates);
  }

  const toggleAction = (key) => {
    setLocalError('');
    setActions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-40 overflow-y-auto bg-[#0C1D32]/75 p-3 sm:p-6"
      >
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          className="mx-auto my-4 w-full max-w-3xl space-y-5 rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
        >
          {/* Modal Header */}
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="m-0 text-lg font-extrabold text-elementar-navy">
                Verifikasi {record.registration}
              </h2>
              <p className="mt-0.5 mb-0 text-xs text-slate-500">
                Verifikasi dan simpan dengan cepat — generate PDF &amp; pengiriman email berjalan otomatis di latar belakang.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup editor"
              className="rounded-xl bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Info Pengajuan */}
          <div className="space-y-1.5 rounded-xl bg-[#F4F8FC] p-4 text-xs leading-relaxed text-slate-600">
            <div className="font-extrabold text-elementar-navy">{record.title}</div>
            <div>Penulis: {(record.authors || []).join(', ') || '-'}</div>
            <div>
              Corresponding: <b>{record.correspondingAuthor || '-'}</b> ({record.correspondingInstitution || '-'})
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span>Email: <b>{record.email}</b></span>
              <span>Nominal: <b>{record.amount || '-'}</b></span>
              <span>Pengajuan: {record.timestamp || '-'}</span>
            </div>
            {record.verifiedBy && (
              <div className="inline-flex items-center gap-1.5 pt-1 text-[11px] font-bold text-elementar-teal">
                <UserCheck className="h-3.5 w-3.5" />
                <span>Diverifikasi oleh: {record.verifiedBy}</span>
              </div>
            )}
          </div>

          {/* Pratinjau Dokumen */}
          <div>
            <div className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-500">
              Dokumen Tersimpan di Drive
            </div>
            <div className="flex flex-wrap gap-2">
              {docs.length === 0 ? (
                <span className="text-xs text-slate-400">Belum ada dokumen tersedia.</span>
              ) : (
                docs.map((doc) => (
                  <button
                    key={doc.label}
                    type="button"
                    onClick={() => onPreviewDoc(doc)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-elementar-blue transition hover:bg-blue-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{doc.label}</span>
                  </button>
                ))
              )}
            </div>
            {verificationLinks.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {verificationLinks.map((item) => (
                  <a
                    key={item.label}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-[11px] font-bold text-elementar-teal transition hover:bg-teal-100/70"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>{item.label}</span>
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Ringkasan Status Saat Ini */}
          <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-3">
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase text-slate-400">Invoice</div>
              <StatusPill value={record.invoiceStatus} />
              <div className="truncate text-[11px] text-slate-500" title={record.invoiceEmail}>
                {record.invoiceEmail || 'Belum dikirim'}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase text-slate-400">Kuitansi</div>
              <StatusPill value={record.receiptStatus} />
              <div className="truncate text-[11px] text-slate-500" title={record.receiptEmail}>
                {record.receiptEmail || 'Belum dikirim'}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase text-slate-400">LoA</div>
              <StatusPill value={record.loaStatus} />
              <div className="truncate text-[11px] text-slate-500" title={record.loaEmail}>
                {record.loaEmail || 'Belum dikirim'}
              </div>
            </div>
          </div>

          {/* Form Verifikasi Cepat */}
          <section className="space-y-4 rounded-xl border border-blue-200/80 bg-blue-50/30 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-black uppercase tracking-wider text-elementar-navy">
                Pilih Dokumen untuk Diverifikasi &amp; Diterbitkan Otomatis
              </div>
              {(invQueued || recQueued || loaQueued) && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[10px] font-extrabold text-amber-800">
                  <Clock className="h-3 w-3 animate-spin" />
                  <span>Sedang diproses di latar belakang</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                  invLocked
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100/70 opacity-75'
                    : actions.invoice
                    ? 'border-elementar-blue bg-white shadow-sm'
                    : 'border-slate-200 bg-white/70'
                }`}
              >
                <input
                  type="checkbox"
                  checked={invLocked ? true : actions.invoice}
                  disabled={invLocked || busy}
                  onChange={() => toggleAction('invoice')}
                  className="mt-0.5 h-4 w-4 accent-elementar-blue"
                />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-elementar-navy">01 · Invoice</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {invDone
                      ? 'Sudah terbit'
                      : invQueued
                      ? 'Menunggu proses...'
                      : 'Terbitkan & kirim email'}
                  </div>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                  recLocked
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100/70 opacity-75'
                    : actions.receipt
                    ? 'border-elementar-blue bg-white shadow-sm'
                    : 'border-slate-200 bg-white/70'
                }`}
              >
                <input
                  type="checkbox"
                  checked={recLocked ? true : actions.receipt}
                  disabled={recLocked || busy}
                  onChange={() => toggleAction('receipt')}
                  className="mt-0.5 h-4 w-4 accent-elementar-blue"
                />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-elementar-navy">02 · Kuitansi</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {recDone
                      ? 'Sudah terbit'
                      : recQueued
                      ? 'Menunggu proses...'
                      : 'Terbitkan & kirim email'}
                  </div>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                  loaLocked
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100/70 opacity-75'
                    : actions.loa
                    ? 'border-elementar-blue bg-white shadow-sm'
                    : 'border-slate-200 bg-white/70'
                }`}
              >
                <input
                  type="checkbox"
                  checked={loaLocked ? true : actions.loa}
                  disabled={loaLocked || busy}
                  onChange={() => toggleAction('loa')}
                  className="mt-0.5 h-4 w-4 accent-elementar-blue"
                />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-elementar-navy">03 · Verifikasi LoA</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {loaDone
                      ? 'Sudah terbit'
                      : loaQueued
                      ? 'Menunggu proses...'
                      : 'Terima & terbitkan LoA'}
                  </div>
                </div>
              </label>
            </div>

            {!loaDone && (actions.loa || !loaLocked) && (
              <div className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[10px] font-black uppercase text-slate-500">
                    Volume LoA
                  </label>
                  <input
                    type="text"
                    value={volume}
                    disabled={loaLocked || busy}
                    onChange={(e) => setVolume(e.target.value)}
                    placeholder="Contoh: 5"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-elementar-blue disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-black uppercase text-slate-500">
                    Issue LoA
                  </label>
                  <input
                    type="text"
                    value={issue}
                    disabled={loaLocked || busy}
                    onChange={(e) => setIssue(e.target.value)}
                    placeholder="Contoh: 2"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-elementar-blue disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-black uppercase text-slate-500">
                    Bulan Terbit
                  </label>
                  <select
                    value={month}
                    disabled={loaLocked || busy}
                    onChange={(e) => setMonth(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-elementar-blue disabled:bg-slate-100"
                  >
                    <option value="">Pilih bulan</option>
                    {PUBLICATION_MONTHS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-black uppercase text-slate-500">
                    Tahun Terbit
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={year}
                    disabled={loaLocked || busy}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="2026"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-elementar-blue disabled:bg-slate-100"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {!allCompleted && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSyncFallback}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Jalankan Antrian Sekarang (Sinkron)</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy || (invLocked && recLocked && loaLocked)}
                onClick={handleQuickVerifySave}
                className="ml-auto inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#1D5BC1] via-elementar-blue to-elementar-teal px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
              >
                {invLocked && recLocked && loaLocked ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Sudah Diverifikasi / Dalam Antrian</span>
                  </>
                ) : (
                  <>
                    <Zap className="h-4 w-4" />
                    <span>{busy ? 'Menyimpan...' : 'Verifikasi & Simpan (Proses Otomatis)'}</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {alertMessage && <StatusAlert variant={alertVariant}>{alertMessage}</StatusAlert>}

          <div className="flex justify-end border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
            >
              Tutup
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
