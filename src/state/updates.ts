import { mergeNutrition } from '../domain/nutrition';
import { uid, slug } from '../domain/ids';
import type { CustomFood, FoodEntry, LoggedSession, RecoveryLog, RecoveryTool, SessionExercise, SessionRecord, TrainingEvent, WeighIn } from '../domain/types';
import { MOVEMENTS } from '../domain/library';
import { habitHints, type ParsedLift, type QuickParse } from '../domain/quickLog';
import type { AppSnapshot } from '../data/snapshotTypes';
import { defaultNutrition } from '../domain/nutrition';
import { cardioMatchesPlan, dedupeCardio, toEntry, type CardioDraft } from '../domain/cardioImport';
import { equipmentForDate } from '../domain/profiles';
import { retargetWeek } from '../domain/weekOrder';
import { adaptSessionToEquipment, ensureSession, exerciseFromPlan, mapSession, sessionFromPlan, sessionOn, touch, upsertSession, planFor } from './sessions';

export function withLiftLogging(snapshot: AppSnapshot, liftLogging: boolean): AppSnapshot {
  return touch(snapshot, { settings: { ...snapshot.settings, liftLogging } });
}

export function withTheme(snapshot: AppSnapshot, theme: AppSnapshot['settings']['theme']): AppSnapshot {
  return touch(snapshot, { settings: { ...snapshot.settings, theme } });
}

export function withEquipment(snapshot: AppSnapshot, equipment: string[]): AppSnapshot {
  const profiles = snapshot.settings.profiles.map((profile) =>
    profile.id === snapshot.settings.activeProfileId ? { ...profile, equipment } : profile,
  );
  return touch(snapshot, { settings: { ...snapshot.settings, equipment, profiles } });
}

export function updateProfileEquipment(snapshot: AppSnapshot, profileId: string, equipment: string[]): AppSnapshot {
  const profiles = snapshot.settings.profiles.map((profile) => (profile.id === profileId ? { ...profile, equipment } : profile));
  const settings = {
    ...snapshot.settings,
    profiles,
    equipment: snapshot.settings.activeProfileId === profileId ? equipment : snapshot.settings.equipment,
  };
  return touch(snapshot, { settings });
}

export function renameProfile(snapshot: AppSnapshot, profileId: string, name: string): AppSnapshot {
  const profiles = snapshot.settings.profiles.map((profile) => (profile.id === profileId ? { ...profile, name } : profile));
  return touch(snapshot, { settings: { ...snapshot.settings, profiles } });
}

/** Switch the gym for one day and swap exercises that location can't do. */
export function setDayLocation(snapshot: AppSnapshot, date: string, profileId: string): AppSnapshot {
  const settings = { ...snapshot.settings, locationByDate: { ...snapshot.settings.locationByDate, [date]: profileId } };
  const draft = { ...snapshot, settings };
  const existing = sessionOn(draft, date);
  if (!existing || existing.completed || existing.restedInstead) return touch(snapshot, { settings });
  if (!existing.dirty) {
    return touch(snapshot, { settings, sessions: snapshot.sessions.filter((session) => session.date !== date) });
  }
  const equipment = equipmentForDate(settings, date);
  return touch(snapshot, {
    settings,
    sessions: snapshot.sessions.map((session) => (session.date === date ? adaptSessionToEquipment(session, equipment) : session)),
  });
}

export function withCustomEquipment(snapshot: AppSnapshot, customEquipment: AppSnapshot['customEquipment']): AppSnapshot {
  return touch(snapshot, { customEquipment });
}

export function withActiveEvent(snapshot: AppSnapshot, activeEventId: string | null): AppSnapshot {
  return touch(snapshot, { settings: { ...snapshot.settings, activeEventId } });
}

export function withProfile(snapshot: AppSnapshot, profile: AppSnapshot['profile']): AppSnapshot {
  return touch(snapshot, { profile });
}

