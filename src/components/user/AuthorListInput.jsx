import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, X } from 'lucide-react';

export default function AuthorListInput({ authors, onChange }) {
  function handleFieldChange(index, field, value) {
    const next = authors.map((author, i) =>
      i === index ? { ...author, [field]: value } : author
    );
    onChange(next);
  }

  function handleCorrespondingChange(index) {
    const next = authors.map((author, i) => ({
      ...author,
      corresponding: i === index
    }));
    onChange(next);
  }

  function handleAdd() {
    onChange([...authors, { name: '', institution: '', corresponding: false }]);
  }

  function handleRemove(index) {
    if (authors.length <= 1) return;
    const filtered = authors.filter((_, i) => i !== index);
    if (!filtered.some((a) => a.corresponding)) {
      filtered[0] = { ...filtered[0], corresponding: true };
    }
    onChange(filtered);
  }

  return (
    <div>
      <label className="mb-2 block text-[11px] font-black uppercase tracking-wider text-slate-600">
        Daftar Penulis <span className="text-rose-500">*</span>
      </label>

      <div className="mb-1.5 hidden grid-cols-[1fr_1fr_195px_42px] gap-2 text-[10px] font-black uppercase tracking-wider text-slate-500 md:grid">
        <span>Nama Penulis</span>
        <span>Asal Institusi (Nama Kampus)</span>
        <span>Corresponding Author</span>
        <span />
      </div>

      <div className="space-y-2.5">
        <AnimatePresence initial={false}>
          {authors.map((author, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="grid grid-cols-1 gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 md:grid-cols-[1fr_1fr_195px_42px] md:border-0 md:bg-transparent md:p-0"
            >
              <input
                type="text"
                value={author.name}
                onChange={(e) => handleFieldChange(index, 'name', e.target.value)}
                placeholder={`Nama penulis ${index + 1}`}
                aria-label={`Nama penulis ${index + 1}`}
                required
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none transition focus:border-elementar-blue focus:ring-4 focus:ring-blue-500/10"
              />
              <input
                type="text"
                value={author.institution}
                onChange={(e) => handleFieldChange(index, 'institution', e.target.value)}
                placeholder="Asal institusi / nama kampus"
                aria-label={`Asal institusi penulis ${index + 1}`}
                required
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none transition focus:border-elementar-blue focus:ring-4 focus:ring-blue-500/10"
              />
              <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FBFF] px-3 text-[11px] font-bold text-slate-700 transition hover:border-blue-300">
                <input
                  type="radio"
                  name="correspondingAuthor"
                  checked={Boolean(author.corresponding)}
                  onChange={() => handleCorrespondingChange(index)}
                  className="h-4 w-4 accent-elementar-blue"
                />
                <span className="truncate">Pilih Corresponding</span>
              </label>
              <button
                type="button"
                onClick={() => handleRemove(index)}
                disabled={authors.length <= 1}
                title={authors.length <= 1 ? 'Minimal satu penulis' : 'Hapus penulis'}
                className="grid h-11 w-full place-items-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40 md:w-[42px]"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <button
        type="button"
        onClick={handleAdd}
        className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/70 px-3.5 py-2 text-xs font-extrabold text-elementar-blue transition hover:bg-blue-100/70"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>Tambah Penulis</span>
      </button>

      <p className="mt-1.5 mb-0 text-[11px] text-slate-500">
        Lengkapi nama dan asal institusi setiap penulis, lalu pilih tepat satu Corresponding Author.
      </p>
    </div>
  );
}
