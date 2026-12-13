import React, { useRef, useState } from 'react';
import { ExternalLink, UploadCloud } from 'lucide-react';
import { MAX_UPLOAD_BYTES } from '../../config/api';

export default function FileUploadCard({
  id,
  label,
  file,
  onFileSelect,
  templateUrl
}) {
  const inputRef = useRef(null);
  const [sizeError, setSizeError] = useState('');

  function handleChange(e) {
    const picked = e.target.files && e.target.files[0];
    if (!picked) {
      setSizeError('');
      onFileSelect(null);
      return;
    }
    if (picked.size > MAX_UPLOAD_BYTES) {
      setSizeError('File terlalu besar. Maksimal 1 MB.');
      if (inputRef.current) inputRef.current.value = '';
      onFileSelect(null);
      return;
    }
    setSizeError('');
    onFileSelect(picked);
  }

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-dashed border-slate-300 bg-gradient-to-br from-white to-slate-50 p-4">
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-elementar-blue">
            <UploadCloud className="h-5 w-5" />
          </span>
          <div>
            <label htmlFor={id} className="block text-xs font-extrabold text-elementar-navy">
              {label} <span className="text-rose-500">*</span>
            </label>
            <p className="m-0 text-[11px] text-slate-500">
              PDF, JPG, PNG &middot; Maksimal 1 MB
            </p>
          </div>
        </div>

        <input
          ref={inputRef}
          id={id}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          onChange={handleChange}
          className="block w-full cursor-pointer text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-bold file:text-elementar-blue hover:file:bg-blue-100"
        />
      </div>

      <div className="mt-3 space-y-1.5">
        {templateUrl && (
          <a
            href={templateUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-elementar-blue hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Lihat template Surat Pernyataan Hak Cipta</span>
          </a>
        )}
        {sizeError ? (
          <div className="text-[11px] font-bold text-rose-600">{sizeError}</div>
        ) : file ? (
          <div className="break-all text-[11px] font-bold text-emerald-700">
            {file.name} &middot; {(file.size / 1024).toFixed(0)} KB
          </div>
        ) : null}
      </div>
    </div>
  );
}
