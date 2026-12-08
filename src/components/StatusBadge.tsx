import React from 'react';

const STYLES: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  SENT: 'bg-blue-50 text-blue-700 border-blue-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  INVOICED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  UNPAID: 'bg-rose-50 text-rose-700 border-rose-200',
  PARTIAL: 'bg-amber-50 text-amber-700 border-amber-200',
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-slate-200 text-slate-600 border-slate-300 line-through',
  ADVANCE: 'bg-sky-50 text-sky-700 border-sky-200',
  BALANCE: 'bg-teal-50 text-teal-700 border-teal-200',
  FULL: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  LOGIN: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  CREATE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UPDATE: 'bg-amber-50 text-amber-700 border-amber-200',
  DELETE: 'bg-rose-50 text-rose-700 border-rose-200',
  PRINT: 'bg-purple-50 text-purple-700 border-purple-200',
};

export const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
  const key = (value || '').toUpperCase();
  const cls = STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {value}
    </span>
  );
};
