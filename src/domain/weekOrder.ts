import type { AppSnapshot } from '../data/snapshotTypes';
import { addDays, diffDays, mondayOf } from './dates';

function stamp(snapshot: AppSnapshot, patch: Partial<AppSnapshot>): AppSnapshot {
  return { ...snapshot, ...patch, updatedAt: new Date().toISOString(), schemaVersion: 1 };
}

export const IDENTITY_WEEK = [0, 1, 2, 3, 4, 5, 6];

export interface WeekLayout {
  weekOf: string;
  /** order[i] is the source day offset shown on weekday i (0 = Monday). */
  order: number[];
}

export function normalizeOrder(order: number[] | undefined): number[] {
  if (!order || order.length !== 7) return [...IDENTITY_WEEK];
  const unique = new Set(order);
  if (unique.size !== 7 || order.some((value) => value < 0 || value > 6)) return [...IDENTITY_WEEK];
  return order.slice();
}

export function orderForWeek(settings: { weekLayouts?: WeekLayout[]; defaultWeekOrder?: number[] }, monday: string): number[] {
  const layout = settings.weekLayouts?.find((item) => item.weekOf === monday);
  return normalizeOrder(layout?.order ?? settings.defaultWeekOrder);
}

export function sourceDateFor(settings: { weekLayouts?: WeekLayout[]; defaultWeekOrder?: number[] }, date: string): string {
  const monday = mondayOf(date);
  const offset = diffDays(monday, date);
  const order = orderForWeek(settings, monday);
  return addDays(monday, order[offset] ?? offset);
}

export function swapOffsets(order: number[], fromOffset: number, toOffset: number): number[] {
  const next = normalizeOrder(order);
  const from = next[fromOffset];
  next[fromOffset] = next[toOffset];
  next[toOffset] = from;
  return next;
}

export type SwapResult =
  | { ok: true; snapshot: AppSnapshot }
  | { ok: false; reason: 'same-day' | 'different-week' | 'completed' };

/** Swap two days inside one week. Logged sessions move with the workout. */
export function swapTrainingDays(
  snapshot: AppSnapshot,
  dateA: string,
  dateB: string,
  options?: { force?: boolean; makeDefault?: boolean },
): SwapResult {
  if (dateA === dateB) return { ok: false, reason: 'same-day' };
  const monday = mondayOf(dateA);
  if (mondayOf(dateB) !== monday) return { ok: false, reason: 'different-week' };
  const sessionA = snapshot.sessions.find((session) => session.date === dateA);
  const sessionB = snapshot.sessions.find((session) => session.date === dateB);
  const blocked = [sessionA, sessionB].some((session) => session?.completed && !session.restedInstead);
  if (blocked && !options?.force) return { ok: false, reason: 'completed' };
  const order = swapOffsets(orderForWeek(snapshot.settings, monday), diffDays(monday, dateA), diffDays(monday, dateB));
  const weekLayouts = [
    ...(snapshot.settings.weekLayouts ?? []).filter((item) => item.weekOf !== monday),
    { weekOf: monday, order },
  ];
  const sessions = snapshot.sessions.map((session) => {
    if (session.date === dateA) return { ...session, date: dateB, dirty: true };
    if (session.date === dateB) return { ...session, date: dateA, dirty: true };
    return session;
  });
  const locationByDate = { ...snapshot.settings.locationByDate };
  const locA = locationByDate[dateA];
  const locB = locationByDate[dateB];
  if (locA === undefined) delete locationByDate[dateB];
  else locationByDate[dateB] = locA;
  if (locB === undefined) delete locationByDate[dateA];
  else locationByDate[dateA] = locB;
  const defaultWeekOrder = options?.makeDefault ? order : snapshot.settings.defaultWeekOrder ?? [...IDENTITY_WEEK];
  return {
    ok: true,
    snapshot: stamp(snapshot, {
      sessions,
      settings: { ...snapshot.settings, weekLayouts, locationByDate, defaultWeekOrder },
    }),
  };
}

/** Change which plan shows on these two dates. Logged sessions stay on the calendar day. */
export function retargetWeek(snapshot: AppSnapshot, dateA: string, dateB: string): SwapResult {
  if (dateA === dateB) return { ok: false, reason: 'same-day' };
  const monday = mondayOf(dateA);
  if (mondayOf(dateB) !== monday) return { ok: false, reason: 'different-week' };
  const order = swapOffsets(orderForWeek(snapshot.settings, monday), diffDays(monday, dateA), diffDays(monday, dateB));
  const weekLayouts = [
    ...(snapshot.settings.weekLayouts ?? []).filter((item) => item.weekOf !== monday),
    { weekOf: monday, order },
  ];
  return {
    ok: true,
    snapshot: stamp(snapshot, { settings: { ...snapshot.settings, weekLayouts } }),
  };
}

export function makeWeekDefault(snapshot: AppSnapshot, date: string): AppSnapshot {
  const monday = mondayOf(date);
  const order = orderForWeek(snapshot.settings, monday);
  return stamp(snapshot, { settings: { ...snapshot.settings, defaultWeekOrder: order } });
}
