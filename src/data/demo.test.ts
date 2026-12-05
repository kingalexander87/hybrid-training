import { describe, expect, it } from 'vitest';
import { addDays, diffDays } from '../domain/dates';
import { isStrengthFocus } from '../domain/types';
import { seedSnapshot } from './snapshot';
import { buildDemoSnapshot, demoSwap } from './demo';
import { proteinSum } from '../domain/nutrition';

describe('demo snapshot', () => {
  const today = '2026-12-05';
  const demo = buildDemoSnapshot(today);

  it('is labeled demo and does not start from the caller’s log', () => {
    const real = seedSnapshot();
    real.sessions = [];
    const swapped = demoSwap(real, today);
    expect(swapped.backup).toBe(real);
    expect(swapped.next.demo).toBe(true);
    expect(swapped.next.sessions.length).toBeGreaterThan(0);
    expect(demoSwap(swapped.next, today).backup).toBeNull();
  });

  it('covers about three weeks, a HYROX date ten weeks out, and an open lift', () => {
    const dates = demo.sessions.map((session) => session.date).sort();
    expect(dates[0]).toBe(addDays(today, -21));
    expect(dates.at(-1)).toBe(addDays(today, -1));
    expect(demo.sessions.filter((session) => session.completed).length).toBeGreaterThan(12);
    const event = demo.events[0];
    expect(event?.type).toBe('hyrox');
    expect(diffDays(today, event?.date ?? today)).toBe(70);
    expect(demo.settings.activeEventId).toBe(event?.id);
    const open = demo.sessions.find((session) => session.dirty && !session.completed && isStrengthFocus(session.focus));
    expect(open?.exercises.some((exercise) => exercise.sets.some((set) => set.done && (set.weightLb != null || set.reps != null)))).toBe(true);
    expect(open?.exercises.some((exercise) => exercise.tags.length > 0)).toBe(true);
    expect(open?.exercises[0]?.sets.some((set) => !set.done)).toBe(true);
  });

  it('trends weigh-ins down from about 192 and logs food toward 125 g', () => {
    const weights = [...demo.weighIns].sort((a, b) => a.date.localeCompare(b.date));
    expect(weights).toHaveLength(7);
    expect(weights[0]?.weightLb).toBeGreaterThan(191);
    expect(weights.at(-1)?.weightLb).toBeLessThan(weights[0]?.weightLb ?? 0);
    const protein = proteinSum(demo.foodLog.filter((entry) => entry.date === today));
    expect(protein).toBeGreaterThan(80);
    expect(protein).toBeLessThan(125);
    expect(demo.recoveryLogs.length).toBe(2);
  });
});
