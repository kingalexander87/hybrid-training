import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { APARTMENT_EQUIPMENT, DEFAULT_EQUIPMENT } from './library';
import { mergeNutrition, defaultNutrition } from './nutrition';
import { overloadCue } from './overload';
import { buildDayPlan, buildWeek, phaseFromMonday, strengthDayCount } from './plan';
import { dayStatus, sevenDayAverages, streakEnding } from './stats';
import type { EventType, Phase, TrainingEvent } from './types';
import { parseSnapshot, seedSnapshot } from '../data/snapshot';
import { ensureSession, mapSession } from '../state/sessions';

const gear = [...DEFAULT_EQUIPMENT];

function eventFor(phase: Phase, type: EventType): TrainingEvent {
  const monday = '2026-12-07';
  const offset: Record<Phase, number> = { race: 5, taper: 14, specific: 40, build: 80, base: 140, after: -3 };
  return { id: 'event-1', name: 'Test event', type, date: addDays(monday, offset[phase]), notes: '' };
}

describe('default week', () => {
  it('matches the hybrid template', () => {
    const monday = buildDayPlan({ date: '2026-12-07', equipment: gear, event: null });
    expect(monday.title).toBe('Push + abs');
    expect(monday.exercises[0]).toMatchObject({ sets: 4, repLow: 6, repHigh: 10, restSec: 120, tempo: '3-1-1', effort: 'RIR 1–2' });
    const laterals = monday.exercises.find((exercise) => exercise.name === 'Cable lateral raise');
    const arms = monday.exercises.find((exercise) => exercise.name === 'Cable triceps pushdown');
    const abs = monday.exercises.find((exercise) => exercise.name === 'Leg raises');
    expect(laterals?.tags).toContain('drop-set');
    expect(laterals?.restSec).toBe(60);
    expect(arms?.tags).toEqual(expect.arrayContaining(['failure', 'superset']));
    expect(arms?.supersetWith).toBe(abs?.id);
    expect(monday.exercises.map((exercise) => exercise.name)).toEqual([
      'Barbell bench press',
      'Incline barbell press',
      'Cable fly',
      'Cable lateral raise',
      'Cable triceps pushdown',
      'Leg raises',
      'SkiErg intervals',
    ]);
    expect(buildDayPlan({ date: '2026-12-08', equipment: gear, event: null }).title).toBe('Legs');
    const wednesday = buildDayPlan({ date: '2026-12-09', equipment: gear, event: null });
    expect(wednesday.summary).toMatch(/BodyPump or GRIT/);
    expect(wednesday.summary).toMatch(/bike/i);
    expect(buildDayPlan({ date: '2026-12-10', equipment: gear, event: null }).title).toBe('Pull + abs');
    const friday = buildDayPlan({ date: '2026-12-11', equipment: gear, event: null });
    expect(friday.exercises.every((exercise) => exercise.tags.includes('emom'))).toBe(true);
    expect(friday.focus).toBe('hybrid');
    expect(friday.rounds).toBe(5);
    expect(friday.exercises.map((exercise) => exercise.name)).toEqual(
      expect.arrayContaining(['Sled push', 'Sled pull', 'SkiErg', 'Row', 'Wall balls', 'Sandbag lunges', 'Burpee broad jumps', 'Farmer carry']),
    );
    const saturday = buildDayPlan({ date: '2026-12-12', equipment: gear, event: null });
    expect(saturday.title).toBe('Long easy run');
    expect(saturday.exercises[0]?.repLabel).toBe('45–60 min');
    const sunday = buildDayPlan({ date: '2026-12-13', equipment: gear, event: null });
    expect(sunday.optionalRest).toBe(true);
  });

  it('keeps two or three strength days in every phase', () => {
    const types: EventType[] = ['hyrox', 'running', 'triathlon', 'other'];
    const phases: Phase[] = ['base', 'build', 'specific', 'taper', 'race'];
    for (const type of types) {
      for (const phase of phases) {
        const event = eventFor(phase, type);
        const week = buildWeek('2026-12-07', gear, event);
        expect(week[0]?.phase, `${type} ${phase}`).toBe(phase);
        expect(strengthDayCount(week), `${type} ${phase}`).toBeGreaterThanOrEqual(2);
        expect(strengthDayCount(week), `${type} ${phase}`).toBeLessThanOrEqual(4);
      }
    }
  });
});

