import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Download,
  Eye,
  EyeOff,
  FileDown,
  FileSpreadsheet,
  KeyRound,
  Power,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserCheck,
  UserPlus,
  Users
} from 'lucide-react';
import { callGas } from '../../config/api';
import {
  downloadUsersExportExcel,
  downloadUsersTemplateExcel,
  parseUsersExcelFile
} from '../../utils/userExcel';
import StatusAlert from '../common/StatusAlert';

export default function UsersManagementPanel({ token, journalName = 'ELEMENTAR' }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState({ type: '', message: '' });

  const [newUser, setNewUser] = useState({
    username: '',
    name: '',
    role: 'Verifikator',
    password: ''
  });

  const [resetTarget, setResetTarget] = useState(null);
  const [resetPassword, setResetPassword] = useState('');
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [importPreview, setImportPreview] = useState(null);
  const [importing, setImporting] = useState(false);
  const [lastDownload, setLastDownload] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await callGas('adminListUsers', { token });
      setUsers(data?.users || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleCreateUser(e) {
    e.preventDefault();
    setNotice({ type: '', message: '' });
    setCreating(true);
    try {
      const res = await callGas('adminCreateUser', { token, user: newUser });
      setNotice({ type: 'success', message: res.message || 'Akun berhasil dibuat.' });
      setNewUser({ username: '', name: '', role: 'Verifikator', password: '' });
      await loadUsers();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleStatus(user) {
    const nextStatus = user.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    setBusyId(user.id);
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminUpdateUser', {
        token,
        userId: user.id,
        updates: { status: nextStatus }
      });
      setNotice({ type: 'success', message: res.message });
      await loadUsers();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  }

  async function handleChangeRole(user, nextRole) {
    setBusyId(user.id);
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminUpdateUser', {
        token,
        userId: user.id,
        updates: { role: nextRole }
      });
      setNotice({ type: 'success', message: res.message });
      await loadUsers();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  }

  async function handleSubmitResetPassword(e) {
    e.preventDefault();
    if (!resetTarget) return;
    setBusyId(resetTarget.id);
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminUpdateUser', {
        token,
        userId: resetTarget.id,
        updates: { password: resetPassword }
      });
      setNotice({
        type: 'success',
        message: `Password untuk ${resetTarget.username} berhasil diperbarui.` || res.message
      });
      setResetTarget(null);
      setResetPassword('');
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  }

  async function handleDeleteUser(user) {
    setBusyId(user.id);
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminDeleteUser', { token, userId: user.id });
      setConfirmDeleteId('');
      setNotice({ type: 'success', message: res.message });
      await loadUsers();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  }

  async function handleDownloadTemplate() {
    setNotice({ type: '', message: '' });
    try {
      const result = await downloadUsersTemplateExcel(journalName);
      setLastDownload(result);
      setNotice({
        type: 'success',
        message: 'Template Excel (.xlsx) berhasil dibuat. Jika unduhan tidak berjalan otomatis, klik tautan unduhan manual di bawah.'
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err?.message || 'Gagal membuat template Excel (.xlsx).'
      });
    }
  }

  async function handleExportUsers() {
    setNotice({ type: '', message: '' });
    try {
      const result = await downloadUsersExportExcel(users, journalName);
      setLastDownload(result);
      setNotice({
        type: 'success',
        message: `Data ${users.length} akun pengguna berhasil diekspor ke Excel (.xlsx).`
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err?.message || 'Gagal mengekspor data pengguna ke Excel (.xlsx).'
      });
    }
  }

  async function handleSelectExcelFile(file) {
    if (!file) return;
    setNotice({ type: '', message: '' });
    try {
      const rows = await parseUsersExcelFile(file, users);
      setImportPreview({ fileName: file.name, rows });
    } catch (err) {
      setImportPreview(null);
      setNotice({ type: 'error', message: err.message || 'Gagal membaca file Excel (.xlsx).' });
    }
  }

  async function handleExecuteImport() {
    if (!importPreview) return;
    const actionableRows = importPreview.rows.filter(
      (r) => r.valid && (r.actionType === 'create' || r.actionType === 'update')
    );
    if (!actionableRows.length) {
      setNotice({ type: 'error', message: 'Tidak ada baris valid yang dapat diimpor.' });
      return;
    }

    setImporting(true);
    setNotice({ type: '', message: '' });
    try {
      const res = await callGas('adminImportUsers', {
        token,
        users: actionableRows.map((r) => ({
          id: r.id,
          username: r.username,
          name: r.name,
          role: r.role,
          status: r.status,
          password: r.password
        }))
      });
      const detailErrors = Array.isArray(res?.errors) && res.errors.length
        ? ` Catatan: ${res.errors.join(' | ')}`
        : '';
      setNotice({
        type: 'success',
        message: `${res?.message || 'Impor pengguna berhasil.'}${detailErrors}`
      });
      setImportPreview(null);
      await loadUsers();
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Gagal mengimpor data pengguna.' });
    } finally {
      setImporting(false);
    }
  }

  const actionableImportCount = importPreview
    ? importPreview.rows.filter((r) => r.valid && (r.actionType === 'create' || r.actionType === 'update')).length
    : 0;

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

      {/* Form Tambah Pengguna */}
      <section className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-soft sm:p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-elementar-blue">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-elementar-navy">
              Buat Akun Verifikator / Superadmin Baru
            </h3>
            <p className="text-xs text-slate-500">
              Akun tersimpan terenkripsi pada sheet <strong>Akun Pengguna</strong>. Verifikator dapat langsung memverifikasi pembayaran tanpa akses ke pengaturan sistem.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateUser} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-elementar-navy">
              Username / Email
            </label>
            <input
              type="text"
              required
              value={newUser.username}
              onChange={(e) => setNewUser((p) => ({ ...p, username: e.target.value }))}
              placeholder="verifikator1@uinjkt.ac.id"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-elementar-blue"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-elementar-navy">
              Nama Lengkap
            </label>
            <input
              type="text"
              required
              value={newUser.name}
              onChange={(e) => setNewUser((p) => ({ ...p, name: e.target.value }))}
              placeholder="Nama Lengkap"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-elementar-blue"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-elementar-navy">
              Role Akses
            </label>
            <select
              value={newUser.role}
              onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-elementar-blue"
            >
              <option value="Verifikator">Verifikator</option>
              <option value="Superadmin">Superadmin</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-elementar-navy">
              Password (Min. 8 Karakter)
            </label>
            <div className="relative">
              <input
                type={showCreatePassword ? 'text' : 'password'}
                required
                minLength={8}
                value={newUser.password}
                onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                placeholder="Minimal 8 karakter"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-3.5 pr-10 text-sm outline-none focus:border-elementar-blue"
              />
              <button
                type="button"
                onClick={() => setShowCreatePassword((v) => !v)}
                aria-label={showCreatePassword ? 'Sembunyikan password' : 'Lihat password'}
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-elementar-navy"
              >
                {showCreatePassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex justify-end sm:col-span-2">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-elementar-blue to-elementar-teal px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 disabled:opacity-60 sm:w-auto"
            >
              <UserPlus className="h-4 w-4" />
              <span>{creating ? 'Menyimpan...' : 'Buat Akun'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Ekspor & Impor Excel (.xlsx) */}
      <section className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-soft sm:p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-elementar-navy">
                Template, Ekspor &amp; Impor Excel (.xlsx)
              </h3>
              <p className="text-xs text-slate-500">
                Unduh template Excel, ekspor daftar akun saat ini untuk diedit massal, atau impor kembali file <strong>.xlsx</strong> ke sheet <strong>Akun Pengguna</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-elementar-navy shadow-sm transition hover:bg-slate-50"
            >
              <FileDown className="h-3.5 w-3.5 text-elementar-blue" />
              <span>Unduh Template (.xlsx)</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={handleExportUsers}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Ekspor Data (.xlsx)</span>
            </button>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-elementar-navy px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-elementar-navyDark">
              <UploadCloud className="h-3.5 w-3.5" />
              <span>Impor Excel (.xlsx)</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files && e.target.files[0];
                  e.target.value = '';
                  if (file) handleSelectExcelFile(file);
                }}
              />
            </label>
          </div>
        </div>

        {lastDownload && lastDownload.dataUrl && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
            <span>
              File siap: <strong>{lastDownload.fileName}</strong>
            </span>
            <a
              href={lastDownload.dataUrl}
              download={lastDownload.fileName}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-800"
            >
              <Download className="h-3 w-3" />
              <span>Unduh Manual</span>
            </a>
          </div>
        )}

        {importPreview && (
          <div className="mt-4 space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-elementar-navy">
                  Pratinjau Impor: {importPreview.fileName}
                </div>
                <div className="text-[11px] text-slate-600">
                  Akun baru: <strong>{importPreview.rows.filter((r) => r.valid && r.actionType === 'create').length}</strong>
                  {' · '}Pembaruan: <strong>{importPreview.rows.filter((r) => r.valid && r.actionType === 'update').length}</strong>
                  {' · '}Dilewati: <strong>{importPreview.rows.filter((r) => r.actionType === 'skip').length}</strong>
                  {' · '}Tidak valid: <strong>{importPreview.rows.filter((r) => !r.valid).length}</strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={importing || actionableImportCount === 0}
                  onClick={handleExecuteImport}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-elementar-blue to-elementar-teal px-4 py-1.5 text-xs font-extrabold text-white shadow-sm transition disabled:opacity-60"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>{importing ? 'Mengimpor...' : `Impor ${actionableImportCount} Akun`}</span>
                </button>
              </div>
            </div>

            <div className="max-h-72 overflow-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full min-w-[680px] border-collapse text-left text-[11px]">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="border-b border-slate-200 px-3 py-2">Baris</th>
                    <th className="border-b border-slate-200 px-3 py-2">Username</th>
                    <th className="border-b border-slate-200 px-3 py-2">Nama Lengkap</th>
                    <th className="border-b border-slate-200 px-3 py-2">Role</th>
                    <th className="border-b border-slate-200 px-3 py-2">Status</th>
                    <th className="border-b border-slate-200 px-3 py-2">Password</th>
                    <th className="border-b border-slate-200 px-3 py-2">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {importPreview.rows.map((r) => (
                    <tr key={`${r.rowNumber}-${r.username}`} className={!r.valid ? 'bg-rose-50/50' : ''}>
                      <td className="px-3 py-2 font-bold text-slate-500">#{r.rowNumber}</td>
                      <td className="px-3 py-2 font-bold text-elementar-navy">{r.username || '-'}</td>
                      <td className="px-3 py-2 text-slate-700">{r.name || '-'}</td>
                      <td className="px-3 py-2 text-slate-700">{r.role}</td>
                      <td className="px-3 py-2 text-slate-700">{r.status}</td>
                      <td className="px-3 py-2 text-slate-500">
                        {r.password ? 'Diatur' : 'Tetap'}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                            !r.valid
                              ? 'bg-rose-100 text-rose-800'
                              : r.actionType === 'create'
                              ? 'bg-emerald-100 text-emerald-800'
                              : r.actionType === 'update'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {r.note}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Modal inline Reset Password */}
      {resetTarget && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm sm:p-5">
          <form onSubmit={handleSubmitResetPassword} className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <div className="mb-1 text-xs font-extrabold text-amber-900">
                Reset Password untuk: {resetTarget.name} ({resetTarget.username})
              </div>
              <div className="relative">
                <input
                  type={showResetPassword ? 'text' : 'password'}
                  minLength={8}
                  required
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="Password baru minimal 8 karakter"
                  className="w-full rounded-xl border border-amber-300 bg-white py-2 pl-3.5 pr-10 text-sm outline-none focus:border-elementar-blue"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword((v) => !v)}
                  aria-label={showResetPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-elementar-navy"
                >
                  {showResetPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={busyId === resetTarget.id}
              className="rounded-xl bg-elementar-navy px-4 py-2 text-xs font-extrabold text-white hover:bg-elementar-navyDark disabled:opacity-60"
            >
              Simpan Password Baru
            </button>
            <button
              type="button"
              onClick={() => {
                setResetTarget(null);
                setResetPassword('');
              }}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>
          </form>
        </section>
      )}

      {/* Tabel Daftar Pengguna */}
      <section className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-soft sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-elementar-navy" />
            <div>
              <h3 className="text-base font-extrabold text-elementar-navy">
                Daftar Akun Pengelola &amp; Verifikator
              </h3>
              <p className="text-xs text-slate-500">
                Total {users.length} akun terdaftar di Spreadsheet (selain Superadmin utama)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadUsers}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-elementar-navy transition hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="bg-slate-50/90 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="border-b border-slate-200 px-3.5 py-3">Pengguna</th>
                <th className="border-b border-slate-200 px-3.5 py-3">Role</th>
                <th className="border-b border-slate-200 px-3.5 py-3">Status</th>
                <th className="border-b border-slate-200 px-3.5 py-3">Terakhir Login</th>
                <th className="border-b border-slate-200 px-3.5 py-3">Dibuat Oleh</th>
                <th className="border-b border-slate-200 px-3.5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Memuat daftar akun pengguna...
                  </td>
                </tr>
              )}
              {!loading && users.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Belum ada akun Verifikator tambahan. Gunakan form di atas untuk membuat akun baru.
                  </td>
                </tr>
              )}
              {!loading &&
                users.map((u) => {
                  const isBusy = busyId === u.id;
                  const isActive = u.status === 'Aktif';
                  const isMaster = u.id === 'MASTER' || String(u.username || '').toLowerCase() === 'superadmin';
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-elementar-navy">{u.name}</span>
                          {isMaster && (
                            <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-extrabold text-indigo-700">
                              Akun Utama
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">{u.username}</div>
                      </td>
                      <td className="px-3.5 py-3">
                        <select
                          value={u.role}
                          disabled={isBusy || isMaster}
                          onChange={(e) => handleChangeRole(u, e.target.value)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold outline-none disabled:opacity-75 ${
                            u.role === 'Superadmin'
                              ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
                              : 'border-teal-200 bg-teal-50 text-teal-800'
                          }`}
                        >
                          <option value="Verifikator">Verifikator</option>
                          <option value="Superadmin">Superadmin</option>
                        </select>
                      </td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.role === 'Superadmin' ? (
                            <ShieldCheck className="h-3 w-3" />
                          ) : (
                            <UserCheck className="h-3 w-3" />
                          )}
                          <span>{u.status}</span>
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-slate-600">{u.lastLogin || '-'}</td>
                      <td className="px-3.5 py-3 text-slate-600">{u.createdBy || '-'}</td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isMaster && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleStatus(u)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                                isActive
                                  ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              }`}
                            >
                              <Power className="h-3 w-3" />
                              <span>{isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setResetTarget(u);
                              setResetPassword('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-elementar-navy hover:bg-slate-50"
                          >
                            <KeyRound className="h-3 w-3" />
                            <span>Reset Password</span>
                          </button>

                          {!isMaster && (confirmDeleteId === u.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteUser(u)}
                                className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId('')}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-600"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(u.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
    </motion.div>
  );
}
