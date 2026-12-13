import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArchiveRestore,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  HardDriveDownload,
  RefreshCw,
  RotateCcw,
  UploadCloud
} from 'lucide-react';
import { callGas } from '../../config/api';
import StatusAlert from '../common/StatusAlert';

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export default function BackupRestorePanel({ token, onRestored }) {
  const [backups, setBackups] = useState([]);
  const [folderInfo, setFolderInfo] = useState({ url: '', name: '' });
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [notice, setNotice] = useState({ type: '', message: '' });

  // Preview file restore lokal (.json)
  const [uploadedBackup, setUploadedBackup] = useState(null);
  const [selectedSheets, setSelectedSheets] = useState([]);
  const [confirmDriveId, setConfirmDriveId] = useState('');

  const loadBackups = useCallback(async () => {
    setLoading(true);
    try {
      const data = await callGas('adminListBackups', { token });
      setBackups(data?.backups || []);
      setFolderInfo({ url: data?.folderUrl || '', name: data?.folderName || '' });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadBackups();
  }, [loadBackups]);

  function triggerJsonDownload(snapshot, fileName) {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName || 'Backup_ELEMENTAR.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleCreateBackupAndDownload() {
    setBusyAction('create_json');
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminCreateBackup', {
        token,
        options: { saveToDrive: true }
      });
      if (res && res.backup) {
        triggerJsonDownload(res.backup, res.fileName);
      }
      setNotice({
        type: 'success',
        message: res?.message || 'Backup berhasil dibuat dan diunduh.'
      });
      await loadBackups();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyAction('');
    }
  }

  async function handleCopySpreadsheet() {
    setBusyAction('copy_sheet');
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminCreateSpreadsheetCopy', { token });
      setNotice({
        type: 'success',
        message: res?.message || 'Salinan Google Spreadsheet berhasil disimpan ke Drive.'
      });
      await loadBackups();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyAction('');
    }
  }

  function handleSelectLocalBackup(file) {
    if (!file) return;
    setNotice({ type: '', message: '' });
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (parsed.version !== 'ELEMENTAR_BACKUP_V1' || !parsed.sheets) {
          throw new Error('Format file bukan backup JSON ELEMENTAR_BACKUP_V1 yang valid.');
        }
        const sheetNames = Object.keys(parsed.sheets);
        setUploadedBackup({ fileName: file.name, data: parsed });
        setSelectedSheets(sheetNames);
      } catch (err) {
        setUploadedBackup(null);
        setSelectedSheets([]);
        setNotice({ type: 'error', message: err.message });
      }
    };
    reader.onerror = () => setNotice({ type: 'error', message: 'File gagal dibaca.' });
    reader.readAsText(file, 'UTF-8');
  }

  async function handleRestoreFromUpload() {
    if (!uploadedBackup || selectedSheets.length === 0) return;
    setBusyAction('restore_upload');
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminRestoreBackup', {
        token,
        payload: {
          backupData: uploadedBackup.data,
          sheets: selectedSheets
        }
      });
      setUploadedBackup(null);
      setSelectedSheets([]);
      setNotice({ type: 'success', message: res?.message || 'Restore berhasil.' });
      await loadBackups();
      if (onRestored) onRestored(res?.branding);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyAction('');
    }
  }

  async function handleRestoreFromDrive(fileId) {
    setBusyAction(fileId);
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminRestoreBackup', {
        token,
        payload: { driveFileId: fileId }
      });
      setConfirmDriveId('');
      setNotice({ type: 'success', message: res?.message || 'Restore dari Drive berhasil.' });
      await loadBackups();
      if (onRestored) onRestored(res?.branding);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyAction('');
    }
  }

  const toggleSheetSelection = (name) => {
    setSelectedSheets((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {notice.message && (
        <StatusAlert variant={notice.type === 'success' ? 'success' : 'error'}>
          {notice.message}
        </StatusAlert>
      )}

      {/* Aksi Backup */}
      <section className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-soft sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-elementar-blue">
              <HardDriveDownload className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-elementar-navy">
                Backup &amp; Restore Database Sistem
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                Cadangkan seluruh sheet (Pengajuan, Penulis, Nomor Surat, Template &amp; Folder, Template Email, Akun Pengguna) ke file JSON maupun salinan Google Spreadsheet di Drive.
              </p>
            </div>
          </div>

          {folderInfo.url && (
            <a
              href={folderInfo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-elementar-navy hover:bg-slate-50"
            >
              <FolderOpen className="h-3.5 w-3.5 text-elementar-teal" />
              <span>Buka Folder Backup Drive</span>
              <ExternalLink className="h-3 w-3 text-slate-400" />
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col justify-between rounded-xl border border-blue-200/80 bg-blue-50/40 p-4">
            <div>
              <div className="text-sm font-extrabold text-elementar-navy">
                Backup Snapshot JSON (Unduh + Simpan Drive)
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Menghasilkan file <code>.json</code> lengkap beserta seluruh hyperlink Drive untuk keperluan restore cepat kapan saja.
              </p>
            </div>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleCreateBackupAndDownload}
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-elementar-blue to-elementar-teal px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>
                {busyAction === 'create_json'
                  ? 'Membuat Backup JSON...'
                  : 'Buat & Unduh Backup JSON'}
              </span>
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <div className="text-sm font-extrabold text-elementar-navy">
                Salin Google Spreadsheet Utuh ke Drive
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Membuat duplikat file Spreadsheet aktif secara penuh (beserta seluruh format &amp; formula) ke folder backup Google Drive.
              </p>
            </div>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleCopySpreadsheet}
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl border border-elementar-navy/20 bg-white px-4 py-2.5 text-xs font-extrabold text-elementar-navy shadow-sm transition hover:bg-slate-100 disabled:opacity-60"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span>
                {busyAction === 'copy_sheet'
                  ? 'Menyalin Spreadsheet...'
                  : 'Simpan Salinan Spreadsheet ke Drive'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Upload File JSON untuk Restore */}
      <section className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-soft sm:p-6">
        <div className="mb-3 flex items-center gap-2.5">
          <ArchiveRestore className="h-5 w-5 text-elementar-navy" />
          <div>
            <h3 className="text-base font-extrabold text-elementar-navy">
              Restore dari File Backup Komputer (.json)
            </h3>
            <p className="text-xs text-slate-500">
              Sebelum menimpa database aktif, sistem otomatis menyimpan snapshot pengaman ke Google Drive.
            </p>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-blue-300 bg-blue-50/40 px-4 py-3 text-xs font-extrabold text-elementar-blue transition hover:bg-blue-50">
          <UploadCloud className="h-4 w-4" />
          <span>Pilih File Backup (.json)</span>
          <input
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files && e.target.files[0];
              e.target.value = '';
              if (file) handleSelectLocalBackup(file);
            }}
          />
        </label>

        {uploadedBackup && (
          <div className="mt-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
            <div className="flex items-start gap-2 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <strong>Siap dipulihkan dari {uploadedBackup.fileName}</strong>
                <div className="text-[11px] text-amber-800">
                  Waktu ekspor: {uploadedBackup.data.exportedAt} &middot; Jurnal: {uploadedBackup.data.journalName}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {Object.keys(uploadedBackup.data.sheets).map((sheetName) => {
                const count = Math.max(0, (uploadedBackup.data.sheets[sheetName].rows || []).length - 1);
                return (
                  <label
                    key={sheetName}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={selectedSheets.includes(sheetName)}
                      onChange={() => toggleSheetSelection(sheetName)}
                      className="h-4 w-4 accent-elementar-blue"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-bold text-elementar-navy">{sheetName}</div>
                      <div className="text-[10px] text-slate-500">{count} baris</div>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setUploadedBackup(null);
                  setSelectedSheets([]);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={selectedSheets.length === 0 || Boolean(busyAction)}
                onClick={handleRestoreFromUpload}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>
                  {busyAction === 'restore_upload'
                    ? 'Memulihkan...'
                    : `Pulihkan ${selectedSheets.length} Sheet Terpilih`}
                </span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Daftar Riwayat Backup di Drive */}
      <section className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-soft sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-elementar-navy">
              Riwayat Backup di Google Drive
            </h3>
            <p className="text-xs text-slate-500">
              Folder: {folderInfo.name || 'Backup Database'}
            </p>
          </div>
          <button
            type="button"
            onClick={loadBackups}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-elementar-navy hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="border-b border-slate-200 px-3.5 py-3">Nama File Backup</th>
                <th className="border-b border-slate-200 px-3.5 py-3">Jenis</th>
                <th className="border-b border-slate-200 px-3.5 py-3">Ukuran</th>
                <th className="border-b border-slate-200 px-3.5 py-3">Waktu Dibuat</th>
                <th className="border-b border-slate-200 px-3.5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Memuat daftar backup dari Google Drive...
                  </td>
                </tr>
              )}
              {!loading && backups.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Belum ada file backup di folder Drive. Klik &ldquo;Buat &amp; Unduh Backup JSON&rdquo; di atas untuk memulai.
                  </td>
                </tr>
              )}
              {!loading &&
                backups.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-3 font-bold text-elementar-navy">{b.name}</td>
                    <td className="px-3.5 py-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          b.isSpreadsheet
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-blue-50 text-elementar-blue'
                        }`}
                      >
                        {b.isSpreadsheet ? 'Google Sheet' : 'Snapshot JSON'}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-slate-600">
                      {b.isSpreadsheet ? '-' : formatBytes(b.sizeBytes)}
                    </td>
                    <td className="px-3.5 py-3 text-slate-600">{b.updatedAt}</td>
                    <td className="px-3.5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={b.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-elementar-blue hover:bg-blue-50"
                        >
                          <span>Buka</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>

                        {!b.isSpreadsheet &&
                          (confirmDriveId === b.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={Boolean(busyAction)}
                                onClick={() => handleRestoreFromDrive(b.id)}
                                className="rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-amber-700"
                              >
                                {busyAction === b.id ? 'Memulihkan...' : 'Konfirmasi Restore'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDriveId('')}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-600"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={Boolean(busyAction)}
                              onClick={() => setConfirmDriveId(b.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Restore</span>
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </motion.div>
  );
}