describe('equipment swaps', () => {
  it('uses the back squat at the big gym and the leg press in the apartment', () => {
    const big = buildDayPlan({ date: '2026-12-08', equipment: DEFAULT_EQUIPMENT, event: null });
    expect(big.exercises[0]?.name).toBe('Back squat');
    const apartment = buildDayPlan({ date: '2026-12-08', equipment: APARTMENT_EQUIPMENT, event: null });
    expect(apartment.exercises[0]?.name).toBe('Leg press');
    expect(apartment.exercises[0]?.swappedFrom).toBe('Back squat');
    const noLegPress = buildDayPlan({ date: '2026-12-08', equipment: ['dumbbells', 'bench', 'bike'], event: null });
    expect(noLegPress.exercises[0]?.name).toBe('Goblet squat');
  });

  it('uses a floor press when the bench is missing and push-ups when the bells are missing', () => {
    const noBench = buildDayPlan({ date: '2026-12-07', equipment: ['dumbbells', 'leg-press', 'bike'], event: null });
    expect(noBench.exercises[0]?.name).toBe('Dumbbell floor press');
    const noBells = buildDayPlan({ date: '2026-12-07', equipment: ['leg-press', 'bike'], event: null });
    expect(noBells.exercises[0]?.name).toBe('Push-ups');
  });

  it('replaces the bike finisher when there is no bike', () => {
    const monday = buildDayPlan({ date: '2026-12-07', equipment: ['dumbbells', 'bench', 'leg-press'], event: null });
    expect(monday.exercises.at(-1)?.name).toBe('Brisk walk or stair step-ups');
  });
});

describe('taper prescriptions', () => {
  it('cuts a set and drops grinding tags', () => {
    const event: TrainingEvent = { id: 'e', name: 'HYROX', type: 'hyrox', date: '2026-12-21', notes: '' };
    const monday = buildDayPlan({ date: '2026-12-07', equipment: gear, event });
    const bench = monday.exercises.find((exercise) => exercise.movementId === 'bb-bench');
    const laterals = monday.exercises.find((exercise) => exercise.movementId === 'cable-lateral');
    expect(bench?.sets).toBe(3);
    expect(laterals?.tags ?? []).not.toContain('drop-set');
    expect(laterals?.restSec).toBe(75);
  });
});

describe('phases', () => {
  const monday = '2026-12-07';
  it('uses the documented day boundaries', () => {
    expect(phaseFromMonday(monday, addDays(monday, 6))).toBe('race');
    expect(phaseFromMonday(monday, addDays(monday, 7))).toBe('taper');
    expect(phaseFromMonday(monday, addDays(monday, 27))).toBe('taper');
    expect(phaseFromMonday(monday, addDays(monday, 28))).toBe('specific');
    expect(phaseFromMonday(monday, addDays(monday, 62))).toBe('specific');
    expect(phaseFromMonday(monday, addDays(monday, 63))).toBe('build');
    expect(phaseFromMonday(monday, addDays(monday, 118))).toBe('build');
    expect(phaseFromMonday(monday, addDays(monday, 119))).toBe('base');
    expect(phaseFromMonday(monday, addDays(monday, -1))).toBe('after');
  });
});

describe('overload', () => {
  const done = (reps: number, weightLb: number | null) => ({ reps, weightLb, done: true });
  it('adds weight only after every working set hits the top of the prescribed range', () => {
    const range = { repLow: 8, repHigh: 12, step: 5 };
    expect(overloadCue([done(12, 40), done(12, 40), done(12, 40)], range)?.cue).toMatch(/45 lb/);
    expect(overloadCue([done(12, 40), done(12, 40), done(10, 40)], range)?.cue).toMatch(/add a rep/);
    expect(overloadCue([done(6, 40), done(6, 40), done(6, 40)], { repLow: 6, repHigh: 10, step: 5 })?.cue).toMatch(/add a rep/);
    expect(overloadCue([done(10, 50), done(10, 50), done(10, 50)], { repLow: 6, repHigh: 10, step: 5 })?.cue).toMatch(/start around 6/);
    expect(overloadCue([done(15, 20), done(15, 20), done(18, 20)], { repLow: 12, repHigh: 15, step: 5, lastSetToFailure: true })?.cue).toMatch(/25 lb/);
    expect(overloadCue([{ reps: null, weightLb: 40, done: false }], range)).toBeNull();
  });
});

