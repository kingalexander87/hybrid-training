import type { AppSnapshot } from '../data/snapshotTypes';
import { uid } from '../domain/ids';
import { equipmentFits, MOVEMENTS, movementById } from '../domain/library';
import { equipmentForDate } from '../domain/profiles';
import { lastLift } from '../domain/overload';
import { diffDays } from '../domain/dates';
import { buildDayPlan } from '../domain/plan';
import { sourceDateFor } from '../domain/weekOrder';
import type { DayPlan, PlannedExercise, SessionExercise, SessionRecord, SetLog, SwapOption, TrainingEvent } from '../domain/types';

export function activeEventOf(snapshot: AppSnapshot): TrainingEvent | null {
  const id = snapshot.settings.activeEventId;
  if (!id) return null;
  return snapshot.events.find((event) => event.id === id) ?? null;
}

export function planFor(snapshot: AppSnapshot, date: string): DayPlan {
  const source = sourceDateFor(snapshot.settings, date);
  const event = activeEventOf(snapshot);
  const plan = buildDayPlan({
    date: source,
    equipment: equipmentForDate(snapshot.settings, date),
    event,
  });
  return { ...plan, date, daysOut: event ? diffDays(date, event.date) : null };
}

export function sessionOn(snapshot: AppSnapshot, date: string): SessionRecord | undefined {
  return snapshot.sessions.find((session) => session.date === date);
}

export function blankSet(): SetLog {
  return { id: uid(), reps: null, weightLb: null, minutes: null, done: false, touched: false };
}

function setsFor(count: number): SetLog[] {
  return Array.from({ length: Math.max(1, count) }, () => blankSet());
}

export function exerciseFromPlan(exercise: PlannedExercise, setCount = exercise.sets): SessionExercise {
  return {
    id: uid(),
    movementId: exercise.movementId,
    name: exercise.name,
    kind: exercise.kind,
    repLabel: exercise.repLabel,
    repLow: exercise.repLow,
    repHigh: exercise.repHigh,
    rir: exercise.rir,
    restSec: exercise.restSec ?? 90,
    tempo: exercise.tempo,
    effort: exercise.effort ?? '',
    tags: exercise.tags ?? [],
    supersetWith: exercise.supersetWith,
    weightStep: exercise.weightStep,
    requires: exercise.requires,
    coaching: exercise.coaching,
    notes: '',
    alternatives: exercise.alternatives.map((option) => ({ ...option })),
    swappedFrom: exercise.swappedFrom,
    unavailable: exercise.unavailable,
    sets: setsFor(setCount),
  };
}

export function sessionFromPlan(plan: DayPlan): SessionRecord {
  const setCount = plan.style === 'rounds' ? plan.rounds : undefined;
  return {
    id: uid(),
    date: plan.date,
    title: plan.title,
    focus: plan.focus,
    summary: plan.summary,
    guidance: plan.guidance,
    style: plan.style,
    rounds: plan.rounds,
    optionalRest: plan.optionalRest,
    rest: plan.rest,
    restedInstead: false,
    exercises: plan.exercises.map((exercise) => exerciseFromPlan(exercise, setCount ?? exercise.sets)),
    notes: '',
    completed: false,
    dirty: false,
    planKey: plan.planKey,
    phase: plan.phase,
    eventId: plan.eventId,
    loggedSessions: [],
    planOutcome: 'open',
  };
}

function historyOf(sessions: SessionRecord[]): Parameters<typeof lastLift>[0] {
  return sessions.map((session) => ({
    date: session.date,
    completed: session.completed,
    exercises: session.exercises.map((exercise) => ({
      name: exercise.name,
      repHigh: exercise.repHigh,
      repLow: exercise.repLow,
      weightStep: exercise.weightStep,
      lastSetToFailure: exercise.tags?.includes('failure') || (exercise.effort ?? '').toLowerCase().includes('failure'),
      sets: exercise.sets.map((set) => ({ reps: set.reps, weightLb: set.weightLb, done: set.done })),
    })),
  }));
}

