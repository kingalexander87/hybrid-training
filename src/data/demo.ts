import { addDays, todayISO } from '../domain/dates';
import { buildDayPlan } from '../domain/plan';
import type { SessionExercise, SessionRecord, TrainingEvent } from '../domain/types';
import { isStrengthFocus } from '../domain/types';
import { seedSnapshot } from './snapshot';
import type { AppSnapshot } from './snapshotTypes';
import { sessionFromPlan } from '../state/sessions';

const LIFT_WEIGHT: Record<string, number> = {
  'Dumbbell bench press': 45,
  'Incline dumbbell press': 35,
  'Seated dumbbell shoulder press': 30,
  'Lateral raises': 15,
  'Triceps extensions': 20,
  'Leg press': 160,
  'Dumbbell RDL': 40,
  'Bulgarian split squat': 25,
  'Walking lunges': 20,
  'Calf raises': 20,
  '1-arm dumbbell row': 40,
  'Chest-supported dumbbell row': 35,
  'Dumbbell pullover': 25,
  'Rear delt fly': 12,
  'Curls': 20,
  'Dumbbell thrusters': 30,
  'Farmer carry': 40,
};

/**
 * A self-contained sample snapshot. It never reads or writes the live log.
 * Callers park the real snapshot before showing this one.
 */
export function buildDemoSnapshot(today = todayISO()): AppSnapshot {
  const base = seedSnapshot();
  const event: TrainingEvent = {
    id: 'demo-hyrox',
    name: 'Denver HYROX',
    type: 'hyrox',
    date: addDays(today, 70),
    notes: 'Demo event, about 10 weeks out. Your real calendar is untouched.',
  };
  const equipment = base.settings.equipment;
  const sessions: SessionRecord[] = [];
  for (let offset = -21; offset <= -1; offset += 1) {
    const date = addDays(today, offset);
    const plan = buildDayPlan({ date, equipment, event });
    const session = sessionFromPlan(plan);
    const week = Math.floor((offset + 21) / 7);
    if (plan.rest) {
      sessions.push({ ...session, restedInstead: true, dirty: true, exercises: [], summary: 'Rest day.' });
      continue;
    }
    const filled = {
      ...session,
      exercises: session.exercises.map((exercise) => fillExercise(exercise, week, false)),
      completed: true,
      completedAt: `${date}T18:00:00`,
      dirty: true,
    };
    sessions.push(filled);
  }
  const openIndex = [...sessions].reverse().findIndex((session) => isStrengthFocus(session.focus) && session.completed);
  if (openIndex >= 0) {
    const index = sessions.length - 1 - openIndex;
    const current = sessions[index];
    if (current) {
      sessions[index] = {
        ...current,
        completed: false,
        completedAt: undefined,
        dirty: true,
        notes: 'Stopped after the first working set.',
        exercises: current.exercises.map((exercise, exerciseIndex) =>
          exerciseIndex === 0 ? fillExercise(exercise, 2, true) : exercise,
        ),
      };
    }
  }
  const weighIns = [192.4, 192.0, 191.6, 191.1, 190.6, 190.2, 189.8].map((weightLb, index) => ({
    id: `demo-weight-${index}`,
    date: addDays(today, index - 6),
    weightLb,
    note: index === 0 ? 'Demo week' : '',
  }));
  return {
    ...base,
    updatedAt: new Date().toISOString(),
    demo: true,
    settings: { ...base.settings, liftLogging: true, activeEventId: event.id },
    events: [event],
    sessions,
    weighIns,
    foodLog: [
      { id: 'demo-food-1', date: today, time: '09:05', name: 'Smoothie', proteinG: 45 },
      { id: 'demo-food-2', date: today, time: '09:12', name: '32 oz coffee', proteinG: 0 },
      { id: 'demo-food-3', date: today, time: '11:40', name: 'Beef jerky', proteinG: 10 },
      { id: 'demo-food-4', date: today, time: '13:50', name: 'Beef or turkey rice bowl', proteinG: 40 },
    ],
    checks: [{ date: today, fruitVeg: true, proteinEach: true, stoppedEarly: false }],
    recoveryLogs: [
      { id: 'demo-rec-1', date: addDays(today, -1), toolId: 'massage-gun', toolName: 'Massage gun', durationMin: 15, focus: 'Legs', notes: '' },
      { id: 'demo-rec-2', date: addDays(today, -3), toolId: 'sauna', toolName: 'Gym sauna', durationMin: 20, focus: 'Full body', notes: '' },
    ],
  };
}

function fillExercise(exercise: SessionExercise, week: number, partial: boolean): SessionExercise {
  if (exercise.kind === 'cardio') {
    const minutes = 30 + week * 5;
    return {
      ...exercise,
      sets: exercise.sets.map((set, index) => ({
        ...set,
        minutes: partial && index > 0 ? null : minutes,
        done: partial ? index === 0 : true,
        touched: !partial || index === 0,
      })),
    };
  }
  const start = LIFT_WEIGHT[exercise.name] ?? (exercise.weightStep > 0 ? 20 : 0);
  const weight = exercise.weightStep > 0 ? start + week * exercise.weightStep : null;
  const reps = Math.min(12, 8 + week + 1);
  return {
    ...exercise,
    sets: exercise.sets.map((set, index) => {
      if (partial && index > 1) return { ...set, weightLb: null, reps: null, done: false, touched: false };
      const done = partial ? index === 0 : true;
      return {
        ...set,
        weightLb: weight,
        reps: index === exercise.sets.length - 1 && !partial ? Math.max(8, reps - 1) : reps,
        done,
        touched: true,
      };
    }),
  };
}

/** Park the real snapshot once. A second demo load must not overwrite that copy. */
export function demoSwap(current: AppSnapshot, today = todayISO()): { backup: AppSnapshot | null; next: AppSnapshot } {
  if (current.demo) return { backup: null, next: current };
  return { backup: current, next: buildDemoSnapshot(today) };
}
