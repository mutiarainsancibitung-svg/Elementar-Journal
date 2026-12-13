import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderPlus,
  Link2,
  Plus,
  RefreshCw,
  Save,
  ScanSearch,
  Settings2,
  Trash2,
  UploadCloud
} from 'lucide-react';
import { callGas, fileToPayload, MAX_TEMPLATE_BYTES } from '../../config/api';
import StatusAlert from '../common/StatusAlert';

const CORE_KEYS = new Set([
  'TEMPLATE_LOA',
  'TEMPLATE_INVOICE',
  'TEMPLATE_KUITANSI',
  'TEMPLATE_HAK_CIPTA',
  'FOLDER_LOA',
  'FOLDER_INVOICE',
  'FOLDER_KUITANSI',
  'FOLDER_BUKTI_BAYAR',
  'FOLDER_HAK_CIPTA',
  'FOLDER_BACKUP',
  'PUBLIC_PORTAL_URL',
  'WEBAPP_FORM_URL',
  'WEBAPP_ADMIN_URL',
  'JOURNAL_NAME',
  'JOURNAL_SUBTITLE',
  'LOGO_SOURCE',
  'THEME_PRIMARY',
  'THEME_ACCENT',
  'THEME_SECONDARY'
]);

export default function SystemSettingsPanel({ token }) {
  const [settings, setSettings] = useState([]);
  const [supportedTokens, setSupportedTokens] = useState([]);
  const [draftValues, setDraftValues] = useState({});
  const [newFolderNames, setNewFolderNames] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [scanningAll, setScanningAll] = useState(false);
  const [notice, setNotice] = useState({ type: '', message: '' });
  const [confirmDeleteKey, setConfirmDeleteKey] = useState('');

  const [showAddForm, setShowAddForm] = useState(false);
  const [newParam, setNewParam] = useState({
    key: '',
    label: '',
    category: 'Template Surat',
    value: ''
  });

  const syncSettingsState = useCallback((list, tokens) => {
    const rows = Array.isArray(list) ? list : [];
    setSettings(rows);
    if (Array.isArray(tokens)) setSupportedTokens(tokens);
    const nextDraft = {};
    rows.forEach((item) => {
      nextDraft[item.key] = item.value || '';
    });
    setDraftValues(nextDraft);
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await callGas('adminGetSettings', { token });
      syncSettingsState(data?.settings || [], data?.supportedTokens || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [token, syncSettingsState]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleSaveLink(item) {
    setBusyKey(item.key);
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminSaveSetting', {
        token,
        setting: {
          key: item.key,
          label: item.label,
          category: item.category,
          value: draftValues[item.key] || ''
        }
      });
      syncSettingsState(res.settings);
      setNotice({ type: 'success', message: res.message });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyKey('');
    }
  }

  async function handleUploadTemplate(item, file) {
    if (!file) return;
    setBusyKey(item.key);
    setNotice({ type: '', message: '' });
    try {
      const filePayload = await fileToPayload(file, MAX_TEMPLATE_BYTES);
      const res = await callGas('adminUploadTemplateFile', {
        token,
        key: item.key,
        label: item.label,
        category: item.category,
        file: filePayload
      });
      syncSettingsState(res.settings);
      const warningText =
        res.scan && res.scan.warnings && res.scan.warnings.length
          ? ` Catatan: ${res.scan.warnings.join('; ')}.`
          : '';
      setNotice({ type: 'success', message: `${res.message}${warningText}` });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyKey('');
    }
  }

  async function handleCreateFolder(item) {
    const folderName = String(newFolderNames[item.key] || '').trim() || `ELEMENTAR - ${item.label}`;
    setBusyKey(item.key);
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminCreateDriveFolder', {
        token,
        key: item.key,
        label: item.label,
        folderName
      });
      syncSettingsState(res.settings);
      setNewFolderNames((p) => ({ ...p, [item.key]: '' }));
      setNotice({ type: 'success', message: res.message });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyKey('');
    }
  }

  async function handleScanSingle(item) {
    setBusyKey(item.key);
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminScanTemplateMerge', { token, key: item.key });
      syncSettingsState(res.settings);
      const tokensCount = res.scan?.tokens?.length || 0;
      const warnings = res.scan?.warnings?.length ? ` (${res.scan.warnings.join('; ')})` : '';
      setNotice({
        type: 'success',
        message: `Scan ${item.label}: ${tokensCount} placeholder Mail Merge terbaca${warnings}.`
      });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyKey('');
    }
  }

  async function handleScanAll() {
    setScanningAll(true);
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminScanTemplateMerge', { token, key: '' });
      syncSettingsState(res.settings);
      setNotice({
        type: 'success',
        message: 'Scan placeholder Mail Merge selesai untuk seluruh template aktif.'
      });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setScanningAll(false);
    }
  }

  async function handleAddCustomSetting(e) {
    e.preventDefault();
    setBusyKey('__NEW__');
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminSaveSetting', {
        token,
        setting: newParam
      });
      syncSettingsState(res.settings);
      setNewParam({ key: '', label: '', category: 'Template Surat', value: '' });
      setShowAddForm(false);
      setNotice({ type: 'success', message: res.message });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyKey('');
    }
  }

  async function handleDeleteSetting(key) {
    setBusyKey(key);
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminDeleteSetting', { token, key });
      syncSettingsState(res.settings);
      setConfirmDeleteKey('');
      setNotice({ type: 'success', message: res.message });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyKey('');
    }
  }

  const categories = ['Template Surat', 'Folder Drive', 'Konfigurasi'];
  const grouped = categories.map((cat) => ({
    category: cat,
    items: settings.filter((s) => s.category === cat)
  }));
  const otherItems = settings.filter(
    (s) => !categories.includes(s.category) && s.category !== 'Branding & Tema'
  );
  if (otherItems.length) {
    grouped.push({ category: 'Lainnya', items: otherItems });
  }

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

      {/* Header Aksi & Referensi Mail Merge */}
      <section className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-elementar-blue">
              <Settings2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-elementar-navy">
                Template Surat, Folder Drive &amp; Mail Merge Dinamis
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                Ubah template melalui <strong>link Google Docs</strong> atau{' '}
                <strong>upload file Word (.docx/.doc)</strong> yang otomatis dikonversi menjadi Google Docs dan dipindai placeholder Mail Merge-nya.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleScanAll}
              disabled={scanningAll || loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-extrabold text-elementar-blue transition hover:bg-blue-100 disabled:opacity-60"
            >
              <ScanSearch className={`h-4 w-4 ${scanningAll ? 'animate-pulse' : ''}`} />
              <span>{scanningAll ? 'Memindai...' : 'Scan Ulang Mail Merge'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-elementar-blue to-elementar-teal px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:-translate-y-0.5"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Parameter</span>
            </button>

            <button
              type="button"
              onClick={loadSettings}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-elementar-navy hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Referensi Placeholder Mail Merge */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
          <div className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-elementar-navy">
            Placeholder Mail Merge yang Didukung Sistem (+ otomatis membaca {'{{Nama Kolom}}'} custom di Sheet):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {supportedTokens.map((tok) => (
              <code
                key={tok}
                className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-elementar-navy"
              >
                {tok}
              </code>
            ))}
          </div>
        </div>

        {/* Form Tambah Parameter Kustom */}
        {showAddForm && (
          <form
            onSubmit={handleAddCustomSetting}
            className="mt-4 grid grid-cols-1 gap-3.5 rounded-xl border border-blue-200 bg-blue-50/40 p-4 sm:grid-cols-2"
          >
            <div>
              <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-elementar-navy">
                Kode Key (Unik)
              </label>
              <input
                type="text"
                required
                value={newParam.key}
                onChange={(e) => setNewParam((p) => ({ ...p, key: e.target.value.toUpperCase() }))}
                placeholder="TEMPLATE_SK_EDITOR"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold uppercase outline-none focus:border-elementar-blue"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-elementar-navy">
                Nama Parameter
              </label>
              <input
                type="text"
                required
                value={newParam.label}
                onChange={(e) => setNewParam((p) => ({ ...p, label: e.target.value }))}
                placeholder="Template Surat Tugas"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-elementar-blue"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-elementar-navy">
                Kategori
              </label>
              <select
                value={newParam.category}
                onChange={(e) => setNewParam((p) => ({ ...p, category: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-elementar-blue"
              >
                <option value="Template Surat">Template Surat</option>
                <option value="Folder Drive">Folder Drive</option>
                <option value="Konfigurasi">Konfigurasi</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-elementar-navy">
                Nilai / Link (Opsional)
              </label>
              <input
                type="text"
                value={newParam.value}
                onChange={(e) => setNewParam((p) => ({ ...p, value: e.target.value }))}
                placeholder="https://docs.google.com/..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-elementar-blue"
              />
            </div>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyKey === '__NEW__'}
                className="rounded-xl bg-elementar-navy px-5 py-2 text-xs font-extrabold text-white hover:bg-elementar-navyDark disabled:opacity-60"
              >
                {busyKey === '__NEW__' ? 'Menyimpan...' : 'Simpan Parameter'}
              </button>
            </div>
          </form>
        )}
      </section>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-soft">
          Memuat konfigurasi Template &amp; Folder Drive...
        </div>
      ) : (
        grouped.map((group) => (
          <section
            key={group.category}
            className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-soft sm:p-6"
          >
            <h4 className="mb-4 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-elementar-navy">
              {group.category === 'Template Surat' && <FileText className="h-4 w-4 text-elementar-blue" />}
              {group.category === 'Folder Drive' && <FolderPlus className="h-4 w-4 text-elementar-teal" />}
              {group.category !== 'Template Surat' && group.category !== 'Folder Drive' && (
                <Link2 className="h-4 w-4 text-slate-500" />
              )}
              <span>{group.category}</span>
            </h4>

            <div className="space-y-4">
              {group.items.map((item) => {
                const isBusy = busyKey === item.key;
                const isCore = CORE_KEYS.has(item.key);
                const tokens = item.mergeTokens
                  ? item.mergeTokens
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean)
                  : [];
                const isWarning = /perlu cek|error|belum/i.test(item.status || '');

                return (
                  <div
                    key={item.key}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-blue-200"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-elementar-navy">
                            {item.label}
                          </span>
                          <code className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {item.key}
                          </code>
                        </div>
                        {item.updatedAt && (
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            Diperbarui: {item.updatedAt}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            isWarning
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {!isWarning && <CheckCircle2 className="h-3 w-3" />}
                          <span>{item.status || 'Belum dicek'}</span>
                        </span>

                        {item.value && /^https?:\/\//i.test(item.value) && (
                          <a
                            href={item.value}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-elementar-blue hover:bg-blue-50"
                          >
                            <span>Buka</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}

                        {!isCore && (
                          confirmDeleteKey === item.key ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteSetting(item.key)}
                                className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white"
                              >
                                Konfirmasi Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey('')}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-600"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(item.key)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {/* Input Edit Link */}
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={draftValues[item.key] ?? ''}
                        onChange={(e) =>
                          setDraftValues((p) => ({ ...p, [item.key]: e.target.value }))
                        }
                        placeholder={
                          item.key === 'PUBLIC_PORTAL_URL'
                            ? 'https://domain-portal-anda.pages.dev'
                            : 'Tempel link Google Docs / Google Drive...'
                        }
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-elementar-blue"
                      />
                      {item.key === 'PUBLIC_PORTAL_URL' && typeof window !== 'undefined' && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftValues((p) => ({
                              ...p,
                              [item.key]: window.location.origin
                            }))
                          }
                          className="inline-flex items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] font-extrabold text-elementar-blue hover:bg-blue-100"
                        >
                          Pakai Domain Ini
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveLink(item)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-elementar-navy px-4 py-2 text-xs font-extrabold text-white transition hover:bg-elementar-navyDark disabled:opacity-60"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{isBusy ? 'Menyimpan...' : 'Simpan Link'}</span>
                      </button>
                    </div>

                    {/* Aksi Khusus Template Surat: Upload Word (.docx) + Scan Mail Merge */}
                    {item.category === 'Template Surat' && (
                      <div className="mt-3 space-y-2.5 border-t border-slate-200/80 pt-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <label
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-[11px] font-extrabold text-elementar-blue transition hover:bg-blue-50 ${
                              isBusy ? 'pointer-events-none opacity-60' : ''
                            }`}
                          >
                            <UploadCloud className="h-3.5 w-3.5" />
                            <span>
                              {isBusy
                                ? 'Mengunggah & Konversi...'
                                : 'Upload Template Word (.docx/.doc)'}
                            </span>
                            <input
                              type="file"
                              accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                              className="hidden"
                              disabled={isBusy}
                              onChange={(e) => {
                                const file = e.target.files && e.target.files[0];
                                e.target.value = '';
                                if (file) handleUploadTemplate(item, file);
                              }}
                            />
                          </label>

                          {item.driveId && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleScanSingle(item)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-elementar-navy hover:bg-slate-50 disabled:opacity-60"
                            >
                              <ScanSearch className="h-3.5 w-3.5" />
                              <span>Scan Mail Merge</span>
                            </button>
                          )}
                        </div>

                        {tokens.length > 0 && (
                          <div>
                            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              Placeholder Terbaca di Dokumen ({tokens.length}):
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {tokens.map((t) => (
                                <span
                                  key={t}
                                  className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Aksi Khusus Folder Drive: Buat Folder Baru Otomatis */}
                    {item.category === 'Folder Drive' && (
                      <div className="mt-3 flex flex-col gap-2 border-t border-slate-200/80 pt-3 sm:flex-row">
                        <input
                          type="text"
                          value={newFolderNames[item.key] || ''}
                          onChange={(e) =>
                            setNewFolderNames((p) => ({ ...p, [item.key]: e.target.value }))
                          }
                          placeholder={`Nama folder baru di Drive (default: ELEMENTAR - ${item.label})`}
                          className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-elementar-teal"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleCreateFolder(item)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-1.5 text-[11px] font-extrabold text-elementar-teal transition hover:bg-teal-100 disabled:opacity-60"
                        >
                          <FolderPlus className="h-3.5 w-3.5" />
                          <span>Buat Folder Drive Baru</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </motion.div>
  );
}
