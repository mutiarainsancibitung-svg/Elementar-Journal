import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, Download, Eye, ShieldAlert } from 'lucide-react';
import { callGas } from '../config/api';
import HeroBanner from '../components/common/HeroBanner';
import StatusAlert from '../components/common/StatusAlert';
import DrivePreviewModal from '../components/admin/DrivePreviewModal';

export default function StatusVerificationPage({ queryParams, onBrandingLoaded }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewDoc, setPreviewDoc] = useState(null);

  useEffect(() => {
    let active = true;
    const cacheKey = `elementar_verify_${queryParams.v || ''}_${queryParams.type || ''}_${queryParams.reg || ''}_${queryParams.token || ''}`;
    let usedFreshCache = false;

    try {
      const rawCached = sessionStorage.getItem(cacheKey);
      if (rawCached) {
        const parsed = JSON.parse(rawCached);
        if (parsed && parsed.data && parsed.savedAt && Date.now() - parsed.savedAt < 300000) {
          setData(parsed.data);
          setLoading(false);
          usedFreshCache = true;
          if (parsed.data.branding && onBrandingLoaded) {
            onBrandingLoaded(parsed.data.branding);
          }
          if (Date.now() - parsed.savedAt < 60000) {
            return () => {
              active = false;
            };
          }
        }
      }
    } catch {
      // Abaikan error sessionStorage
    }

    if (!usedFreshCache) setLoading(true);
    setError('');
    callGas('getPublicVerificationStatus', {
      v: queryParams.v || '',
      type: queryParams.type || '',
      reg: queryParams.reg || '',
      token: queryParams.token || ''
    })
      .then((res) => {
        if (!active) return;
        setData(res);
        if (res && res.branding && onBrandingLoaded) {
          onBrandingLoaded(res.branding);
        }
        if (res && res.valid && res.tone === 'success') {
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ data: res, savedAt: Date.now() }));
          } catch {
            // Abaikan jika penyimpanan penuh
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        if (!usedFreshCache) {
          setError(err && err.message ? err.message : String(err));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [queryParams.v, queryParams.type, queryParams.reg, queryParams.token, onBrandingLoaded]);

  const tone = data?.tone === 'success' ? 'success' : data?.tone === 'rejected' ? 'rejected' : 'pending';

  const pillClasses =
    tone === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : tone === 'rejected'
      ? 'border-rose-200 bg-rose-50 text-rose-700'
      : 'border-amber-200 bg-amber-50 text-amber-800';

  const rows = data?.registration
    ? [
        { label: 'Nama Penulis', value: data.authors || '-' },
        { label: 'Nomor Registrasi', value: data.registration },
        { label: 'Nomor Dokumen', value: data.letterNumber || '-' },
        { label: 'Volume', value: data.volume || '-' },
        { label: 'Issue', value: data.issue || '-' },
        ...(data.publicationMonth ? [{ label: 'Bulan Terbit', value: data.publicationMonth }] : []),
        { label: 'Tahun Terbit', value: data.publicationYear || '-' },
        ...(data.letterDate ? [{ label: 'Tanggal Surat', value: data.letterDate }] : [])
      ]
    : [];

  return (
    <div className="space-y-5">
      <HeroBanner
        eyebrow="OFFICIAL DOCUMENT VERIFICATION"
        title={loading ? 'Memeriksa Keaslian Dokumen...' : data?.heading || 'Verifikasi Dokumen'}
        description={
          loading
            ? 'Sedang memvalidasi tanda tangan digital dan catatan penerbitan dari sistem administrasi.'
            : data?.description || ''
        }
      />

      {error && (
        <StatusAlert variant="error">
          <div>{error}</div>
          {/getPublicVerificationStatus/i.test(error) && (
            <div className="mt-1.5 text-[11px] opacity-90">
              Backend Google Apps Script masih menjalankan versi lama. Salin isi terbaru file{' '}
              <strong>Code.gs</strong> ke editor Google Apps Script lalu pilih{' '}
              <strong>Deploy &gt; Manage deployments &gt; Edit &gt; New version &gt; Deploy</strong>.
            </div>
          )}
        </StatusAlert>
      )}

      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-soft sm:p-7"
      >
        {loading ? (
          <div className="flex items-center justify-center gap-2.5 py-12 text-xs font-bold text-slate-500">
            <Clock className="h-4 w-4 animate-spin text-elementar-blue" />
            <span>Memuat data verifikasi dokumen...</span>
          </div>
        ) : !data ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Data verifikasi tidak tersedia.
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold ${pillClasses}`}
              >
                {tone === 'success' && <CheckCircle2 className="h-4 w-4" />}
                {tone === 'rejected' && <ShieldAlert className="h-4 w-4" />}
                {tone === 'pending' && <Clock className="h-4 w-4" />}
                <span>{data.status || '-'}</span>
              </span>
            </div>

            {data.registration && (
              <div className="rounded-xl border border-slate-200/80 bg-[#F9FBFE] p-4 sm:p-5">
                <div className="mb-2 text-[10px] font-black uppercase tracking-[0.14em] text-elementar-blue">
                  INFORMASI DOKUMEN
                </div>
                <div className="mb-4 text-base font-extrabold leading-snug text-elementar-navy sm:text-lg">
                  {data.title || 'Dokumen Resmi'}
                </div>

                <div className="divide-y divide-slate-200/70">
                  {rows.map((item) => (
                    <div
                      key={item.label}
                      className="grid grid-cols-1 gap-1 py-2.5 text-xs sm:grid-cols-[160px_1fr] sm:gap-3"
                    >
                      <span className="font-medium text-slate-500">{item.label}</span>
                      <strong className="break-words font-bold text-slate-800">{item.value}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {data.pdfUrl && (
              <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewDoc({
                      label: data.documentLabel || 'Dokumen',
                      url: data.pdfUrl
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-elementar-blue to-elementar-teal px-5 py-3 text-xs font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <Eye className="h-4 w-4" />
                  <span>Lihat PDF</span>
                </button>

                {data.downloadUrl && (
                  <a
                    href={data.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-extrabold text-elementar-navy transition hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4" />
                    <span>{data.documentLabel || 'Unduh PDF'}</span>
                  </a>
                )}
              </div>
            )}

            {!data.downloadUrl && data.downloadWarning && (
              <StatusAlert variant="warning">{data.downloadWarning}</StatusAlert>
            )}
          </div>
        )}
      </motion.section>

      <DrivePreviewModal docPreview={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}
