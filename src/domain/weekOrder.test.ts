import { describe, expect, it } from 'vitest';
import { seedSnapshot } from '../data/snapshot';
import { sessionFromPlan } from '../state/sessions';
import { buildDayPlan } from './plan';
import { IDENTITY_WEEK, makeWeekDefault, sourceDateFor, swapOffsets, swapTrainingDays } from './weekOrder';
import { DEFAULT_EQUIPMENT } from './library';

function withSession(snapshot: ReturnType<typeof seedSnapshot>, date: string, completed = false) {
  const plan = buildDayPlan({ date, equipment: DEFAULT_EQUIPMENT, event: null });
  const session = { ...sessionFromPlan(plan), completed, dirty: completed, completedAt: completed ? `${date}T18:00:00` : undefined };
  return { ...snapshot, sessions: [...snapshot.sessions, session] };
}

describe('week swap', () => {
  it('swaps two offsets and leaves the rest of the week', () => {
    expect(swapOffsets(IDENTITY_WEEK, 1, 2)).toEqual([0, 2, 1, 3, 4, 5, 6]);
  });

  it('moves logged sessions and the plan inside that week only', () => {
    let snapshot = seedSnapshot();
    snapshot = withSession(snapshot, '2026-12-08');
    snapshot = withSession(snapshot, '2026-12-09', true);
    const blocked = swapTrainingDays(snapshot, '2026-12-08', '2026-12-09');
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.reason).toBe('completed');
    const swapped = swapTrainingDays(snapshot, '2026-12-08', '2026-12-09', { force: true });
    expect(swapped.ok).toBe(true);
    if (!swapped.ok) return;
    const tue = swapped.snapshot.sessions.find((session) => session.date === '2026-12-08');
    const wed = swapped.snapshot.sessions.find((session) => session.date === '2026-12-09');
    expect(wed?.title).toBe('Legs');
    expect(tue?.title).toBe('Easy cardio');
    expect(wed?.completed).toBe(false);
    expect(tue?.completed).toBe(true);
    expect(sourceDateFor(swapped.snapshot.settings, '2026-12-08')).toBe('2026-12-09');
    expect(sourceDateFor(swapped.snapshot.settings, '2026-12-15')).toBe('2026-12-15');
  });

  it('rejects a swap across weeks and can become the default', () => {
    const snapshot = seedSnapshot();
    const across = swapTrainingDays(snapshot, '2026-12-08', '2026-12-15');
    expect(across.ok).toBe(false);
    const once = swapTrainingDays(snapshot, '2026-12-08', '2026-12-09', { makeDefault: true });
    expect(once.ok).toBe(true);
    if (!once.ok) return;
    expect(once.snapshot.settings.defaultWeekOrder).toEqual([0, 2, 1, 3, 4, 5, 6]);
    expect(sourceDateFor(once.snapshot.settings, '2026-12-22')).toBe('2026-12-23');
    const again = makeWeekDefault(once.snapshot, '2026-12-08');
    expect(again.settings.defaultWeekOrder).toEqual([0, 2, 1, 3, 4, 5, 6]);
  });
});
