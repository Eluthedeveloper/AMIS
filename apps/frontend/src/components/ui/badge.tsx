import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { STATUS_STYLES, STATE_STYLES } from '@/lib/constants';
import type { AttendanceStatus } from '@/types';

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium shadow-sm transition-colors',
        className,
      )}
      {...props}
    />
  );
}

export function StatusBadge({ status }: { status?: AttendanceStatus | null }) {
  if (!status) return <Badge className="border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 dark:text-slate-500">—</Badge>;
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.SCHEDULED;
  return (
    <Badge className={style.className}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {style.label}
    </Badge>
  );
}

const STAFF_STATUS_STYLES: Record<string, { label: string; className: string }> = {
  CHECKED_IN: { label: 'Checked in', className: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300' },
  CHECKED_OUT: { label: 'Checked out', className: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300' },
  MISSING_CHECK_OUT: { label: 'Missing check-out', className: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300' },
  NOT_STARTED: { label: 'Not started', className: 'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400' },
};

export function StaffStatusBadge({ status }: { status?: string | null }) {
  const style = (status && STAFF_STATUS_STYLES[status]) || STAFF_STATUS_STYLES.NOT_STARTED;
  return (
    <Badge className={style.className}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {style.label}
    </Badge>
  );
}

export function StateBadge({ state }: { state?: string | null }) {
  if (!state) return null;
  const style = STATE_STYLES[state];
  if (!style) {
    return <Badge className="border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{state.replace(/_/g, ' ')}</Badge>;
  }
  return (
    <Badge className={style.className}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {style.label}
    </Badge>
  );
}
