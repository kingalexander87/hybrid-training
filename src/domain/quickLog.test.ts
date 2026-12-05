import { describe, expect, it } from 'vitest';
import { FOOD_CATALOG } from './foodCatalog';
import { habitHints, parseQuickLog } from './quickLog';
import type { CustomFood } from './types';
import { seedSnapshot } from '../data/snapshot';
import { addLoggedSession, applyQuickLog } from '../state/updates';

const morning = new Date(2026, 11, 5, 9, 0, 0);
const evening = new Date(2026, 11, 5, 19, 0, 0);

describe('food catalog', () => {
  it('covers a few hundred common foods, including what Alex eats', () => {
    expect(FOOD_CATALOG.length).toBeGreaterThanOrEqual(150);
    expect(FOOD_CATALOG.length).toBeLessThanOrEqual(250);
    for (const name of ['Ground turkey', 'Ground beef', 'Rice', 'Eggs', 'Ham', 'English muffin', 'Greek yogurt', 'Whey protein', 'Kodiak granola', 'Sun Chips', 'Rice cake', 'Chicken breast', 'Steak', 'Salmon', 'Elk', 'Venison', 'Bison', 'Pasta', 'Spinach', 'Asparagus', 'Broccoli', 'Fruit', 'Coffee with creamer']) {
      expect(FOOD_CATALOG.some((food) => food.name === name)).toBe(true);
    }
  });
});

describe('food parser', () => {
  it('splits a dinner into pasta, elk, spinach, and asparagus', () => {
    const parsed = parseQuickLog('I had pasta with elk and spinach and asparagus for dinner', { now: evening });
    expect(parsed.kind).toBe('food');
    if (parsed.kind !== 'food') return;
    expect(parsed.meal).toBe('dinner');
    expect(parsed.items.map((item) => item.name)).toEqual(['Pasta', 'Elk', 'Spinach', 'Asparagus']);
    expect(parsed.items.every((item) => !item.unknown)).toBe(true);
    expect(parsed.items.find((item) => item.name === 'Elk')?.proteinG).toBe(30);
    const hints = habitHints(parsed.items);
    expect(hints.fruitVeg).toBe(true);
    expect(hints.proteinEach).toBe(true);
  });

  it('reads counts, a named sandwich, and ounces of coffee', () => {
    const parsed = parseQuickLog('2 eggs and a breakfast sandwich, 32oz coffee', { now: morning });
    expect(parsed.kind).toBe('food');
    if (parsed.kind !== 'food') return;
    expect(parsed.meal).toBe('breakfast');
    const eggs = parsed.items.find((item) => item.name === 'Eggs');
    const sandwich = parsed.items.find((item) => item.name === 'Breakfast sandwich');
    const coffee = parsed.items.find((item) => item.name === 'Coffee');
    expect(eggs?.proteinG).toBe(12);
    expect(sandwich?.proteinG).toBe(30);
    expect(coffee?.proteinG).toBe(0);
    expect(parsed.items.some((item) => item.unknown)).toBe(false);
  });

  it('keeps an unknown food at 0g and accepts plurals, synonyms, and typos', () => {
    const unknown = parseQuickLog('zoomerbar for lunch', { now: morning });
    expect(unknown.kind).toBe('food');
    if (unknown.kind !== 'food') return;
    expect(unknown.meal).toBe('lunch');
    expect(unknown.items[0]?.unknown).toBe(true);
    expect(unknown.items[0]?.proteinG).toBe(0);

    const fuzzy = parseQuickLog('greek yoghurt and asparagas', { now: morning });
    if (fuzzy.kind !== 'food') throw new Error('expected food');
    expect(fuzzy.items.map((item) => item.name)).toEqual(['Greek yogurt', 'Asparagus']);

    const couple = parseQuickLog('a couple eggs', { now: morning });
    if (couple.kind !== 'food') throw new Error('expected food');
    expect(couple.items[0]?.proteinG).toBe(12);
  });

  it('uses a remembered custom food before the built-in serving', () => {
    const custom: CustomFood = {
      id: 'custom-elk',
      name: 'Elk',
      proteinG: 40,
      servingAmount: 4,
      servingUnit: 'oz',
      servingLabel: '4 oz',
      tags: ['protein'],
    };
    const parsed = parseQuickLog('elk for dinner', { now: evening, customFoods: [custom] });
    if (parsed.kind !== 'food') throw new Error('expected food');
    expect(parsed.items[0]?.proteinG).toBe(40);
    expect(parsed.items[0]?.catalogId).toBe('custom-elk');
  });
});

