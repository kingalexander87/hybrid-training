import type { FoodTag, ServingUnit } from './foodCatalog';

export type ThemeMode = 'system' | 'dark' | 'light';

export type EventType = 'hyrox' | 'running' | 'triathlon' | 'other';

export type Phase = 'base' | 'build' | 'specific' | 'taper' | 'race' | 'after';

export type Focus =
  | 'push'
  | 'pull'
  | 'legs'
  | 'strength'
  | 'cardio'
  | 'hybrid'
  | 'run'
  | 'swim'
  | 'bike'
  | 'brick'
  | 'rest'
  | 'race';

export type ExerciseKind = 'lift' | 'cardio' | 'core' | 'carry';

export type IntensityTag = 'drop-set' | 'failure' | 'amrap' | 'superset' | 'rest-pause' | 'myo-reps' | 'emom';

export type SessionStyle = 'sets' | 'rounds';

export interface Profile {
  name: string;
  age: number;
  height: string;
  location: string;
  about: string;
}

export interface Settings {
  liftLogging: boolean;
  theme: ThemeMode;
  equipment: string[];
  profiles: EquipmentProfile[];
  /** Default location for days that don’t have their own. */
  activeProfileId: string;
  /** Per-session gym. Key is YYYY-MM-DD. */
  locationByDate: Record<string, string>;
  /** Source weekday offset shown on each weekday. 0 is Monday. */
  defaultWeekOrder: number[];
  weekLayouts: { weekOf: string; order: number[] }[];
  /** Vercel origin for Strava token routes. Empty means same origin, then none. */
  apiBase: string;
  /** Public Strava client id. The secret never lives here. */
  stravaClientId: string;
  /** Null uses the default hybrid week. An id trains for that event. */
  activeEventId: string | null;
}

export interface CustomEquipment {
  id: string;
  label: string;
}

export interface EquipmentProfile {
  id: string;
  name: string;
  equipment: string[];
}

export interface TrainingEvent {
  id: string;
  name: string;
  type: EventType;
  date: string;
  notes: string;
}

export interface SwapOption {
  name: string;
  requires: string[];
  kind: ExerciseKind;
  repLabel: string;
  weightStep: number;
  repLow?: number;
  repHigh?: number;
  rir?: string;
  restSec?: number;
  tempo?: string;
  effort?: string;
  tags?: IntensityTag[];
}

export interface PlannedExercise {
  id: string;
  movementId: string;
  name: string;
  kind: ExerciseKind;
  sets: number;
  repLabel: string;
  repLow?: number;
  repHigh?: number;
  rir?: string;
  restSec: number;
  tempo?: string;
  effort: string;
  tags: IntensityTag[];
  /** Movement id of the superset partner, resolved to supersetWith after the day is built. */
  supersetPartner?: string;
  supersetWith?: string;
  weightStep: number;
  requires: string[];
  coaching?: string;
  alternatives: SwapOption[];
  swappedFrom?: string;
  unavailable?: boolean;
}

export interface DayPlan {
  date: string;
  weekday: number;
  title: string;
  focus: Focus;
  summary: string;
  guidance?: string;
  style: SessionStyle;
  rounds: number;
  optionalRest: boolean;
  rest: boolean;
  exercises: PlannedExercise[];
  phase: Phase | null;
  phaseNote: string | null;
  eventId: string | null;
  eventName: string | null;
  eventType: EventType | null;
  daysOut: number | null;
  showBanner: boolean;
  planKey: string;
}

export interface SetLog {
  id: string;
  reps: number | null;
  weightLb: number | null;
  minutes: number | null;
  done: boolean;
  touched: boolean;
}

export interface SessionExercise {
  id: string;
  movementId: string;
  name: string;
  kind: ExerciseKind;
  repLabel: string;
  repLow?: number;
  repHigh?: number;
  rir?: string;
  restSec: number;
  tempo?: string;
  effort: string;
  tags: IntensityTag[];
  supersetWith?: string;
  weightStep: number;
  requires: string[];
  coaching?: string;
  notes: string;
  alternatives: SwapOption[];
  swappedFrom?: string;
  unavailable?: boolean;
  sets: SetLog[];
}

export type PlanOutcome = 'open' | 'done' | 'skipped';

/** Something Alex actually did, separate from the planned session. A day can have several. */
export interface LoggedSession {
  id: string;
  title: string;
  kind: 'class' | 'gym' | 'cardio' | 'strength';
  time: string;
  durationMin: number | null;
  note: string;
}

export interface SessionRecord {
  id: string;
  date: string;
  title: string;
  focus: Focus;
  summary: string;
  guidance?: string;
  style: SessionStyle;
  rounds: number;
  optionalRest: boolean;
  rest: boolean;
  restedInstead: boolean;
  exercises: SessionExercise[];
  notes: string;
  completed: boolean;
  completedAt?: string;
  dirty: boolean;
  planKey: string;
  phase: Phase | null;
  eventId: string | null;
  /** What he actually did. The title above stays the plan. */
  loggedSessions?: LoggedSession[];
  planOutcome?: PlanOutcome;
}

export interface WeighIn {
  id: string;
  date: string;
  weightLb: number;
  note: string;
}

export type CardioSource = 'garmin-csv' | 'garmin-gpx' | 'garmin-fit' | 'strava' | 'quick-log';

export interface CardioEntry {
  id: string;
  source: CardioSource;
  externalId: string;
  activityType: string;
  name: string;
  date: string;
  durationSec: number;
  distanceM: number | null;
  avgHr: number | null;
  maxHr: number | null;
  calories: number | null;
  /** Seconds per mile, when distance is known. */
  paceSecPerMile: number | null;
}

export type MealSlot = 'breakfast' | 'snack-am' | 'lunch' | 'snack-pm' | 'dinner' | 'other';

export type FoodGroup = 'meal' | 'snack' | 'drink';

export interface QuickFood {
  id: string;
  name: string;
  proteinG: number;
  detail: string;
  group?: FoodGroup;
}

/** A food Alex corrected or added. Protein is for one serving. */
export interface CustomFood {
  id: string;
  name: string;
  proteinG: number;
  servingAmount: number;
  servingUnit: ServingUnit;
  servingLabel: string;
  tags: FoodTag[];
}

export interface MealWindow {
  id: string;
  label: string;
  time: string;
  guidance: string;
}

export interface FoodRules {
  good: string[];
  limit: string[];
  notes: string[];
}

export interface NutritionPlan {
  proteinTargetG: number;
  mealWindows: MealWindow[];
  quickFoods: QuickFood[];
  rules: FoodRules;
}

export interface FoodEntry {
  id: string;
  date: string;
  time: string;
  name: string;
  proteinG: number;
  mealSlot?: MealSlot;
}

export interface DailyCheck {
  date: string;
  fruitVeg: boolean;
  proteinEach: boolean;
  stoppedEarly: boolean;
}

export interface RecoveryTool {
  id: string;
  name: string;
}

export interface RecoveryLog {
  id: string;
  date: string;
  toolId: string;
  toolName: string;
  durationMin: number;
  focus: string;
  notes: string;
}

export const EVENT_LABEL: Record<EventType, string> = {
  hyrox: 'HYROX',
  running: 'Running race',
  triathlon: 'Triathlon / 70.3',
  other: 'Other',
};

export const PHASE_LABEL: Record<Phase, string> = {
  base: 'Base',
  build: 'Build',
  specific: 'Specific',
  taper: 'Taper',
  race: 'Race week',
  after: 'After',
};

export function isStrengthFocus(focus: Focus): boolean {
  return focus === 'push' || focus === 'pull' || focus === 'legs' || focus === 'strength';
}
