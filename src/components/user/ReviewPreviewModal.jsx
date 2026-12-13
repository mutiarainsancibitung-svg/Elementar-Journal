import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, X } from 'lucide-react';

const PDF_JS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js';
const PDF_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';

let pdfJsPromise = null;
function loadPdfJs() {
  if (typeof window !== 'undefined' && window.pdfjsLib) {
    return Promise.resolve(window.pdfjsLib);
  }
  if (pdfJsPromise) return pdfJsPromise;
  pdfJsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = PDF_JS_URL;
    script.async = true;
    script.onload = () => {
      if (window.pdfjsLib) resolve(window.pdfjsLib);
      else reject(new Error('PDF.js gagal diinisialisasi.'));
    };
    script.onerror = () => reject(new Error('Gagal memuat PDF.js.'));
    document.head.appendChild(script);
  });
  return pdfJsPromise;
}

export default function ReviewPreviewModal({ preview, onClose }) {
  const pagesContainerRef = useRef(null);
  const [objectUrl, setObjectUrl] = useState('');
  const [mode, setMode] = useState('loading');

  useEffect(() => {
    if (!preview || !preview.file) return undefined;
    const url = URL.createObjectURL(preview.file);
    setObjectUrl(url);

    let cancelled = false;
    let activePdf = null;

    const file = preview.file;
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const isImage =
      (file.type || '').startsWith('image/') || /\.(png|jpe?g)$/i.test(file.name);

    async function preparePreview() {
      if (isPdf) {
        setMode('pdf-canvas');
        try {
          const pdfjs = await loadPdfJs();
          if (cancelled) return;
          if (pdfjs.GlobalWorkerOptions) {
            pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;
          }
          const bytes = new Uint8Array(await file.arrayBuffer());
          const pdf = await pdfjs.getDocument({ data: bytes, isEvalSupported: false }).promise;
          if (cancelled) {
            pdf.destroy();
            return;
          }
          activePdf = pdf;
          const container = pagesContainerRef.current;
          if (!container) return;
          container.innerHTML = '';

          for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
            const page = await pdf.getPage(pageNo);
            if (cancelled) return;
            const base = page.getViewport({ scale: 1 });
            const available = Math.max(260, Math.min(880, (container.clientWidth || 640) - 28));
            const scale = Math.min(1.6, available / base.width);
            const viewport = page.getViewport({ scale });
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d', { alpha: false });
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            container.appendChild(canvas);
            await page.render({ canvasContext: ctx, viewport }).promise;
          }
        } catch {
          if (!cancelled) setMode('iframe');
        }
      } else if (isImage) {
        setMode('image');
      } else {
        setMode('fallback');
      }
    }

    preparePreview();

    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);

    return () => {
      cancelled = true;
      document.removeEventListener('keydown', handleKey);
      if (activePdf) {
        try {
          activePdf.destroy();
        } catch {}
      }
      URL.revokeObjectURL(url);
    };
  }, [preview, onClose]);

  return (
    <AnimatePresence>
      {preview && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1B30]/80 p-2 sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            className="flex h-[90vh] max-h-[820px] w-full max-w-4xl flex-col rounded-2xl bg-white p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 pb-3">
              <h3 className="m-0 truncate text-sm font-extrabold text-elementar-navy">
                {preview.title}
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pratinjau"
                className="rounded-xl bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-2">
              {mode === 'pdf-canvas' && (
                <div
                  ref={pagesContainerRef}
                  className="el-pdf-pages h-full w-full overflow-auto p-2"
                />
              )}
              {mode === 'iframe' && (
                <iframe
                  src={objectUrl}
                  title="Pratinjau PDF"
                  className="h-full w-full rounded-lg border-0 bg-white"
                />
              )}
              {mode === 'image' && (
                <img
                  src={objectUrl}
                  alt="Pratinjau dokumen"
                  className="max-h-full max-w-full rounded-lg object-contain"
                />
              )}
              {mode === 'fallback' && (
                <div className="max-w-md p-6 text-center text-xs text-slate-600">
                  Pratinjau langsung tersedia untuk PDF, JPG, dan PNG. Gunakan tombol Buka File.
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between gap-3 pt-3 sm:flex-row sm:items-center">
              <span className="text-[11px] text-slate-500">
                Periksa dokumen sebelum mengonfirmasi pengajuan.
              </span>
              <a
                href={objectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-elementar-blue px-4 py-2 text-xs font-bold text-white no-underline transition hover:bg-blue-700"
              >
                <span>Buka File</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