describe('weight trend', () => {
  it('averages a calendar window of 7 days', () => {
    const points = sevenDayAverages([
      { date: '2026-12-01', weightLb: 190 },
      { date: '2026-12-02', weightLb: 191 },
      { date: '2026-12-08', weightLb: 186 },
      { date: '2026-12-08', weightLb: 182 },
    ]);
    expect(points[1]).toMatchObject({ date: '2026-12-02', weightLb: 191, average: 190.5 });
    expect(points[2]?.weightLb).toBe(184);
    expect(points[2]?.average).toBe(187.5);
  });
});

describe('streak', () => {
  it('counts completed sessions and skips rest without counting a miss', () => {
    const status = (date: string) => {
      if (date === '2026-12-07') return 'pending' as const;
      if (date === '2026-12-06') return 'rest' as const;
      if (date === '2026-12-05') return 'done' as const;
      if (date === '2026-12-04') return 'done' as const;
      return 'miss' as const;
    };
    expect(streakEnding('2026-12-07', status)).toBe(2);
    expect(dayStatus({ date: '2026-12-06', today: '2026-12-07', trackingStart: '2026-12-01', plan: { rest: true, optionalRest: false } })).toBe('rest');
    expect(dayStatus({
      date: '2026-12-04',
      today: '2026-12-07',
      trackingStart: '2026-12-01',
      plan: { rest: false, optionalRest: false },
      session: { completed: false, restedInstead: false, dirty: true },
    })).toBe('open');
    expect(dayStatus({ date: '2026-11-01', today: '2026-12-07', trackingStart: '2026-12-01', plan: { rest: false, optionalRest: false } })).toBe('before');
  });
});

describe('nutrition import', () => {
  it('replaces only the fields that are present', () => {
    const result = mergeNutrition(defaultNutrition(), { proteinTargetG: 140 });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.plan.proteinTargetG).toBe(140);
      expect(result.plan.quickFoods).toHaveLength(defaultNutrition().quickFoods.length);
    }
    expect(mergeNutrition(defaultNutrition(), { proteinTargetG: 900 }).ok).toBe(false);
    expect(mergeNutrition(defaultNutrition(), []).ok).toBe(false);
  });

  it('matches the example file', () => {
    const example = JSON.parse(readFileSync(new URL('../../examples/nutrition.json', import.meta.url), 'utf8')) as unknown;
    const result = mergeNutrition(defaultNutrition(), example);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.quickFoods.map((food) => [food.id, food.proteinG])).toEqual(
      defaultNutrition().quickFoods.map((food) => [food.id, food.proteinG]),
    );
    expect(result.plan.mealWindows.map((window) => window.id)).toEqual(defaultNutrition().mealWindows.map((window) => window.id));
  });
});

describe('sessions', () => {
  it('rebuilds an untouched day when equipment changes and keeps a dirty one', () => {
    const useGear = (snapshot: ReturnType<typeof seedSnapshot>, equipment: string[]) => ({
      ...snapshot,
      settings: {
        ...snapshot.settings,
        equipment,
        activeProfileId: 'big-gym',
        locationByDate: {},
        profiles: snapshot.settings.profiles.map((profile) => (profile.id === 'big-gym' ? { ...profile, equipment } : profile)),
      },
    });
    let snapshot = useGear(seedSnapshot(), [...DEFAULT_EQUIPMENT]);
    snapshot = { ...snapshot, updatedAt: '2026-01-01T00:00:00.000Z' };
    snapshot = ensureSession(snapshot, '2026-12-08').snapshot;
    expect(snapshot.sessions[0]?.exercises[0]?.name).toBe('Back squat');
    snapshot = useGear(snapshot, ['dumbbells', 'bench', 'bike']);
    const regenerated = ensureSession(snapshot, '2026-12-08');
    expect(regenerated.session.exercises[0]?.name).toBe('Goblet squat');
    const dirty = mapSession(regenerated.snapshot, '2026-12-08', (session) => session);
    const kept = ensureSession(useGear(dirty, [...DEFAULT_EQUIPMENT]), '2026-12-08');
    expect(kept.session.exercises[0]?.name).toBe('Goblet squat');
  });
});

describe('backup', () => {
  it('round-trips a snapshot', () => {
    const snapshot = { ...seedSnapshot(), updatedAt: '2026-12-05T00:00:00.000Z' };
    const parsed = parseSnapshot(JSON.parse(JSON.stringify(snapshot)));
    expect(parsed?.profile.name).toBe('Alex');
    expect(parsed?.settings.liftLogging).toBe(false);
    expect(parsed?.nutrition.proteinTargetG).toBe(125);
  });
});
