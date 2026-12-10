import React from 'react';
import { Badge } from '@/components/ui/badge';

const STUDENT_STYLES = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
  SUSPENDED: 'bg-red-50 text-red-700 border-red-200',
  GRADUATED: 'bg-blue-50 text-blue-700 border-blue-200',
};

const TEACHER_STYLES = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
  SUSPENDED: 'bg-red-50 text-red-700 border-red-200',
};

const CLASS_STYLES = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
  ARCHIVED: 'bg-amber-50 text-amber-700 border-amber-200',
};

export function StudentStatusBadge({ value }) {
  return (
    <Badge variant="outline" className={STUDENT_STYLES[value] || 'bg-slate-100 text-slate-600'}>
      {value || '-'}
    </Badge>
  );
}

export function TeacherStatusBadge({ value }) {
  return (
    <Badge variant="outline" className={TEACHER_STYLES[value] || 'bg-slate-100 text-slate-600'}>
      {value || '-'}
    </Badge>
  );
}

export function ClassStatusBadge({ value }) {
  return (
    <Badge variant="outline" className={CLASS_STYLES[value] || 'bg-slate-100 text-slate-600'}>
      {value || '-'}
    </Badge>
  );
}

export function AccountLinkBadge({ linked, email }) {
  if (linked) {
    return (
      <div className="flex items-center gap-1.5">
        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
          연결됨
        </Badge>
        {email && (
          <span className="text-xs text-slate-400 truncate max-w-[140px]" title={email}>
            {email}
          </span>
        )}
      </div>
    );
  }
  return (
    <Badge variant="outline" className="bg-slate-50 text-slate-500 border-slate-200">
      미연결
    </Badge>
  );
}