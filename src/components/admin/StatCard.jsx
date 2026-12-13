import React from 'react';
import { motion } from 'framer-motion';

export default function StatCard({ label, value, Icon, tintClass = 'bg-blue-50 text-elementar-blue' }) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16 }}
      className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
          {label}
        </span>
        {Icon && (
          <span className={`rounded-xl p-1.5 ${tintClass}`}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <div className="mt-2.5 text-2xl font-black tracking-tight text-elementar-navy">
        {value ?? 0}
      </div>
    </motion.div>
  );
}