describe('workout parser', () => {
  it('reads a run with distance and time', () => {
    const parsed = parseQuickLog('ran 4 miles in 34 min');
    expect(parsed.kind).toBe('workout');
    if (parsed.kind !== 'workout') return;
    expect(parsed.cardio?.activityType).toBe('run');
    expect(parsed.cardio?.durationSec).toBe(34 * 60);
    expect(parsed.cardio?.distanceM).toBeCloseTo(4 * 1609.344, 0);
    expect(parsed.lifts).toHaveLength(0);
  });

  it('reads sets, reps, and weight, including 50s', () => {
    const parsed = parseQuickLog('leg press 3x12 at 270, RDL 3x10 50s');
    expect(parsed.kind).toBe('workout');
    if (parsed.kind !== 'workout') return;
    expect(parsed.lifts).toEqual([
      { name: 'Leg press', sets: 3, reps: 12, weightLb: 270 },
      { name: 'RDL', sets: 3, reps: 10, weightLb: 50 },
    ]);
  });

  it('reads a timed bike and a class', () => {
    const bike = parseQuickLog('45 min bike');
    if (bike.kind !== 'workout') throw new Error('expected workout');
    expect(bike.cardio?.activityType).toBe('bike');
    expect(bike.cardio?.durationSec).toBe(45 * 60);

    const klass = parseQuickLog('BodyPump class');
    if (klass.kind !== 'workout') throw new Error('expected workout');
    expect(klass.cardio?.activityType).toBe('class');
    expect(klass.cardio?.name).toBe('Body Pump class');
  });
});

describe('spoken food', () => {
  it('treats clock times as the meal time, not as a food', () => {
    const parsed = parseQuickLog('at 7:30 I had a slice of sourdough', { now: evening });
    expect(parsed.kind).toBe('food');
    if (parsed.kind !== 'food') return;
    expect(parsed.meal).toBe('breakfast');
    expect(parsed.time).toBe('07:30');
    expect(parsed.items.map((item) => item.name)).toEqual(['Sourdough']);
    expect(parsed.items[0]?.proteinG).toBe(4);
    expect(parsed.items.some((item) => /7/.test(item.name))).toBe(false);
  });

  it('ignores filler words and reads this morning as breakfast', () => {
    const parsed = parseQuickLog('um I think I had like 2 eggs this morning', { now: evening });
    if (parsed.kind !== 'food') throw new Error('expected food');
    expect(parsed.meal).toBe('breakfast');
    expect(parsed.time).toBe('08:00');
    expect(parsed.items.map((item) => item.name)).toEqual(['Eggs']);
    expect(parsed.items[0]?.proteinG).toBe(12);
  });

  it('reads 7:30am and two slices', () => {
    const parsed = parseQuickLog('7:30am two slices of sourdough', { now: evening });
    if (parsed.kind !== 'food') throw new Error('expected food');
    expect(parsed.time).toBe('07:30');
    expect(parsed.meal).toBe('breakfast');
    expect(parsed.items[0]?.name).toBe('Sourdough');
    expect(parsed.items[0]?.proteinG).toBe(8);
  });
});

describe('class phrases', () => {
  it('understands body pump without making it a food', () => {
    const short = parseQuickLog('did body pump');
    if (short.kind !== 'workout') throw new Error('expected workout');
    expect(short.cardio?.name).toBe('Body Pump class');
    expect(short.cardio?.activityType).toBe('class');

    const long = parseQuickLog('went to a body pump class 55 min');
    if (long.kind !== 'workout') throw new Error('expected workout');
    expect(long.cardio?.name).toBe('Body Pump class');
    expect(long.cardio?.durationSec).toBe(55 * 60);
  });
});

