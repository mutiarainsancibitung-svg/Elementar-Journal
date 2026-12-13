import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Palette, RefreshCw, Save, Sparkles, UploadCloud } from 'lucide-react';
import {
  callGas,
  DEFAULT_BRANDING,
  FALLBACK_LOGO_URL,
  fileToPayload,
  MAX_LOGO_BYTES
} from '../../config/api';
import StatusAlert from '../common/StatusAlert';

const THEME_PRESETS = [
  {
    name: 'ELEMENTAR Ocean',
    primaryColor: '#17365D',
    accentColor: '#2368D8',
    secondaryColor: '#087F8C'
  },
  {
    name: 'Emerald Academic',
    primaryColor: '#0F3D3E',
    accentColor: '#0D9488',
    secondaryColor: '#0284C7'
  },
  {
    name: 'Royal Indigo',
    primaryColor: '#1E1B4B',
    accentColor: '#4F46E5',
    secondaryColor: '#0EA5E9'
  },
  {
    name: 'Maroon Classic',
    primaryColor: '#4C1D24',
    accentColor: '#B91C1C',
    secondaryColor: '#D97706'
  }
];

export default function BrandingSettingsPanel({ token, branding, onBrandingUpdated }) {
  const [form, setForm] = useState({
    journalName: branding?.journalName || DEFAULT_BRANDING.journalName,
    journalSubtitle: branding?.journalSubtitle || DEFAULT_BRANDING.journalSubtitle,
    logoSource: branding?.logoSource || DEFAULT_BRANDING.logoSource,
    primaryColor: branding?.primaryColor || DEFAULT_BRANDING.primaryColor,
    accentColor: branding?.accentColor || DEFAULT_BRANDING.accentColor,
    secondaryColor: branding?.secondaryColor || DEFAULT_BRANDING.secondaryColor
  });
  const [previewLogo, setPreviewLogo] = useState(branding?.logoDataUri || FALLBACK_LOGO_URL);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [notice, setNotice] = useState({ type: '', message: '' });

  async function fetchBranding() {
    setLoading(true);
    try {
      const res = await callGas('adminGetBranding', { token });
      if (res && res.branding) {
        setForm({
          journalName: res.branding.journalName || DEFAULT_BRANDING.journalName,
          journalSubtitle: res.branding.journalSubtitle || DEFAULT_BRANDING.journalSubtitle,
          logoSource: res.branding.logoSource || DEFAULT_BRANDING.logoSource,
          primaryColor: res.branding.primaryColor || DEFAULT_BRANDING.primaryColor,
          accentColor: res.branding.accentColor || DEFAULT_BRANDING.accentColor,
          secondaryColor: res.branding.secondaryColor || DEFAULT_BRANDING.secondaryColor
        });
        if (res.branding.logoDataUri) setPreviewLogo(res.branding.logoDataUri);
        if (onBrandingUpdated) onBrandingUpdated(res.branding);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchBranding();
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminSaveBranding', { token, branding: form });
      if (res && res.branding) {
        if (res.branding.logoDataUri) setPreviewLogo(res.branding.logoDataUri);
        if (onBrandingUpdated) onBrandingUpdated(res.branding);
      }
      setNotice({
        type: 'success',
        message:
          res?.message ||
          'Nama jurnal, logo, dan warna tema berhasil disimpan ke seluruh sistem.'
      });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadLogo(file) {
    if (!file) return;
    setUploadingLogo(true);
    setNotice({ type: '', message: '' });
    try {
      const payload = await fileToPayload(file, MAX_LOGO_BYTES);
      const res = await callGas('adminUploadLogoFile', { token, file: payload });
      if (res && res.branding) {
        setForm((p) => ({ ...p, logoSource: res.branding.logoSource || p.logoSource }));
        if (res.branding.logoDataUri) setPreviewLogo(res.branding.logoDataUri);
        if (onBrandingUpdated) onBrandingUpdated(res.branding);
      }
      setNotice({ type: 'success', message: res.message || 'Logo berhasil diperbarui.' });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setUploadingLogo(false);
    }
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

      <section className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-soft sm:p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-elementar-blue">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-elementar-navy">
                Identitas Jurnal, Logo &amp; Warna Tema Global
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                Perubahan otomatis diterapkan ke halaman user, dashboard admin, favicon, template email notifikasi, dan halaman verifikasi QR Code.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchBranding}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-elementar-navy hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-elementar-navy">
                Nama Jurnal
              </label>
              <input
                type="text"
                required
                value={form.journalName}
                onChange={(e) => setForm((p) => ({ ...p, journalName: e.target.value }))}
                placeholder="ELEMENTAR"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-elementar-blue"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-elementar-navy">
                Subjudul / Deskripsi Singkat
              </label>
              <input
                type="text"
                required
                value={form.journalSubtitle}
                onChange={(e) => setForm((p) => ({ ...p, journalSubtitle: e.target.value }))}
                placeholder="Jurnal Pendidikan Dasar"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-elementar-blue"
              />
            </div>
          </div>

          {/* Logo Section */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-3 text-[11px] font-extrabold uppercase tracking-wider text-elementar-navy">
              Logo Jurnal &amp; Favicon Browser
            </div>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <img
                src={previewLogo || FALLBACK_LOGO_URL}
                onError={(e) => {
                  if (e.currentTarget.src !== FALLBACK_LOGO_URL) {
                    e.currentTarget.src = FALLBACK_LOGO_URL;
                  }
                }}
                alt="Pratinjau Logo"
                className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 bg-white p-1.5 object-contain shadow-sm"
              />
              <div className="flex-1 space-y-2.5">
                <input
                  type="text"
                  value={form.logoSource}
                  onChange={(e) => setForm((p) => ({ ...p, logoSource: e.target.value }))}
                  placeholder="ID File Google Drive atau URL gambar (https://...)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-elementar-blue"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-1.5 text-xs font-extrabold text-elementar-blue transition hover:bg-blue-50 ${
                      uploadingLogo ? 'pointer-events-none opacity-60' : ''
                    }`}
                  >
                    <UploadCloud className="h-4 w-4" />
                    <span>
                      {uploadingLogo ? 'Mengunggah Logo...' : 'Upload Logo Baru (PNG/JPG/SVG)'}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      disabled={uploadingLogo}
                      onChange={(e) => {
                        const file = e.target.files && e.target.files[0];
                        e.target.value = '';
                        if (file) handleUploadLogo(file);
                      }}
                    />
                  </label>
                  <span className="text-[11px] text-slate-500">Maksimal 2 MB.</span>
                </div>
              </div>
            </div>
          </div>

          {/* Theme Colors */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-elementar-navy">
                Palet Warna Tema
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        primaryColor: preset.primaryColor,
                        accentColor: preset.accentColor,
                        secondaryColor: preset.secondaryColor
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: preset.primaryColor }}
                    />
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { key: 'primaryColor', label: 'Warna Utama (Header & Teks)' },
                { key: 'accentColor', label: 'Warna Aksen (Tombol & Link)' },
                { key: 'secondaryColor', label: 'Warna Sekunder (Gradien)' }
              ].map((item) => (
                <div key={item.key} className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="mb-2 text-[11px] font-bold text-slate-600">{item.label}</div>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="color"
                      value={form[item.key]}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, [item.key]: e.target.value.toUpperCase() }))
                      }
                      className="h-9 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
                    />
                    <input
                      type="text"
                      value={form[item.key]}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, [item.key]: e.target.value.toUpperCase() }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs font-bold uppercase text-slate-800 outline-none focus:border-elementar-blue"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Preview Strip */}
          <div
            className="rounded-2xl p-5 text-white shadow-soft"
            style={{
              background: `linear-gradient(125deg, ${form.primaryColor} 0%, ${form.accentColor} 65%, ${form.secondaryColor} 100%)`
            }}
          >
            <div className="mb-1 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest opacity-80">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Pratinjau Langsung Banner &amp; Tema</span>
            </div>
            <div className="flex items-center gap-3">
              <img
                src={previewLogo || FALLBACK_LOGO_URL}
                alt="Preview"
                className="h-11 w-11 rounded-xl bg-white p-1 object-contain"
              />
              <div>
                <div className="text-lg font-extrabold">{form.journalName || 'ELEMENTAR'}</div>
                <div className="text-xs opacity-90">
                  {form.journalSubtitle || 'Jurnal Pendidikan Dasar'}
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-elementar-blue to-elementar-teal px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan ke Semua Pengaturan'}</span>
            </button>
          </div>
        </form>
      </section>
    </motion.div>
  );
}