export function saveEvent(snapshot: AppSnapshot, event: TrainingEvent): AppSnapshot {
  const events = snapshot.events.some((item) => item.id === event.id)
    ? snapshot.events.map((item) => (item.id === event.id ? event : item))
    : [...snapshot.events, event];
  return touch(snapshot, { events });
}

export function deleteEvent(snapshot: AppSnapshot, id: string): AppSnapshot {
  const activeEventId = snapshot.settings.activeEventId === id ? null : snapshot.settings.activeEventId;
  return touch(snapshot, {
    events: snapshot.events.filter((event) => event.id !== id),
    settings: { ...snapshot.settings, activeEventId },
  });
}

export function completeSession(snapshot: AppSnapshot, date: string): AppSnapshot {
  return mapSession(snapshot, date, (session) => ({
    ...session,
    completed: true,
    restedInstead: false,
    completedAt: new Date().toISOString(),
  }));
}

export function reopenSession(snapshot: AppSnapshot, date: string): AppSnapshot {
  return mapSession(snapshot, date, (session) => ({
    ...session,
    completed: false,
    completedAt: undefined,
    restedInstead: false,
  }));
}

export function markRest(snapshot: AppSnapshot, date: string): AppSnapshot {
  const plan = planFor(snapshot, date);
  const session = sessionFromPlan(plan);
  return upsertSession(snapshot, {
    ...session,
    restedInstead: true,
    completed: false,
    dirty: true,
    exercises: [],
    title: 'Rest',
    summary: 'Rest day.',
  });
}

export function clearDay(snapshot: AppSnapshot, date: string): AppSnapshot {
  return touch(snapshot, { sessions: snapshot.sessions.filter((session) => session.date !== date) });
}

export function addWeighIn(snapshot: AppSnapshot, entry: Omit<WeighIn, 'id'> & { id?: string }): AppSnapshot {
  const weighIn: WeighIn = { id: entry.id ?? uid(), date: entry.date, weightLb: entry.weightLb, note: entry.note };
  return touch(snapshot, { weighIns: [...snapshot.weighIns, weighIn] });
}

export function deleteWeighIn(snapshot: AppSnapshot, id: string): AppSnapshot {
  return touch(snapshot, { weighIns: snapshot.weighIns.filter((item) => item.id !== id) });
}

export function addFood(snapshot: AppSnapshot, entry: Omit<FoodEntry, 'id'>): AppSnapshot {
  return touch(snapshot, { foodLog: [...snapshot.foodLog, { ...entry, id: uid() }] });
}

export function deleteFood(snapshot: AppSnapshot, id: string): AppSnapshot {
  return touch(snapshot, { foodLog: snapshot.foodLog.filter((item) => item.id !== id) });
}

export function updateFoodTime(snapshot: AppSnapshot, id: string, time: string): AppSnapshot {
  return touch(snapshot, {
    foodLog: snapshot.foodLog.map((item) => (item.id === id ? { ...item, time } : item)),
  });
}

export function setChecks(
  snapshot: AppSnapshot,
  date: string,
  patch: Partial<Pick<AppSnapshot['checks'][number], 'fruitVeg' | 'proteinEach' | 'stoppedEarly'>>,
): AppSnapshot {
  const current = snapshot.checks.find((item) => item.date === date) ?? {
    date,
    fruitVeg: false,
    proteinEach: false,
    stoppedEarly: false,
  };
  const next = { ...current, ...patch, date };
  const checks = [...snapshot.checks.filter((item) => item.date !== date), next];
  return touch(snapshot, { checks });
}

export function setProteinTarget(snapshot: AppSnapshot, proteinTargetG: number): AppSnapshot {
  return touch(snapshot, { nutrition: { ...snapshot.nutrition, proteinTargetG } });
}

export function addQuickFood(snapshot: AppSnapshot, name: string, proteinG: number): AppSnapshot {
  const food = { id: slug(name) + '-' + uid().slice(0, 4), name: name.trim(), proteinG, detail: 'Added by you', group: 'snack' as const };
  return touch(snapshot, { nutrition: { ...snapshot.nutrition, quickFoods: [...snapshot.nutrition.quickFoods, food] } });
}

