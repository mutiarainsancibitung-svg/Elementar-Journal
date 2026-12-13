import React from 'react';
import { Check } from 'lucide-react';

const STEPS = [
  { id: 1, title: 'Isi Formulir', subtitle: 'Data artikel & upload dokumen' },
  { id: 2, title: 'Periksa & Pratinjau', subtitle: 'Verifikasi sebelum kirim' },
  { id: 3, title: 'Nomor Registrasi', subtitle: 'Tercatat ke Sheet & Drive' }
];

export default function StepIndicator({ activeStep }) {
  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
      {STEPS.map((step) => {
        const isDone = step.id < activeStep;
        const isActive = step.id === activeStep;

        return (
          <div
            key={step.id}
            className={`flex items-center gap-3 rounded-2xl border px-4 py-3 transition ${
              isDone
                ? 'border-emerald-200 bg-emerald-50'
                : isActive
                  ? 'border-elementar-blue/40 bg-white shadow-sm'
                  : 'border-slate-200 bg-white/80'
            }`}
          >
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-black text-white ${
                isDone
                  ? 'bg-emerald-600'
                  : isActive
                    ? 'bg-gradient-to-br from-elementar-blue to-elementar-teal'
                    : 'bg-slate-300'
              }`}
            >
              {isDone ? <Check className="h-4 w-4 stroke-[2.5]" /> : `0${step.id}`}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-elementar-navy">
                {step.title}
              </div>
              <div className="truncate text-[11px] text-slate-500">
                {step.subtitle}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
