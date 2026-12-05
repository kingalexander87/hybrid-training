export function todayISO(now = new Date()): string {
  return formatISO(now);
}

export function formatISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(iso: string, days: number): string {
  const date = parseISO(iso);
  date.setDate(date.getDate() + days);
  return formatISO(date);
}

export function diffDays(from: string, to: string): number {
  const a = parseISO(from).getTime();
  const b = parseISO(to).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** Monday of the week that contains `iso`. Weeks start Monday. */
export function mondayOf(iso: string): string {
  const day = parseISO(iso).getDay();
  const delta = day === 0 ? -6 : 1 - day;
  return addDays(iso, delta);
}

export function weekdayIndex(iso: string): number {
  return parseISO(iso).getDay();
}

/** `Tue, Dec 8` */
export function formatDay(iso: string): string {
  return parseISO(iso).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatLong(iso: string): string {
  return formatDay(iso);
}

export function formatShort(iso: string): string {
  return parseISO(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatWeekday(iso: string): string {
  return parseISO(iso).toLocaleDateString(undefined, { weekday: 'short' });
}

export function formatMonth(iso: string): string {
  return parseISO(iso).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function nowTime(now = new Date()): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

/** `17:51` -> `5:51 PM`, matching the food log clock. */
export function formatClock(time: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return time;
  const hour24 = Number(match[1]);
  const minute = match[2];
  if (hour24 > 23 || Number(minute) > 59) return time;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour = hour24 % 12 || 12;
  return `${hour}:${minute} ${suffix}`;
}

export function daysOutLabel(days: number): string {
  if (days < 0) {
    const n = Math.abs(days);
    return n === 1 ? '1 day ago' : `${n} days ago`;
  }
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `${days} days out`;
}