export function deleteQuickFood(snapshot: AppSnapshot, id: string): AppSnapshot {
  return touch(snapshot, {
    nutrition: { ...snapshot.nutrition, quickFoods: snapshot.nutrition.quickFoods.filter((food) => food.id !== id) },
  });
}

export function applyNutritionImport(snapshot: AppSnapshot, raw: unknown) {
  const result = mergeNutrition(snapshot.nutrition, raw);
  if (!result.ok) return { snapshot, result };
  return { snapshot: touch(snapshot, { nutrition: result.plan }), result };
}

export function importCardioEntries(snapshot: AppSnapshot, drafts: CardioDraft[]): { snapshot: AppSnapshot; added: number } {
  const entries = drafts.map((draft) => toEntry(draft, uid()));
  const cardioLog = dedupeCardio(snapshot.cardioLog ?? [], entries);
  const added = cardioLog.length - (snapshot.cardioLog?.length ?? 0);
  let next: AppSnapshot = { ...snapshot, cardioLog };
  const known = new Set((snapshot.cardioLog ?? []).map((entry) => entry.externalId));
  for (const entry of cardioLog) {
    if (known.has(entry.externalId)) continue;
    const plan = planFor(next, entry.date);
    if (!cardioMatchesPlan(entry.activityType, plan.focus)) continue;
    const existing = sessionOn(next, entry.date);
    if (existing?.completed) continue;
    const session = existing ?? sessionFromPlan(plan);
    const label = entry.source === 'strava' ? 'Strava' : 'Garmin';
    next = upsertSession(next, {
      ...session,
      completed: true,
      completedAt: new Date().toISOString(),
      dirty: true,
      notes: session.notes || `${label}: ${entry.name}`,
    });
  }
  return { snapshot: touch(next, { cardioLog }), added };
}

export function applyQuickLog(snapshot: AppSnapshot, date: string, draft: QuickParse, time: string): AppSnapshot {
  if (draft.kind === 'food') return saveQuickFood(snapshot, date, draft, time);
  if (draft.kind === 'workout') return saveQuickWorkout(snapshot, date, draft);
  return snapshot;
}

function saveQuickFood(snapshot: AppSnapshot, date: string, draft: Extract<QuickParse, { kind: 'food' }>, time: string): AppSnapshot {
  const when = draft.time ?? time;
  const entries: FoodEntry[] = draft.items.map((item) => ({
    id: uid(),
    date,
    time: when,
    name: item.name,
    proteinG: item.proteinG,
    mealSlot: draft.meal,
  }));
  let next = touch(snapshot, { foodLog: [...snapshot.foodLog, ...entries] });
  const hints = habitHints(draft.items);
  if (hints.fruitVeg || hints.proteinEach) {
    next = setChecks(next, date, {
      ...(hints.fruitVeg ? { fruitVeg: true } : {}),
      ...(hints.proteinEach ? { proteinEach: true } : {}),
    });
  }
  const customFoods = rememberFoods(next.customFoods ?? [], draft.items);
  return touch(next, { customFoods });
}

function rememberFoods(existing: CustomFood[], items: Extract<QuickParse, { kind: 'food' }>['items']): CustomFood[] {
  let next = existing;
  for (const item of items) {
    const perServing = item.multiplier > 0 ? Math.round(item.proteinG / item.multiplier) : item.proteinG;
    const changed = item.unknown || perServing !== Math.round(item.baseProteinG);
    if (!changed) continue;
    const name = item.name.trim();
    if (!name) continue;
    const current = next.find((food) => food.name.toLowerCase() === name.toLowerCase());
    const food: CustomFood = {
      id: current?.id ?? `custom-${slug(name)}`,
      name,
      proteinG: perServing,
      servingAmount: item.servingAmount,
      servingUnit: item.servingUnit,
      servingLabel: item.servingLabel,
      tags: item.tags,
    };
    next = [...next.filter((entry) => entry.name.toLowerCase() !== name.toLowerCase()), food];
  }
  return next;
}

