import { addDays } from './dates';

export interface WeighPoint {
  date: string;
  weightLb: number;
}

export interface TrendPoint {
  date: string;
  weightLb: number;
  average: number;
}

export function sevenDayAverages(entries: WeighPoint[]): TrendPoint[] {
  const byDate = new Map<string, number[]>();
  for (const entry of entries) {
    const list = byDate.get(entry.date) ?? [];
    list.push(entry.weightLb);
    byDate.set(entry.date, list);
  }
  const days = [...byDate.keys()].sort();
  const daily = days.map((date) => {
    const values = byDate.get(date) ?? [];
    const weightLb = values.reduce((sum, value) => sum + value, 0) / values.length;
    return { date, weightLb };
  });
  return daily.map((point) => {
    const start = addDays(point.date, -6);
    const window = daily.filter((item) => item.date >= start && item.date <= point.date);
    const average = window.reduce((sum, item) => sum + item.weightLb, 0) / window.length;
    return { date: point.date, weightLb: round1(point.weightLb), average: round1(average) };
  });
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export type DayMark = 'future' | 'before' | 'done' | 'rest' | 'pending' | 'open' | 'miss';

export function dayStatus(args: {
  date: string;
  today: string;
  trackingStart: string | null;
  plan: { rest: boolean; optionalRest: boolean };
  session?: { completed: boolean; restedInstead: boolean; dirty?: boolean; loggedSessions?: unknown[] } | null;
}): DayMark {
  const { date, today, trackingStart, plan, session } = args;
  if (date > today) return 'future';
  if (!trackingStart || date < trackingStart) return date === today ? statusForToday(plan, session) : 'before';
  if ((session?.loggedSessions?.length ?? 0) > 0) return 'done';
  if (session?.completed && !session.restedInstead) return 'done';
  if (session?.restedInstead || plan.rest || plan.optionalRest) return 'rest';
  if (date === today) return 'pending';
  if (session?.dirty) return 'open';
  return 'miss';
}

function statusForToday(
  plan: { rest: boolean; optionalRest: boolean },
  session?: { completed: boolean; restedInstead: boolean; loggedSessions?: unknown[] } | null,
): DayMark {
  if ((session?.loggedSessions?.length ?? 0) > 0) return 'done';
  if (session?.completed && !session.restedInstead) return 'done';
  if (session?.restedInstead || plan.rest || plan.optionalRest) return 'rest';
  return 'pending';
}

export function streakLabel(streak: number): string {
  if (streak <= 0) return 'No streak yet';
  if (streak === 1) return '1 session streak';
  return `${streak} session streak`;
}

export function streakEnding(today: string, statusOf: (date: string) => DayMark): number {
  let cursor = today;
  if (statusOf(today) === 'pending') cursor = addDays(today, -1);
  let streak = 0;
  for (let i = 0; i < 500; i += 1) {
    const status = statusOf(cursor);
    if (status === 'miss' || status === 'before' || status === 'future') break;
    if (status === 'done') streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function trackingStart(dates: string[]): string | null {
  const sorted = dates.filter(Boolean).sort();
  return sorted[0] ?? null;
}

export interface VolumeSession {
  date: string;
  completed: boolean;
  restedInstead: boolean;
  exercises: { kind: string; sets: { done: boolean; minutes: number | null }[] }[];
}

export interface WeekVolume {
  completed: number;
  setsLogged: number;
  minutesLogged: number;
}

export function weekVolume(sessions: VolumeSession[], monday: string): WeekVolume {
  const end = addDays(monday, 6);
  let completed = 0;
  let setsLogged = 0;
  let minutesLogged = 0;
  for (const session of sessions) {
    if (session.date < monday || session.date > end) continue;
    if (session.completed && !session.restedInstead) completed += 1;
    for (const exercise of session.exercises) {
      for (const set of exercise.sets) {
        if (!set.done) continue;
        if (exercise.kind === 'cardio') minutesLogged += set.minutes ?? 0;
        else setsLogged += 1;
      }
    }
  }
  return { completed, setsLogged, minutesLogged };
}
