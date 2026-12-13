import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, User } from 'lucide-react';
import StatusAlert from '../common/StatusAlert';

export default function AdminLoginCard({ onLogin, loading, errorMessage }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await onLogin({ username: username.trim(), password });
    if (ok) setPassword('');
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="mx-auto max-w-lg rounded-2xl border border-slate-200/90 bg-white/95 p-6 shadow-soft sm:p-8"
    >
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-elementar-blue">
          <Lock className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-elementar-navy">
            Login Pengelola &amp; Verifikator
          </h2>
          <p className="text-xs text-slate-500">
            Superadmin atau Verifikator terotorisasi
          </p>
        </div>
      </div>

      <p className="mb-5 text-sm leading-relaxed text-slate-600">
        Masukkan username akun verifikator (atau biarkan kosong / isi{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-elementar-navy">
          superadmin
        </code>{' '}
        untuk Superadmin utama) beserta password yang terdaftar.
      </p>

      {errorMessage && (
        <StatusAlert variant="error" className="mb-4">
          {errorMessage}
        </StatusAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="adminUsername"
            className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-elementar-navy"
          >
            Username / Email (Opsional untuk Superadmin Utama)
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="adminUsername"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: verifikator@elementar.id atau superadmin"
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none transition focus:border-elementar-blue focus:ring-4 focus:ring-blue-500/10"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="adminPassword"
            className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-elementar-navy"
          >
            Password
          </label>
          <input
            id="adminPassword"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan password akun"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 outline-none transition focus:border-elementar-blue focus:ring-4 focus:ring-blue-500/10"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-elementar-blue to-elementar-teal px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {loading ? 'Memverifikasi...' : 'Masuk ke Dashboard'}
        </button>
      </form>
    </motion.section>
  );
}