function saveQuickWorkout(snapshot: AppSnapshot, date: string, draft: Extract<QuickParse, { kind: 'workout' }>): AppSnapshot {
  let next = snapshot;
  if (draft.cardio) {
    const distance = draft.cardio.distanceM == null ? 0 : Math.round(draft.cardio.distanceM);
    const externalId = `quick-${date}-${slug(draft.cardio.name)}-${draft.cardio.durationSec}-${distance}`;
    if (!(next.cardioLog ?? []).some((entry) => entry.externalId === externalId)) {
      const entry = toEntry(
        {
          source: 'quick-log',
          externalId,
          activityType: draft.cardio.activityType,
          name: draft.cardio.name,
          date,
          durationSec: draft.cardio.durationSec,
          distanceM: draft.cardio.distanceM,
          avgHr: null,
          maxHr: null,
          calories: null,
        },
        uid(),
      );
      next = touch(next, { cardioLog: [...(next.cardioLog ?? []), entry] });
      const plan = planFor(next, date);
      const matches = cardioMatchesPlan(entry.activityType, plan.focus);
      if (entry.activityType === 'class' || !matches) {
        next = addLoggedSession(next, date, {
          title: entry.name.replace(/ class$/i, ''),
          kind: 'class',
          time: '09:00',
          durationMin: entry.durationSec > 0 ? Math.round(entry.durationSec / 60) : null,
          skipPlan: !matches,
        });
      }
      const existing = sessionOn(next, date);
      if (matches && !existing?.completed) {
        const ensured = ensureSession(next, date);
        next = upsertSession(ensured.snapshot, {
          ...ensured.session,
          completed: true,
          completedAt: new Date().toISOString(),
          dirty: true,
          restedInstead: false,
          notes: ensured.session.notes || `Quick log: ${draft.text}`,
        });
      }
    }
  }
  if (draft.lifts.length === 0) return next;
  const ensured = ensureSession(next, date);
  let session = ensured.session;
  for (const lift of draft.lifts) session = addLoggedLift(session, lift);
  const onlyLogged = session.exercises.length === draft.lifts.length;
  return upsertSession(ensured.snapshot, {
    ...session,
    dirty: true,
    restedInstead: false,
    rest: onlyLogged ? false : session.rest,
    title: onlyLogged ? draft.title : session.title,
    focus: onlyLogged ? 'strength' : session.focus,
    completed: onlyLogged ? true : session.completed,
    completedAt: onlyLogged ? new Date().toISOString() : session.completedAt,
    notes: session.notes || `Quick log: ${draft.text}`,
  });
}

function addLoggedLift(session: SessionRecord, lift: ParsedLift): SessionRecord {
  const movement = findMovement(lift.name);
  const sets = Array.from({ length: Math.max(1, lift.sets) }, () => ({
    id: uid(),
    reps: lift.reps,
    weightLb: lift.weightLb,
    minutes: null,
    done: true,
    touched: true,
  }));
  const index = session.exercises.findIndex((exercise) => {
    const sameMovement = movement != null && exercise.movementId === movement.id;
    const sameName = exercise.name.toLowerCase() === lift.name.toLowerCase() || (movement != null && exercise.name.toLowerCase() === movement.name.toLowerCase());
    return sameMovement || sameName;
  });
  if (index >= 0) {
    const current = session.exercises[index];
    if (!current) return session;
    const exercises = session.exercises.slice();
    exercises[index] = { ...current, sets, repLabel: `${lift.sets} × ${lift.reps}` };
    return { ...session, exercises };
  }
  const created: SessionExercise = {
    id: uid(),
    movementId: movement?.id ?? 'custom',
    name: movement?.name ?? lift.name,
    kind: movement?.kind ?? 'lift',
    repLabel: `${lift.sets} × ${lift.reps}`,
    repLow: lift.reps,
    repHigh: lift.reps,
    restSec: movement?.restSec ?? 90,
    effort: '',
    tags: [],
    weightStep: movement?.weightStep ?? 5,
    requires: movement?.requires ?? [],
    alternatives: [],
    notes: '',
    sets,
  };
  return { ...session, exercises: [...session.exercises, created] };
}

