import { mergeNutrition } from '../domain/nutrition';
import { uid, slug } from '../domain/ids';
import type { FoodEntry, RecoveryLog, RecoveryTool, TrainingEvent, WeighIn } from '../domain/types';
import type { AppSnapshot } from '../data/snapshotTypes';
import { defaultNutrition } from '../domain/nutrition';
import { mapSession, sessionFromPlan, touch, upsertSession, planFor } from './sessions';

export function withLiftLogging(snapshot: AppSnapshot, liftLogging: boolean): AppSnapshot {
  return touch(snapshot, { settings: { ...snapshot.settings, liftLogging } });
}

export function withTheme(snapshot: AppSnapshot, theme: AppSnapshot['settings']['theme']): AppSnapshot {
  return touch(snapshot, { settings: { ...snapshot.settings, theme } });
}

export function withEquipment(snapshot: AppSnapshot, equipment: string[]): AppSnapshot {
  return touch(snapshot, { settings: { ...snapshot.settings, equipment } });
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