export function prefillFromHistory(session: SessionRecord, sessions: SessionRecord[]): SessionRecord {
  const history = historyOf(sessions);
  let changed = false;
  const exercises = session.exercises.map((exercise) => {
    if (exercise.kind === 'cardio' || exercise.kind === 'carry') return exercise;
    const last = lastLift(history, exercise.name, session.date);
    if (!last) return exercise;
    const sets = exercise.sets.map((set, index) => {
      if (set.touched) return set;
      const sample = last.sets[Math.min(index, last.sets.length - 1)];
      if (!sample) return set;
      if (set.weightLb != null || set.reps != null) return set;
      changed = true;
      return { ...set, weightLb: sample.weightLb, reps: sample.reps };
    });
    return { ...exercise, sets };
  });
  if (!changed) return session;
  return { ...session, exercises };
}

export function ensureSession(snapshot: AppSnapshot, date: string): { snapshot: AppSnapshot; session: SessionRecord } {
  const plan = planFor(snapshot, date);
  const existing = sessionOn(snapshot, date);
  if (existing && (existing.dirty || existing.completed || existing.restedInstead || (existing.loggedSessions?.length ?? 0) > 0 || existing.planOutcome === 'skipped')) {
    if (!snapshot.settings.liftLogging) return { snapshot, session: existing };
    const filled = prefillFromHistory(existing, snapshot.sessions);
    if (filled === existing) return { snapshot, session: existing };
    return { snapshot: upsertSession(snapshot, filled), session: filled };
  }
  if (existing && existing.planKey === plan.planKey) {
    if (!snapshot.settings.liftLogging) return { snapshot, session: existing };
    const filled = prefillFromHistory(existing, snapshot.sessions);
    if (filled === existing) return { snapshot, session: existing };
    return { snapshot: upsertSession(snapshot, filled), session: filled };
  }
  let created = sessionFromPlan(plan);
  if (existing) {
    created = { ...created, loggedSessions: existing.loggedSessions ?? [], planOutcome: existing.planOutcome ?? 'open' };
  }
  if (snapshot.settings.liftLogging) created = prefillFromHistory(created, snapshot.sessions);
  return { snapshot: upsertSession(snapshot, created), session: created };
}

export function upsertSession(snapshot: AppSnapshot, session: SessionRecord): AppSnapshot {
  const sessions = [...snapshot.sessions.filter((item) => item.date !== session.date), session].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  );
  return touch(snapshot, { sessions });
}

export function mapSession(snapshot: AppSnapshot, date: string, fn: (session: SessionRecord) => SessionRecord): AppSnapshot {
  const ensured = ensureSession(snapshot, date);
  const next = fn(ensured.session);
  return upsertSession(ensured.snapshot, { ...next, dirty: true });
}

/** Swap exercises that the chosen gym can't do. Logged sets stay. */
export function adaptSessionToEquipment(session: SessionRecord, equipment: readonly string[]): SessionRecord {
  return {
    ...session,
    dirty: true,
    exercises: session.exercises.map((exercise) => {
      if (equipmentFits(exercise.requires, equipment)) return exercise;
      const alt = exercise.alternatives.find((option) => equipmentFits(option.requires, equipment));
      if (!alt) return { ...exercise, unavailable: true };
      return {
        ...exercise,
        name: alt.name,
        requires: alt.requires,
        kind: alt.kind,
        repLabel: alt.repLabel || exercise.repLabel,
        weightStep: alt.weightStep,
        repLow: alt.repLow ?? exercise.repLow,
        repHigh: alt.repHigh ?? exercise.repHigh,
        rir: alt.rir ?? exercise.rir,
        restSec: alt.restSec ?? exercise.restSec,
        tempo: alt.tempo ?? exercise.tempo,
        effort: alt.effort ?? exercise.effort,
        tags: alt.tags ?? exercise.tags,
        swappedFrom: exercise.swappedFrom ?? exercise.name,
        unavailable: false,
      };
    }),
  };
}

export function completedRounds(session: SessionRecord): number {
  if (session.exercises.length === 0) return 0;
  return Math.min(...session.exercises.map((exercise) => exercise.sets.filter((set) => set.done).length));
}

