import type { ReactNode } from 'react';
import { BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/feedback';

export function ChartCard({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <div className={cn('rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)]', className)}>
      <div className="flex flex-col gap-3 border-b border-slate-100 dark:border-slate-800 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">{title}</h3>
          {description && <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400 dark:text-slate-500">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={cn('p-5', contentClassName)}>{children}</div>
    </div>
  );
}

export function ChartEmpty({
  title = 'No data to display',
  description = 'There is not enough data for this period yet.',
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="flex h-[260px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 px-6 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white dark:bg-slate-900 text-slate-400 dark:text-slate-500 shadow-sm">
        <BarChart3 className="h-5 w-5" />
      </div>
      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{title}</p>
      <p className="max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400 dark:text-slate-500">{description}</p>
    </div>
  );
}

export function ChartLoading({ height = 260 }: { height?: number }) {
  return (
    <div className="space-y-3" style={{ height }}>
      <div className="flex h-full items-end gap-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 p-4">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="w-full" style={{ height: `${20 + ((i * 17) % 65)}%` }}>
            <Skeleton className="h-full w-full rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChartLegend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

import { useTheme } from '@/hooks/use-theme';

export function useChartTheme() {
  const { theme } = useTheme();
  const dark = theme === 'dark';
  return {
    dark,
    grid: dark ? '#263449' : '#e2e8f0',
    axis: dark ? '#94a3b8' : '#64748b',
    cursor: dark ? '#334155' : '#f1f5f9',
    tooltip: {
      borderRadius: 12,
      border: dark ? '1px solid #263449' : '1px solid #e2e8f0',
      backgroundColor: dark ? '#151F32' : '#ffffff',
      color: dark ? '#F1F5F9' : '#0f172a',
      boxShadow: dark ? '0 12px 30px -15px rgba(0,0,0,0.6)' : '0 10px 30px -15px rgba(15,23,42,0.25)',
      fontSize: 12,
      padding: '10px 12px',
    } as const,
    colors: {
      primary: dark ? '#60A5FA' : '#0f172a',
      emerald: '#34D399',
      emeraldDark: '#10b981',
      sky: '#38BDF8',
      amber: '#FBBF24',
      rose: '#F87171',
      slate: dark ? '#64748B' : '#94a3b8',
      violet: '#A78BFA',
    },
  };
}

export const chartColors = {
  primary: '#0f172a',
  emerald: '#10b981',
  emeraldDark: '#059669',
  sky: '#0ea5e9',
  amber: '#f59e0b',
  rose: '#f43f5e',
  slate: '#94a3b8',
  violet: '#8b5cf6',
};

export function tooltipStyle() {
  return {
    borderRadius: 12,
    border: '1px solid #e2e8f0',
    boxShadow: '0 10px 30px -15px rgba(15,23,42,0.25)',
    fontSize: 12,
    padding: '10px 12px',
  } as const;
}
