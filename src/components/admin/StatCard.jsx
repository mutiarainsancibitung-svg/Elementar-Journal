import React from 'react';
import { motion } from 'framer-motion';

export default function StatCard({ label, value, Icon, tintClass = 'bg-blue-50 text-elementar-blue' }) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16 }}
      className="relative flex h-full min-h-[104px] flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-extrabold uppercase tracking-wider leading-snug text-slate-500">
          {label}
        </span>
        {Icon && (
          <span className={`shrink-0 rounded-xl p-2 ${tintClass}`}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <div className="mt-3 text-2xl font-black tracking-tight text-elementar-navy sm:text-3xl">
        {value ?? 0}
      </div>
    </motion.div>
  );
}
