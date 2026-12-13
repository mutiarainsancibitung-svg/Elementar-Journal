import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import StatusAlert from '../common/StatusAlert';

export default function AdminLoginCard({ onLogin, loading, errorMessage }) {
  const [password, setPassword] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await onLogin(password);
    if (ok) setPassword('');
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-soft sm:p-7"
    >
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-elementar-blue">
          <Lock className="h-5 w-5" />
        </span>
        <div>
          <h2 className="m-0 text-lg font-extrabold text-elementar-navy">
            Login Administrator
          </h2>
          <p className="mt-0.5 mb-0 text-[11px] text-slate-500">
            Gunakan password khusus admin dari menu Sistem ELEMENTAR pada Google Spreadsheet.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="adminPassword"
            className="mb-1.5 block text-[11px] font-black uppercase tracking-wider text-slate-600"
          >
            Password Admin
          </label>
          <input
            id="adminPassword"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            placeholder="Masukkan password admin"
            required
            className="h-11 w-full rounded-xl border border-slate-200 bg-[#FBFDFF] px-3.5 text-xs text-slate-800 outline-none transition focus:border-elementar-blue focus:bg-white focus:ring-4 focus:ring-blue-500/10"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1D5BC1] via-elementar-blue to-elementar-teal px-4 py-3 text-xs font-extrabold text-white shadow-md transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0"
        >
          {loading ? 'Memeriksa...' : 'Masuk ke Dashboard'}
        </button>

        {errorMessage && <StatusAlert variant="error">{errorMessage}</StatusAlert>}
      </form>
    </motion.section>
  );
}
