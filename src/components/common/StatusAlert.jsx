import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const VARIANTS = {
  error: {
    box: 'border-rose-200 bg-rose-50 text-rose-800',
    Icon: AlertCircle
  },
  success: {
    box: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    Icon: CheckCircle2
  },
  warning: {
    box: 'border-amber-200 bg-amber-50 text-amber-900',
    Icon: Info
  }
};

export default function StatusAlert({ variant = 'error', children, className = '' }) {
  if (!children) return null;
  const { box, Icon } = VARIANTS[variant] || VARIANTS.error;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${box} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
