import React from 'react';
import { cn } from '@/lib/utils';

const STATUS_STYLES = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  SUSPENDED: 'bg-amber-50 text-amber-700 border-amber-200',
  TEST: 'bg-violet-50 text-violet-700 border-violet-200',
  TERMINATED: 'bg-slate-100 text-slate-500 border-slate-200',
};

const CONTRACT_STYLES = {
  TRIAL: 'bg-blue-50 text-blue-700 border-blue-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  OVERDUE: 'bg-red-50 text-red-700 border-red-200',
  TERMINATED: 'bg-slate-100 text-slate-500 border-slate-200',
};

export function StatusBadge({ value }) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border',
        STATUS_STYLES[value] || 'bg-slate-100 text-slate-500 border-slate-200'
      )}
    >
      {value || '-'}
    </span>
  );
}

export function ContractBadge({ value }) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border',
        CONTRACT_STYLES[value] || 'bg-slate-100 text-slate-500 border-slate-200'
      )}
    >
      {value || '-'}
    </span>
  );
}