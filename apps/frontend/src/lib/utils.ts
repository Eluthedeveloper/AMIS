import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNow, parseISO } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value?: string | Date | null, pattern = 'MMM d, yyyy') {
  if (!value) return '—';
  try {
    const date = typeof value === 'string' ? parseISO(value) : value;
    return format(date, pattern);
  } catch {
    return '—';
  }
}

export function formatTime(value?: string | Date | null) {
  if (!value) return '—';
  try {
    const date = typeof value === 'string' ? parseISO(value) : value;
    return format(date, 'h:mm a');
  } catch {
    return '—';
  }
}

export function formatClock(value?: string | null) {
  if (!value) return '—';
  const m = value.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return value;
  const h = Number(m[1]);
  const min = m[2];
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${min} ${suffix}`;
}

export function formatRelative(value?: string | Date | null) {
  if (!value) return '—';
  try {
    const date = typeof value === 'string' ? parseISO(value) : value;
    return formatDistanceToNow(date, { addSuffix: true });
  } catch {
    return '—';
  }
}

export function toDateInput(value?: string | Date | null) {
  if (!value) return '';
  try {
    const date = typeof value === 'string' ? parseISO(value) : value;
    return format(date, 'yyyy-MM-dd');
  } catch {
    return '';
  }
}

export function initials(name?: string) {
  if (!name) return '?';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export function titleCase(value?: string | null) {
  if (!value) return '';
  return value
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const maybe = error as {
      response?: { data?: { message?: string | string[] } };
      message?: string;
    };
    const message = maybe.response?.data?.message;
    if (Array.isArray(message)) return message.join(', ');
    if (typeof message === 'string' && message) return message;
    return maybe.message ?? 'Something went wrong';
  }
  return 'Something went wrong';
}

export function downloadBlob(content: string, filename: string, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