function findMovement(name: string) {
  const target = name.toLowerCase();
  const exact = MOVEMENTS.find((movement) => movement.name.toLowerCase() === target);
  if (exact) return exact;
  if (target === 'rdl' || target === 'romanian deadlift') {
    return MOVEMENTS.find((movement) => /barbell rdl/i.test(movement.name)) ?? MOVEMENTS.find((movement) => /rdl/i.test(movement.name));
  }
  if (target.length < 4) return undefined;
  return MOVEMENTS.find((movement) => movement.name.toLowerCase().includes(target));
}

export function addLoggedSession(
  snapshot: AppSnapshot,
  date: string,
  input: { title: string; kind: LoggedSession['kind']; time: string; durationMin: number | null; skipPlan: boolean },
): AppSnapshot {
  const ensured = ensureSession(snapshot, date);
  const session = ensured.session;
  const entry: LoggedSession = {
    id: uid(),
    title: input.title,
    kind: input.kind,
    time: input.time,
    durationMin: input.durationMin,
    note: '',
  };
  return upsertSession(ensured.snapshot, {
    ...session,
    dirty: true,
    loggedSessions: [...(session.loggedSessions ?? []), entry],
    planOutcome: input.skipPlan ? 'skipped' : (session.planOutcome ?? 'open'),
  });
}

export function removeLoggedSession(snapshot: AppSnapshot, date: string, id: string): AppSnapshot {
  const existing = sessionOn(snapshot, date);
  if (!existing) return snapshot;
  return upsertSession(snapshot, {
    ...existing,
    loggedSessions: (existing.loggedSessions ?? []).filter((item) => item.id !== id),
  });
}

/** Move the planned workout to another day. Sessions he already logged stay put. */
export function movePlannedWorkout(snapshot: AppSnapshot, from: string, to: string) {
  const moved = retargetWeek(snapshot, from, to);
  if (!moved.ok) return moved;
  let next = moved.snapshot;
  for (const date of [from, to]) {
    const existing = sessionOn(next, date);
    if (!existing) continue;
    const plan = planFor(next, date);
    next = upsertSession(next, {
      ...existing,
      title: plan.title,
      focus: plan.focus,
      summary: plan.summary,
      guidance: plan.guidance,
      exercises: plan.exercises.map((exercise) => exerciseFromPlan(exercise)),
      style: plan.style,
      rounds: plan.rounds,
      optionalRest: plan.optionalRest,
      rest: plan.rest,
      planKey: plan.planKey,
      phase: plan.phase,
      eventId: plan.eventId,
      loggedSessions: existing.loggedSessions ?? [],
      planOutcome: existing.planOutcome,
    });
  }
  return { ok: true as const, snapshot: next };
}

export function resetNutrition(snapshot: AppSnapshot): AppSnapshot {
  return touch(snapshot, { nutrition: defaultNutrition() });
}

export function addRecoveryLog(snapshot: AppSnapshot, entry: Omit<RecoveryLog, 'id'>): AppSnapshot {
  return touch(snapshot, { recoveryLogs: [...snapshot.recoveryLogs, { ...entry, id: uid() }] });
}

export function deleteRecoveryLog(snapshot: AppSnapshot, id: string): AppSnapshot {
  return touch(snapshot, { recoveryLogs: snapshot.recoveryLogs.filter((item) => item.id !== id) });
}

export function setRecoveryTools(snapshot: AppSnapshot, recoveryTools: RecoveryTool[]): AppSnapshot {
  return touch(snapshot, { recoveryTools });
}

export function replaceSnapshot(snapshot: AppSnapshot): AppSnapshot {
  return { ...snapshot, updatedAt: new Date().toISOString() };
}