export function finishRound(session: SessionRecord): SessionRecord {
  const index = completedRounds(session);
  return {
    ...session,
    exercises: session.exercises.map((exercise) => {
      if (index >= exercise.sets.length) return exercise;
      return {
        ...exercise,
        sets: exercise.sets.map((set, setIndex) => {
          if (setIndex !== index) return set;
          const draft = exercise.sets[0];
          return {
            ...set,
            done: true,
            touched: true,
            weightLb: set.weightLb ?? draft?.weightLb ?? null,
            reps: set.reps ?? draft?.reps ?? null,
            minutes: set.minutes ?? draft?.minutes ?? null,
          };
        }),
      };
    }),
  };
}

export function applySwap(exercise: SessionExercise, option: SwapOption): SessionExercise {
  const previous: SwapOption = {
    name: exercise.name,
    requires: exercise.requires,
    kind: exercise.kind,
    repLabel: exercise.repLabel,
    weightStep: exercise.weightStep,
    repLow: exercise.repLow,
    repHigh: exercise.repHigh,
    rir: exercise.rir,
    restSec: exercise.restSec,
    tempo: exercise.tempo,
    effort: exercise.effort,
    tags: exercise.tags,
  };
  return {
    ...exercise,
    name: option.name,
    requires: option.requires,
    kind: option.kind,
    repLabel: option.repLabel,
    weightStep: option.weightStep,
    repLow: option.repLow,
    repHigh: option.repHigh,
    rir: option.rir,
    restSec: option.restSec ?? exercise.restSec,
    tempo: option.tempo,
    effort: option.effort ?? (option.rir ? `RIR ${option.rir}` : exercise.effort),
    tags: option.tags ?? [],
    supersetWith: undefined,
    swappedFrom: option.name === exercise.name ? exercise.swappedFrom : exercise.name,
    unavailable: false,
    alternatives: [previous, ...exercise.alternatives.filter((item) => item.name !== option.name && item.name !== exercise.name)],
    sets: exercise.sets.map(() => blankSet()),
    notes: '',
  };
}

export function addMovement(session: SessionRecord, movementId: string): SessionRecord {
  const movement = movementById(movementId);
  const planned: PlannedExercise = {
    id: uid(),
    movementId: movement.id,
    name: movement.name,
    kind: movement.kind,
    sets: session.style === 'rounds' ? session.rounds : movement.sets,
    repLabel: movement.repLabel,
    repLow: movement.repLow,
    repHigh: movement.repHigh,
    rir: movement.rir,
    restSec: movement.restSec ?? 90,
    tempo: movement.tempo,
    effort: movement.effort ?? '',
    tags: movement.tags ?? [],
    supersetPartner: movement.supersetPartner,
    weightStep: movement.weightStep,
    requires: movement.requires,
    coaching: movement.coaching,
    alternatives: movement.alternatives.map((option) => ({ ...option })),
  };
  const exercise = exerciseFromPlan(planned, planned.sets);
  if (session.style === 'rounds') {
    const done = completedRounds(session);
    exercise.sets = exercise.sets.map((set, index) => (index < done ? { ...set, done: true, touched: true } : set));
  }
  return { ...session, exercises: [...session.exercises, exercise] };
}

export function addCustomExercise(session: SessionRecord, name: string): SessionRecord {
  const planned: PlannedExercise = {
    id: uid(),
    movementId: 'custom',
    name: name.trim(),
    kind: 'lift',
    sets: session.style === 'rounds' ? session.rounds : 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    restSec: 90,
    effort: 'RIR 1–2',
    tags: [],
    weightStep: 5,
    requires: [],
    alternatives: [],
  };
  const exercise = exerciseFromPlan(planned, planned.sets);
  return { ...session, exercises: [...session.exercises, exercise] };
}

export function addRound(session: SessionRecord): SessionRecord {
  const rounds = session.rounds + 1;
  return {
    ...session,
    rounds,
    exercises: session.exercises.map((exercise) => ({ ...exercise, sets: [...exercise.sets, blankSet()] })),
  };
}

export function libraryOptions(equipment: readonly string[]) {
  return MOVEMENTS.filter((movement) => equipmentFits(movement.requires, equipment));
}

export function touch(snapshot: AppSnapshot, patch: Partial<AppSnapshot>): AppSnapshot {
  return { ...snapshot, ...patch, updatedAt: new Date().toISOString(), schemaVersion: 1 };
}