describe('apply quick log', () => {
  it('saves the meal, checks fruit and protein, and remembers a correction', () => {
    const parsed = parseQuickLog('I had pasta with elk and spinach and asparagus for dinner', { now: evening });
    if (parsed.kind !== 'food') throw new Error('expected food');
    const elk = parsed.items.find((item) => item.name === 'Elk');
    if (!elk) throw new Error('missing elk');
    const edited = { ...parsed, items: parsed.items.map((item) => (item.name === 'Elk' ? { ...item, proteinG: 40 } : item)) };
    const saved = applyQuickLog(seedSnapshot(), '2026-12-05', edited, '19:10');
    expect(saved.foodLog.map((entry) => entry.name)).toEqual(['Pasta', 'Elk', 'Spinach', 'Asparagus']);
    expect(saved.foodLog.reduce((sum, entry) => sum + entry.proteinG, 0)).toBe(7 + 40 + 1 + 3);
    const checks = saved.checks.find((item) => item.date === '2026-12-05');
    expect(checks?.fruitVeg).toBe(true);
    expect(checks?.proteinEach).toBe(true);
    expect(saved.customFoods.some((food) => food.name === 'Elk' && food.proteinG === 40)).toBe(true);
  });

  it('logs lifts onto that day and a run into the cardio log', () => {
    const lifts = parseQuickLog('leg press 3x12 at 270, RDL 3x10 50s');
    if (lifts.kind !== 'workout') throw new Error('expected workout');
    const withLifts = applyQuickLog(seedSnapshot(), '2026-12-08', lifts, '18:00');
    const session = withLifts.sessions.find((item) => item.date === '2026-12-08');
    expect(session?.exercises.some((exercise) => exercise.name === 'Leg press' && exercise.sets.length === 3 && exercise.sets[0]?.weightLb === 270 && exercise.sets[0]?.reps === 12 && exercise.sets[0]?.done)).toBe(true);
    expect(session?.exercises.some((exercise) => /rdl/i.test(exercise.name) && exercise.sets[0]?.weightLb === 50)).toBe(true);

    const run = parseQuickLog('ran 4 miles in 34 min');
    if (run.kind !== 'workout') throw new Error('expected workout');
    const withRun = applyQuickLog(seedSnapshot(), '2026-12-05', run, '09:00');
    expect(withRun.cardioLog[0]?.activityType).toBe('run');
    expect(withRun.cardioLog[0]?.durationSec).toBe(34 * 60);
    expect(withRun.cardioLog[0]?.source).toBe('quick-log');
  });

  it('logs a body pump class beside a skipped plan and keeps a second session', () => {
    const first = addLoggedSession(seedSnapshot(), '2026-12-05', {
      title: 'Body Pump',
      kind: 'class',
      time: '09:00',
      durationMin: 55,
      skipPlan: true,
    });
    const day = first.sessions.find((session) => session.date === '2026-12-05');
    expect(day?.planOutcome).toBe('skipped');
    expect(day?.title).toBeTruthy();
    expect(day?.loggedSessions?.map((item) => item.title)).toEqual(['Body Pump']);
    const second = addLoggedSession(first, '2026-12-05', {
      title: 'Gym session',
      kind: 'gym',
      time: '17:30',
      durationMin: 60,
      skipPlan: false,
    });
    const again = second.sessions.find((session) => session.date === '2026-12-05');
    expect(again?.loggedSessions?.map((item) => item.title)).toEqual(['Body Pump', 'Gym session']);
    expect(again?.planOutcome).toBe('skipped');
  });

  it('saves the sourdough phrase at 7:30 as breakfast', () => {
    const parsed = parseQuickLog('at 7:30 I had a slice of sourdough', { now: evening });
    if (parsed.kind !== 'food') throw new Error('expected food');
    const saved = applyQuickLog(seedSnapshot(), '2026-12-05', parsed, '19:00');
    expect(saved.foodLog.map((entry) => entry.name)).toEqual(['Sourdough']);
    expect(saved.foodLog[0]?.time).toBe('07:30');
    expect(saved.foodLog[0]?.mealSlot).toBe('breakfast');
  });
});
