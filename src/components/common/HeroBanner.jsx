import React from 'react';
import { motion } from 'framer-motion';

export default function HeroBanner({ eyebrow, title, description, badges = [] }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-elementar-navyDark via-elementar-navy to-elementar-blue px-6 py-7 text-white shadow-hero sm:px-10 sm:py-9"
    >
      <div className="pointer-events-none absolute -right-20 -top-48 h-80 w-80 rounded-2xl border border-white/15 rotate-12" />
      <div className="pointer-events-none absolute right-24 -bottom-28 h-44 w-44 rounded-2xl border border-white/10 -rotate-12" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-1/3 bg-gradient-to-l from-elementar-teal/35 to-transparent" />

      <div className="relative z-10 max-w-2xl">
        <p className="m-0 text-[10px] font-black uppercase tracking-[0.18em] text-[#A9EAE5]">
          {eyebrow}
        </p>
        <h1 className="mt-2.5 mb-2 text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
        <p className="m-0 text-xs leading-relaxed text-[#E0EAF5] sm:text-sm">
          {description}
        </p>

        {badges.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {badges.map((item) => (
              <span
                key={item}
                className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-[#F0F7FF]"
              >
                {item}
              </span>
            ))}
          </div>
        )}
      </div>
    </motion.section>
  );
}
