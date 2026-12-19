import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);

export const DEFAULT_TZ = 'Africa/Addis_Ababa';
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Returns the school-local YYYY-MM-DD date for a given instant. */
export function localDateString(instant: Date, tz = DEFAULT_TZ): string {
  return dayjs(instant).tz(tz).format('YYYY-MM-DD');
}

/** Returns 0..6 (Sunday..Saturday) for the given instant in the school timezone. */
export function localDayOfWeek(instant: Date, tz = DEFAULT_TZ): number {
  return dayjs(instant).tz(tz).day();
}

/** Returns minutes since local midnight (0..1439) for the given instant in the school timezone. */
export function localTimeMinutes(instant: Date, tz = DEFAULT_TZ): number {
  const local = dayjs(instant).tz(tz);
  return local.hour() * 60 + local.minute();
}

/**
 * Combines a local YYYY-MM-DD date and HH:mm time in the school timezone,
 * returning a UTC Date. This is the authoritative scheduled instant.
 */
export function zonedDateTime(dateStr: string, timeStr: string, tz = DEFAULT_TZ): Date {
  return dayjs.tz(`${dateStr} ${timeStr}`, 'YYYY-MM-DD HH:mm', tz).toDate();
}

export function minutesBetween(later: Date, earlier: Date): number {
  return Math.max(0, Math.round((later.getTime() - earlier.getTime()) / 60_000));
}

export function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * 60_000);
}

export function isValidTime(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function isValidDate(dateStr: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && dayjs(dateStr, 'YYYY-MM-DD', true).isValid();
}
