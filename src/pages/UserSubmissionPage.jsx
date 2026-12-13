import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import {
  callGas,
  fileToPayload,
  formatRupiahInput,
  makeProgressId,
  MAX_UPLOAD_BYTES
} from '../config/api';
import HeroBanner from '../components/common/HeroBanner';
import ProgressOverlay from '../components/common/ProgressOverlay';
import StatusAlert from '../components/common/StatusAlert';
import AuthorListInput from '../components/user/AuthorListInput';
import FileUploadCard from '../components/user/FileUploadCard';
import ReviewCard from '../components/user/ReviewCard';
import ReviewPreviewModal from '../components/user/ReviewPreviewModal';
import StepIndicator from '../components/user/StepIndicator';
import SuccessCard from '../components/user/SuccessCard';

const INITIAL_AUTHORS = [{ name: '', institution: '', corresponding: true }];

export default function UserSubmissionPage({ copyrightTemplateUrl, branding }) {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [authors, setAuthors] = useState(INITIAL_AUTHORS);
  const [paymentFile, setPaymentFile] = useState(null);
  const [copyrightFile, setCopyrightFile] = useState(null);

  const [formError, setFormError] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [pendingSubmission, setPendingSubmission] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);
  const [successResult, setSuccessResult] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [progressState, setProgressState] = useState({
    open: false,
    message: '',
    percent: 5,
    done: false
  });

  const pollTimerRef = useRef(null);
  const pollBusyRef = useRef(false);

  function stopPolling() {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollBusyRef.current = false;
  }

  useEffect(() => () => stopPolling(), []);

  function pollProgress(requestId) {
    if (!requestId || pollBusyRef.current) return;
    pollBusyRef.current = true;
    callGas('getSubmissionProgress', { progressId: requestId })
      .then((data) => {
        pollBusyRef.current = false;
        if (data && data.message) {
          setProgressState((prev) => ({
            ...prev,
            message: data.message,
            percent: data.percent || prev.percent
          }));
        }
        if (data && data.done) {
          stopPolling();
          return;
        }
        pollTimerRef.current = setTimeout(() => pollProgress(requestId), 900);
      })
      .catch(() => {
        pollBusyRef.current = false;
        pollTimerRef.current = setTimeout(() => pollProgress(requestId), 1000);
      });
  }

  function validateForm() {
    const cleanEmail = email.trim();
    const cleanTitle = title.trim().toLocaleUpperCase('id-ID');
    const cleanAmount = amount.trim();
    const normalizedAuthors = authors.map((a) => ({
      name: a.name.trim(),
      institution: a.institution.trim(),
      corresponding: Boolean(a.corresponding)
    }));

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return { error: 'Masukkan alamat email yang valid.' };
    }
    if (cleanTitle.length < 8) {
      return { error: 'Judul artikel minimal 8 karakter.' };
    }
    if (!cleanAmount || !cleanAmount.replace(/\D/g, '')) {
      return { error: 'Masukkan nominal pembayaran.' };
    }
    if (
      !normalizedAuthors.length ||
      normalizedAuthors.some((a) => !a.name || !a.institution)
    ) {
      return { error: 'Lengkapi nama dan asal institusi untuk setiap penulis.' };
    }
    if (normalizedAuthors.filter((a) => a.corresponding).length !== 1) {
      return { error: 'Pilih tepat satu Corresponding Author.' };
    }
    if (!paymentFile || !copyrightFile) {
      return {
        error: 'Bukti pembayaran dan Surat Pernyataan Hak Cipta wajib diunggah.'
      };
    }
    if (
      paymentFile.size > MAX_UPLOAD_BYTES ||
      copyrightFile.size > MAX_UPLOAD_BYTES
    ) {
      return { error: 'Setiap file tidak boleh melebihi 1 MB.' };
    }

    return {
      payload: {
        email: cleanEmail,
        title: cleanTitle,
        amount: cleanAmount,
        authors: normalizedAuthors,
        paymentFile,
        copyrightFile
      }
    };
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    setFormError('');
    const { error, payload } = validateForm();
    if (error) {
      setFormError(error);
      return;
    }
    setPendingSubmission(payload);
    setConfirmed(false);
    setReviewError('');
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleConfirmSubmit() {
    if (!pendingSubmission || !confirmed || submitting) return;
    const requestId = makeProgressId('req');
    setSubmitting(true);
    setReviewError('');
    setProgressState({
      open: true,
      message: 'Menyiapkan bukti pembayaran dan surat pernyataan...',
      percent: 8,
      done: false
    });

    try {
      const [paymentPayload, copyrightPayload] = await Promise.all([
        fileToPayload(pendingSubmission.paymentFile),
        fileToPayload(pendingSubmission.copyrightFile)
      ]);

      setProgressState({
        open: true,
        message: 'Dokumen siap. Mengirim data dan file ke sistem ELEMENTAR...',
        percent: 18,
        done: false
      });

      pollProgress(requestId);

      const result = await callGas('submitApplication', {
        payload: {
          email: pendingSubmission.email,
          title: pendingSubmission.title,
          amount: pendingSubmission.amount,
          authors: pendingSubmission.authors,
          paymentFile: paymentPayload,
          copyrightFile: copyrightPayload,
          confirmed: true,
          progressId: requestId
        }
      });

      stopPolling();
      setProgressState({
        open: true,
        message: `Pengajuan berhasil dikirim dan tersimpan. Nomor registrasi: ${result.registration}`,
        percent: 100,
        done: true
      });

      setTimeout(() => {
        setProgressState((prev) => ({ ...prev, open: false }));
        setSuccessResult(result);
        setPendingSubmission(null);
        setPreviewTarget(null);
        setSubmitting(false);
        setStep(3);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 800);
    } catch (err) {
      stopPolling();
      setProgressState((prev) => ({ ...prev, open: false }));
      setSubmitting(false);
      setReviewError(err && err.message ? err.message : String(err));
    }
  }

  function handleReset() {
    stopPolling();
    setEmail('');
    setTitle('');
    setAmount('');
    setAuthors([{ name: '', institution: '', corresponding: true }]);
    setPaymentFile(null);
    setCopyrightFile(null);
    setFormError('');
    setReviewError('');
    setConfirmed(false);
    setPendingSubmission(null);
    setPreviewTarget(null);
    setSuccessResult(null);
    setStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="space-y-5">
      <HeroBanner
        eyebrow={`${branding?.journalName || 'ELEMENTAR'} : ${branding?.journalSubtitle || 'Jurnal Pendidikan Dasar'}`}
        title="Form Bukti Pembayaran Artikel"
        description="Lengkapi informasi artikel dan dokumen pendukung dengan benar. Setiap pengajuan akan memperoleh nomor registrasi yang digunakan untuk proses administrasi dan pemantauan penerbitan dokumen."
        badges={[
          'Terintegrasi Google Sheet & Drive',
          'Maksimal 1 MB per dokumen',
          'Pratinjau sebelum kirim'
        ]}
      />

      <StepIndicator activeStep={step} />

      {step === 1 && (
        <motion.form
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24 }}
          onSubmit={handleFormSubmit}
          noValidate
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:p-7"
        >
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-elementar-blue to-elementar-aqua text-sm font-black text-white">
              01
            </div>
            <div>
              <h2 className="m-0 text-base font-extrabold text-elementar-navy sm:text-lg">
                Informasi Artikel
              </h2>
              <p className="mt-0.5 mb-0 text-xs text-slate-500">
                Pastikan email aktif dan seluruh nama penulis ditulis sesuai urutan pada naskah.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-[11px] font-black uppercase tracking-wider text-slate-600"
              >
                Email Penulis Korespondensi <span className="text-rose-500">*</span>
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                required
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#FBFDFF] px-3.5 text-xs text-slate-800 outline-none transition focus:border-elementar-blue focus:bg-white focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <div>
              <label
                htmlFor="title"
                className="mb-1.5 block text-[11px] font-black uppercase tracking-wider text-slate-600"
              >
                Judul Artikel <span className="text-rose-500">*</span>
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value.toLocaleUpperCase('id-ID'))}
                placeholder="MASUKKAN JUDUL ARTIKEL LENGKAP"
                required
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#FBFDFF] px-3.5 text-xs text-slate-800 outline-none transition focus:border-elementar-blue focus:bg-white focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <AuthorListInput authors={authors} onChange={setAuthors} />

            <div>
              <label
                htmlFor="amount"
                className="mb-1.5 block text-[11px] font-black uppercase tracking-wider text-slate-600"
              >
                Nominal Yang Dibayarkan <span className="text-rose-500">*</span>
              </label>
              <input
                id="amount"
                type="text"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(formatRupiahInput(e.target.value))}
                placeholder="Rp 0"
                required
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#FBFDFF] px-3.5 text-xs font-bold text-slate-800 outline-none transition focus:border-elementar-blue focus:bg-white focus:ring-4 focus:ring-blue-500/10"
              />
            </div>
          </div>

          <div className="h-px bg-gradient-to-r from-slate-200 to-transparent" />

          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-elementar-blue to-elementar-aqua text-sm font-black text-white">
              02
            </div>
            <div>
              <h2 className="m-0 text-base font-extrabold text-elementar-navy sm:text-lg">
                Dokumen Pendukung
              </h2>
              <p className="mt-0.5 mb-0 text-xs text-slate-500">
                Unggah dokumen yang jelas dan dapat dibaca (maksimal 1 MB per file).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FileUploadCard
              id="paymentFile"
              label="Bukti Pembayaran"
              file={paymentFile}
              onFileSelect={setPaymentFile}
            />
            <FileUploadCard
              id="copyrightFile"
              label="Surat Pernyataan Hak Cipta"
              file={copyrightFile}
              onFileSelect={setCopyrightFile}
              templateUrl={copyrightTemplateUrl}
            />
          </div>

          <StatusAlert variant="warning">
            <strong>Perhatian:</strong> Pastikan dokumen yang diunggah sesuai dengan artikel yang diajukan. Ukuran setiap file tidak boleh melebihi 1 MB.
          </StatusAlert>

          {formError && <StatusAlert variant="error">{formError}</StatusAlert>}

          <div className="flex flex-col items-stretch justify-between gap-4 pt-1 sm:flex-row sm:items-center">
            <p className="m-0 max-w-lg text-[11px] leading-relaxed text-slate-500">
              Dengan mengirim formulir ini, data artikel dan dokumen pendukung akan diteruskan kepada admin redaksi untuk keperluan verifikasi dan penerbitan dokumen.
            </p>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1D5BC1] via-elementar-blue to-elementar-teal px-6 py-3.5 text-xs font-extrabold text-white shadow-md transition hover:-translate-y-0.5"
            >
              <span>Periksa Data Sebelum Kirim</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </motion.form>
      )}

      {step === 2 && (
        <ReviewCard
          submission={pendingSubmission}
          confirmed={confirmed}
          onConfirmChange={(val) => {
            setConfirmed(val);
            setReviewError('');
          }}
          onPreviewFile={(type) => {
            if (!pendingSubmission) return;
            setPreviewTarget({
              title:
                type === 'payment'
                  ? 'Pratinjau Bukti Pembayaran'
                  : 'Pratinjau Surat Pernyataan Hak Cipta',
              file:
                type === 'payment'
                  ? pendingSubmission.paymentFile
                  : pendingSubmission.copyrightFile
            });
          }}
          onBack={() => {
            setPreviewTarget(null);
            setStep(1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSubmit={handleConfirmSubmit}
          submitting={submitting}
          errorMessage={reviewError}
        />
      )}

      {step === 3 && <SuccessCard result={successResult} onReset={handleReset} />}

      <ReviewPreviewModal
        preview={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />

      <ProgressOverlay
        open={progressState.open}
        title="Mengirim Pengajuan"
        message={progressState.message}
        percent={progressState.percent}
        done={progressState.done}
        success
      />
    </div>
  );
}
