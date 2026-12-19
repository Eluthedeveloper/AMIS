import type { AttendanceStatus } from '@/types';

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const STATUS_STYLES: Record<AttendanceStatus, { label: string; className: string }> = {
  SCHEDULED: { label: 'Scheduled', className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700' },
  ON_TIME: { label: 'On time', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LATE: { label: 'Late', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  MISSED: { label: 'Missed', className: 'bg-red-50 text-red-700 border-red-200' },
  MISSING_SIGN_OUT: { label: 'No sign-out', className: 'bg-orange-50 text-orange-700 border-orange-200' },
  COMPLETED: { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CANCELLED: { label: 'Cancelled', className: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700' },
  PENDING_REVIEW: { label: 'Pending review', className: 'bg-violet-50 text-violet-700 border-violet-200' },
};

export const STATE_STYLES: Record<string, { label: string; className: string }> = {
  READY: { label: 'Ready to sign in', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  UPCOMING: { label: 'Upcoming', className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700' },
  IN_PROGRESS: { label: 'In progress', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  COMPLETED: { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  MISSED: { label: 'Missed', className: 'bg-red-50 text-red-700 border-red-200' },
  SCHEDULED: { label: 'Scheduled', className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700' },
  ON_TIME: { label: 'On time', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LATE: { label: 'Late', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  PENDING_REVIEW: { label: 'Pending review', className: 'bg-violet-50 text-violet-700 border-violet-200' },
  MISSING_SIGN_OUT: { label: 'No sign-out', className: 'bg-orange-50 text-orange-700 border-orange-200' },
  CANCELLED: { label: 'Cancelled', className: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700' },
  ARCHIVED: { label: 'Archived', className: 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700' },
};

export const VERIFICATION_POLICIES = [
  { value: 'SCHOOL_GPS', label: 'School GPS only' },
  { value: 'CLASSROOM_GPS', label: 'Classroom GPS' },
  { value: 'SCHOOL_GPS_AND_QR', label: 'School GPS + classroom QR' },
  { value: 'CLASSROOM_QR', label: 'Classroom QR only' },
  { value: 'NONE', label: 'No verification' },
] as const;
