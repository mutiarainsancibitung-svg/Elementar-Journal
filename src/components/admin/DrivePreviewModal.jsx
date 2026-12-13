import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, X } from 'lucide-react';
import { drivePreviewUrl, safeDriveUrl } from '../../config/api';

export default function DrivePreviewModal({ docPreview, onClose }) {
  useEffect(() => {
    if (!docPreview) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [docPreview, onClose]);

  const safeUrl = docPreview ? safeDriveUrl(docPreview.url) : '';

  return (
    <AnimatePresence>
      {docPreview && safeUrl && (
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
                Pratinjau {docPreview.label}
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

            <iframe
              src={drivePreviewUrl(safeUrl)}
              title={`Pratinjau ${docPreview.label}`}
              className="min-h-0 flex-1 w-full rounded-xl border border-slate-200 bg-slate-50"
            />

            <div className="flex flex-col justify-between gap-3 pt-3 sm:flex-row sm:items-center">
              <span className="text-[11px] text-slate-500">
                Jika pratinjau tidak tampil, gunakan tombol Buka File.
              </span>
              <a
                href={safeUrl}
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
