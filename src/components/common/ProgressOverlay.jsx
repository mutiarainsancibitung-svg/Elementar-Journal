import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Check, Loader2 } from 'lucide-react';

export default function ProgressOverlay({
  open,
  title,
  message,
  percent = 5,
  statusLabel,
  done = false,
  success = true,
  steps = [],
  activeStage = 0
}) {
  const safePercent = Math.max(3, Math.min(100, Number(percent) || 3));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1B30]/80 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl"
          >
            <div
              className={`mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl ${
                done
                  ? success
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-rose-50 text-rose-600'
                  : 'bg-blue-50 text-elementar-blue'
              }`}
            >
              {done ? (
                success ? (
                  <Check className="h-7 w-7 stroke-[2.5]" />
                ) : (
                  <AlertTriangle className="h-7 w-7" />
                )
              ) : (
                <Loader2 className="h-7 w-7 animate-spin" />
              )}
            </div>

            <h3 className="m-0 text-base font-extrabold text-elementar-navy">
              {title || 'Memproses Dokumen'}
            </h3>
            <p className="mt-1.5 mb-0 text-xs leading-relaxed text-slate-500">
              {message || 'Sedang memproses. Mohon jangan tutup halaman.'}
            </p>

            <div className="mt-5 h-2 overflow-hidden rounded-xl bg-slate-100">
              <div
                className="h-full rounded-xl bg-gradient-to-r from-elementar-blue to-elementar-aqua transition-all duration-300"
                style={{ width: `${safePercent}%` }}
              />
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span>{safePercent}%</span>
              {statusLabel && <span>{statusLabel}</span>}
            </div>

            {steps.length > 0 && (
              <ol className="mt-4 space-y-2 p-0 text-left list-none">
                {steps.map((label, idx) => {
                  const stepNo = idx + 1;
                  let state = 'pending';
                  if (done && success) state = 'done';
                  else if (done && !success && stepNo === activeStage) state = 'failed';
                  else if (stepNo < activeStage) state = 'done';
                  else if (stepNo === activeStage) state = 'active';

                  const rowCls =
                    state === 'done'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : state === 'failed'
                        ? 'border-rose-200 bg-rose-50 text-rose-800'
                        : state === 'active'
                          ? 'border-blue-200 bg-blue-50 text-elementar-blue'
                          : 'border-slate-200 bg-slate-50 text-slate-400';

                  const badgeCls =
                    state === 'done'
                      ? 'bg-emerald-600 text-white'
                      : state === 'failed'
                        ? 'bg-rose-600 text-white'
                        : state === 'active'
                          ? 'bg-elementar-blue text-white'
                          : 'bg-slate-200 text-slate-600';

                  return (
                    <li
                      key={label}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-bold ${rowCls}`}
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-lg text-[10px] font-extrabold ${badgeCls}`}
                      >
                        {state === 'done' ? '✓' : stepNo}
                      </span>
                      <span>{label}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
