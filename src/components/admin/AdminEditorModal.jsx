import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Eye, X } from 'lucide-react';
import { PUBLICATION_MONTHS, safeDriveUrl } from '../../config/api';
import StatusAlert from '../common/StatusAlert';

export default function AdminEditorModal({
  record,
  busy,
  feedback,
  onClose,
  onPreviewDoc,
  onIssueLoA,
  onSendInvoice,
  onSendReceipt,
  onExecuteAll
}) {
  const [panel, setPanel] = useState('choices');
  const [allToggle, setAllToggle] = useState(false);

  const [volume, setVolume] = useState('');
  const [issue, setIssue] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');

  const [allVolume, setAllVolume] = useState('');
  const [allIssue, setAllIssue] = useState('');
  const [allMonth, setAllMonth] = useState('');
  const [allYear, setAllYear] = useState('');

  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!record) return;
    setPanel('choices');
    setAllToggle(false);
    setVolume(record.volume || '');
    setIssue(record.issue || '');
    setMonth(record.publicationMonth || '');
    setYear(record.publicationYear || '');
    setAllVolume(record.volume || '');
    setAllIssue(record.issue || '');
    setAllMonth(record.publicationMonth || '');
    setAllYear(record.publicationYear || '');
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

  const loaDone = record.loaStatus === 'LoA Terbit';
  const invoiceDone = record.invoiceStatus === 'Invoice Terbit';
  const receiptDone = record.receiptStatus === 'Kuitansi Terbit';
  const allDone =
    loaDone &&
    invoiceDone &&
    receiptDone &&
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

  const alertMessage = localError || (feedback && feedback.text);
  const alertVariant = localError ? 'error' : feedback && feedback.type === 'ok' ? 'success' : 'error';

  function handleIssueLoA() {
    setLocalError('');
    const updates = {
      volume: volume.trim(),
      issue: issue.trim(),
      publicationMonth: month.trim(),
      publicationYear: year.trim()
    };
    if (!updates.volume || !updates.issue || !updates.publicationMonth || !updates.publicationYear) {
      setLocalError(
        'Lengkapi Volume, Issue, Bulan Terbit, dan Tahun Terbit sebelum menerbitkan LoA.'
      );
      return;
    }
    onIssueLoA(updates);
  }

  function handleRunAll() {
    setLocalError('');
    const updates = {
      volume: allVolume.trim(),
      issue: allIssue.trim(),
      publicationMonth: allMonth.trim(),
      publicationYear: allYear.trim()
    };
    if (
      !loaDone &&
      (!updates.volume || !updates.issue || !updates.publicationMonth || !updates.publicationYear)
    ) {
      setLocalError(
        'Lengkapi Volume, Issue, Bulan Terbit, dan Tahun Terbit LoA sebelum menjalankan semua proses.'
      );
      return;
    }
    onExecuteAll(updates);
  }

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
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="m-0 text-lg font-extrabold text-elementar-navy">
                Kelola {record.registration}
              </h2>
              <p className="mt-0.5 mb-0 text-xs text-slate-500">
                Periksa dokumen dan lengkapi data administrasi artikel.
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

          <div className="space-y-1 rounded-xl bg-[#F4F8FC] p-4 text-xs leading-relaxed text-slate-600">
            <div className="font-extrabold text-elementar-navy">{record.title}</div>
            <div>Penulis: {(record.authors || []).join(', ') || '-'}</div>
            <div>Corresponding Author: {record.correspondingAuthor || '-'}</div>
            <div>Asal Institusi: {record.correspondingInstitution || '-'}</div>
            <div>Email: {record.email}</div>
            <div>Nominal: {record.amount || '-'}</div>
            <div>Pengajuan: {record.timestamp || '-'}</div>
          </div>

          <div>
            <div className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-500">
              Dokumen yang Diunggah / Tersimpan di Drive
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
          </div>

          {panel === 'choices' && (
            <>
              <div>
                <div className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Pilih Tindakan
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    disabled={invoiceDone || busy}
                    onClick={() => {
                      setLocalError('');
                      setPanel('invoice');
                    }}
                    className="rounded-xl border border-slate-200 bg-blue-50/50 p-3.5 text-left transition hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="text-xs font-extrabold text-elementar-blue">
                      {invoiceDone ? '01 · Invoice sudah terbit' : '01 · Kirim Invoice'}
                    </div>
                    <p className="mt-1 mb-0 text-[11px] text-slate-500">
                      {invoiceDone
                        ? 'Penerbitan ulang dinonaktifkan.'
                        : 'Terbitkan PDF Invoice dan kirim ke email penulis.'}
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={receiptDone || busy}
                    onClick={() => {
                      setLocalError('');
                      setPanel('receipt');
                    }}
                    className="rounded-xl border border-slate-200 bg-blue-50/50 p-3.5 text-left transition hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="text-xs font-extrabold text-elementar-blue">
                      {receiptDone ? '02 · Kuitansi sudah terbit' : '02 · Terbitkan Kuitansi'}
                    </div>
                    <p className="mt-1 mb-0 text-[11px] text-slate-500">
                      {receiptDone
                        ? 'Penerbitan ulang dinonaktifkan.'
                        : 'Terbitkan PDF Kuitansi dan kirim ke email penulis.'}
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={loaDone || busy}
                    onClick={() => {
                      setLocalError('');
                      setPanel('loa');
                    }}
                    className="rounded-xl border border-slate-200 bg-blue-50/50 p-3.5 text-left transition hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="text-xs font-extrabold text-elementar-blue">
                      {loaDone ? '03 · LoA sudah terbit' : '03 · Verifikasi & LoA'}
                    </div>
                    <p className="mt-1 mb-0 text-[11px] text-slate-500">
                      {loaDone
                        ? 'Validasi selesai.'
                        : 'Isi data publikasi lalu terbitkan LoA.'}
                    </p>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <label className="flex cursor-pointer items-start gap-2.5 text-xs">
                  <input
                    type="checkbox"
                    checked={allToggle}
                    disabled={allDone || busy}
                    onChange={(e) => {
                      setAllToggle(e.target.checked);
                      setLocalError('');
                    }}
                    className="mt-0.5 h-4 w-4 accent-elementar-blue"
                  />
                  <div>
                    <div className="font-extrabold text-elementar-navy">
                      Eksekusi Semua Proses (Invoice &rarr; Kuitansi &rarr; LoA)
                    </div>
                    <p className="mt-0.5 mb-0 text-[11px] text-slate-500">
                      Dokumen yang sudah lengkap tidak akan diterbitkan ulang.
                    </p>
                  </div>
                </label>

                {allToggle && (
                  <div className="mt-4 space-y-3 border-t border-slate-200 pt-3">
                    <p className="m-0 text-[11px] leading-relaxed text-slate-600">
                      Urutan proses: Terbitkan Invoice &rarr; terbitkan Kuitansi &rarr; verifikasi dan terbitkan LoA. Nomor LoA disiapkan lebih dahulu agar tetap tercantum pada Kuitansi.
                    </p>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-[10px] font-black uppercase text-slate-500">
                          Volume LoA
                        </label>
                        <input
                          type="text"
                          value={allVolume}
                          onChange={(e) => setAllVolume(e.target.value)}
                          placeholder="Contoh: 5"
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-elementar-blue"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-black uppercase text-slate-500">
                          Issue LoA
                        </label>
                        <input
                          type="text"
                          value={allIssue}
                          onChange={(e) => setAllIssue(e.target.value)}
                          placeholder="Contoh: 2"
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-elementar-blue"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-black uppercase text-slate-500">
                          Bulan Terbit
                        </label>
                        <select
                          value={allMonth}
                          onChange={(e) => setAllMonth(e.target.value)}
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-elementar-blue"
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
                          value={allYear}
                          onChange={(e) => setAllYear(e.target.value)}
                          placeholder="2026"
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-elementar-blue"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={allDone || busy}
                        onClick={handleRunAll}
                        className="rounded-xl bg-gradient-to-r from-[#1D5BC1] via-elementar-blue to-elementar-teal px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition disabled:opacity-50"
                      >
                        Jalankan Semua Proses
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {panel === 'loa' && (
            <section className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="text-xs font-black uppercase tracking-wider text-elementar-navy">
                Verifikasi &amp; Penerbitan LoA
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[10px] font-black uppercase text-slate-500">
                    Volume
                  </label>
                  <input
                    type="text"
                    value={volume}
                    onChange={(e) => setVolume(e.target.value)}
                    placeholder="Contoh: 5"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-elementar-blue"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-black uppercase text-slate-500">
                    Issue
                  </label>
                  <input
                    type="text"
                    value={issue}
                    onChange={(e) => setIssue(e.target.value)}
                    placeholder="Contoh: 2"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-elementar-blue"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-black uppercase text-slate-500">
                    Bulan Terbit
                  </label>
                  <select
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-elementar-blue"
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
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="2026"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-elementar-blue"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-900">
                Nomor surat dibuat dari satu urutan induk pada sheet Data Nomor Surat. Setiap penerbitan LoA, Invoice, atau Kuitansi memperoleh nomor berikutnya sesuai urutan tindakan admin.
              </div>

              <div className="rounded-xl bg-white p-3 text-xs leading-relaxed text-slate-600">
                <div><b>Nomor Surat LoA:</b> {record.loaNumber || '-'}</div>
                <div><b>Status Verifikasi:</b> {record.verification || 'Menunggu'}</div>
                <div><b>Status LoA:</b> {record.loaStatus || 'Belum terbit'}</div>
                <div><b>Status Email LoA:</b> {record.loaEmail || 'Belum diproses'}</div>
                {loaDone && !String(record.loaEmail || '').startsWith('Terkirim -') && (
                  <small className="block pt-1 text-slate-500">
                    Untuk mengirim ulang email, kosongkan status email LoA pada kolom V di Spreadsheet.
                  </small>
                )}
              </div>

              <div className="flex justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLocalError('');
                    setPanel('choices');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Kembali</span>
                </button>
                <button
                  type="button"
                  disabled={loaDone || busy}
                  onClick={handleIssueLoA}
                  className="rounded-xl bg-elementar-blue px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50"
                >
                  {loaDone ? 'LoA Sudah Diterbitkan' : 'Verifikasi dan Terbitkan LoA'}
                </button>
              </div>
            </section>
          )}

          {panel === 'invoice' && (
            <section className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="text-xs font-black uppercase tracking-wider text-elementar-navy">
                Pengiriman Invoice
              </div>
              <div className="rounded-xl bg-white p-3 text-xs leading-relaxed text-slate-600">
                <strong className="text-elementar-navy">{record.title}</strong>
                <div>
                  Corresponding: {record.correspondingAuthor || '-'} (
                  {record.correspondingInstitution || '-'})
                </div>
                <div>
                  Email: {record.email} &middot; Nominal: {record.amount || '-'}
                </div>
              </div>
              <div className="rounded-xl bg-white p-3 text-xs leading-relaxed text-slate-600">
                <div><b>Nomor Surat Invoice:</b> {record.invoiceNumber || '-'}</div>
                <div><b>Status Invoice:</b> {record.invoiceStatus || 'Belum terbit'}</div>
                <div><b>Status Email Invoice:</b> {record.invoiceEmail || 'Belum diproses'}</div>
                {invoiceDone && !String(record.invoiceEmail || '').startsWith('Terkirim -') && (
                  <small className="block pt-1 text-slate-500">
                    Untuk mengirim ulang email, kosongkan Status Email Invoice pada kolom AB.
                  </small>
                )}
              </div>
              <div className="flex justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLocalError('');
                    setPanel('choices');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Kembali</span>
                </button>
                <button
                  type="button"
                  disabled={invoiceDone || busy}
                  onClick={onSendInvoice}
                  className="rounded-xl bg-elementar-blue px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50"
                >
                  {invoiceDone ? 'Invoice Sudah Diterbitkan' : 'Kirim Invoice'}
                </button>
              </div>
            </section>
          )}

          {panel === 'receipt' && (
            <section className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="text-xs font-black uppercase tracking-wider text-elementar-navy">
                Penerbitan Kuitansi
              </div>
              <div className="rounded-xl bg-white p-3 text-xs leading-relaxed text-slate-600">
                <strong className="text-elementar-navy">{record.title}</strong>
                <div>
                  Corresponding: {record.correspondingAuthor || '-'} (
                  {record.correspondingInstitution || '-'})
                </div>
                <div>
                  Email: {record.email} &middot; Nominal: {record.amount || '-'}
                </div>
              </div>
              <div className="rounded-xl bg-white p-3 text-xs leading-relaxed text-slate-600">
                <div><b>Nomor Surat Kuitansi:</b> {record.receiptNumber || '-'}</div>
                <div><b>Status Kuitansi:</b> {record.receiptStatus || 'Belum terbit'}</div>
                <div><b>Status Email Kuitansi:</b> {record.receiptEmail || 'Belum diproses'}</div>
                {receiptDone && !String(record.receiptEmail || '').startsWith('Terkirim -') && (
                  <small className="block pt-1 text-slate-500">
                    Untuk mengirim ulang email, kosongkan Status Email Kuitansi pada kolom AH.
                  </small>
                )}
              </div>
              <div className="flex justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLocalError('');
                    setPanel('choices');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Kembali</span>
                </button>
                <button
                  type="button"
                  disabled={receiptDone || busy}
                  onClick={onSendReceipt}
                  className="rounded-xl bg-elementar-blue px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50"
                >
                  {receiptDone ? 'Kuitansi Sudah Diterbitkan' : 'Terbitkan Kuitansi'}
                </button>
              </div>
            </section>
          )}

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
