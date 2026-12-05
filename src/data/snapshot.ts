import { defaultProfiles, DEFAULT_EQUIPMENT } from '../domain/library';
import { defaultNutrition } from '../domain/nutrition';
import type {
  AppSnapshot,
  CustomEquipment,
  CustomFood,
  DailyCheck,
  FoodEntry,
  NutritionPlan,
  Profile,
  RecoveryLog,
  RecoveryTool,
  SessionRecord,
  Settings,
  TrainingEvent,
  WeighIn,
} from './snapshotTypes';

export type {
  AppSnapshot,
  CustomEquipment,
  DailyCheck,
  FoodEntry,
  NutritionPlan,
  Profile,
  RecoveryLog,
  RecoveryTool,
  SessionRecord,
  Settings,
  TrainingEvent,
  WeighIn,
};

export const STORAGE_KEY = 'hybrid-training';
export const CORRUPT_KEY = 'hybrid-training-corrupt';

export function seedSnapshot(): AppSnapshot {
  return {
    schemaVersion: 1,
    updatedAt: '',
    profile: {
      name: 'Alex',
      age: 27,
      height: "5'9\"",
      location: 'Denver',
      about: 'Around 190 lb. Leaning out while building muscle — abs, veins, and size. Hybrid bodybuilding, HYROX, and Ironman 70.3.',
    },
    settings: {
      liftLogging: false,
      theme: 'system',
      equipment: [...DEFAULT_EQUIPMENT],
      profiles: defaultProfiles(),
      activeProfileId: 'big-gym',
      locationByDate: {},
      defaultWeekOrder: [0, 1, 2, 3, 4, 5, 6],
      weekLayouts: [],
      apiBase: '',
      stravaClientId: '',
      activeEventId: null,
    },
    customEquipment: [],
    nutrition: defaultNutrition(),
    events: [],
    sessions: [],
    weighIns: [],
    foodLog: [],
    checks: [],
    recoveryTools: [
      { id: 'massage-gun', name: 'Massage gun' },
      { id: 'boots', name: 'Compression boots' },
      { id: 'sauna', name: 'Gym sauna' },
    ],
    recoveryLogs: [],
    cardioLog: [],
    customFoods: [],
    integrations: { sync: 'local', nutritionFeed: 'manual' },
  };
}

export function parseSnapshot(data: unknown): AppSnapshot | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const record = data as Record<string, unknown>;
  if (record.schemaVersion !== 1) return null;
  if (!record.profile || typeof record.profile !== 'object') return null;
  if (!record.settings || typeof record.settings !== 'object') return null;
  try {
    return normalize(record as unknown as AppSnapshot);
  } catch {
    return null;
  }
}

export function normalize(input: AppSnapshot): AppSnapshot {
  const seed = seedSnapshot();
  const settings = input.settings ?? seed.settings;
  const equipment = Array.isArray(settings.equipment) && settings.equipment.length > 0 ? settings.equipment.filter((id) => typeof id === 'string') : seed.settings.equipment;
  return {
    schemaVersion: 1,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : '',
    profile: { ...seed.profile, ...(input.profile ?? {}) },
    settings: {
      liftLogging: Boolean(settings.liftLogging),
      theme: settings.theme === 'dark' || settings.theme === 'light' ? settings.theme : 'system',
      equipment,
      profiles: Array.isArray(settings.profiles) && settings.profiles.length > 0 ? settings.profiles : seed.settings.profiles,
      activeProfileId: typeof settings.activeProfileId === 'string' ? settings.activeProfileId : 'big-gym',
      locationByDate: settings.locationByDate && typeof settings.locationByDate === 'object' ? settings.locationByDate : {},
      defaultWeekOrder: Array.isArray(settings.defaultWeekOrder) && settings.defaultWeekOrder.length === 7 ? settings.defaultWeekOrder : [0, 1, 2, 3, 4, 5, 6],
      weekLayouts: Array.isArray(settings.weekLayouts) ? settings.weekLayouts : [],
      apiBase: typeof settings.apiBase === 'string' ? settings.apiBase : '',
      stravaClientId: typeof settings.stravaClientId === 'string' ? settings.stravaClientId : '',
      activeEventId: typeof settings.activeEventId === 'string' ? settings.activeEventId : null,
    },
    customEquipment: Array.isArray(input.customEquipment) ? input.customEquipment.filter(isCustomEquipment) : [],
    nutrition: normalizeNutrition(input.nutrition, seed.nutrition),
    events: Array.isArray(input.events) ? input.events.filter(isEvent) : [],
    sessions: Array.isArray(input.sessions) ? input.sessions : [],
    weighIns: Array.isArray(input.weighIns) ? input.weighIns.filter(isWeighIn) : [],
    foodLog: Array.isArray(input.foodLog) ? input.foodLog.filter(isFood) : [],
    checks: Array.isArray(input.checks) ? input.checks.filter(isCheck) : [],
    recoveryTools: Array.isArray(input.recoveryTools) && input.recoveryTools.length > 0 ? input.recoveryTools.filter(isTool) : seed.recoveryTools,
    recoveryLogs: Array.isArray(input.recoveryLogs) ? input.recoveryLogs.filter(isRecovery) : [],
    cardioLog: Array.isArray(input.cardioLog) ? input.cardioLog.filter(isCardio) : [],
    customFoods: Array.isArray(input.customFoods) ? input.customFoods.filter(isCustomFood) : [],
    integrations: { sync: 'local', nutritionFeed: 'manual' },
    demo: input.demo === true,
  };
}

function normalizeNutrition(value: NutritionPlan | undefined, fallback: NutritionPlan): NutritionPlan {
  if (!value || typeof value !== 'object') return fallback;
  const protein = typeof value.proteinTargetG === 'number' && value.proteinTargetG >= 0 && value.proteinTargetG <= 400 ? Math.round(value.proteinTargetG) : fallback.proteinTargetG;
  return {
    proteinTargetG: protein,
    mealWindows: Array.isArray(value.mealWindows) && value.mealWindows.length > 0 ? value.mealWindows : fallback.mealWindows,
    quickFoods: Array.isArray(value.quickFoods) ? value.quickFoods : fallback.quickFoods,
    rules: value.rules && Array.isArray(value.rules.good) && Array.isArray(value.rules.limit) && Array.isArray(value.rules.notes) ? value.rules : fallback.rules,
  };
}

function isCustomEquipment(value: CustomEquipment): boolean {
  return Boolean(value && typeof value.id === 'string' && typeof value.label === 'string');
}

function isEvent(value: TrainingEvent): boolean {
  return Boolean(value && typeof value.id === 'string' && typeof value.name === 'string' && typeof value.date === 'string');
}

function isWeighIn(value: WeighIn): boolean {
  return Boolean(value && typeof value.id === 'string' && typeof value.date === 'string' && typeof value.weightLb === 'number');
}

function isFood(value: FoodEntry): boolean {
  return Boolean(value && typeof value.id === 'string' && typeof value.date === 'string' && typeof value.name === 'string' && typeof value.proteinG === 'number');
}

function isCheck(value: DailyCheck): boolean {
  return Boolean(value && typeof value.date === 'string');
}

function isTool(value: RecoveryTool): boolean {
  return Boolean(value && typeof value.id === 'string' && typeof value.name === 'string');
}

function isRecovery(value: RecoveryLog): boolean {
  return Boolean(value && typeof value.id === 'string' && typeof value.date === 'string');
}

function isCustomFood(value: CustomFood): boolean {
  return Boolean(value && typeof value.id === 'string' && typeof value.name === 'string' && typeof value.proteinG === 'number');
}

function isCardio(value: { id?: string; date?: string; externalId?: string }): boolean {
  return Boolean(value && typeof value.id === 'string' && typeof value.date === 'string' && typeof value.externalId === 'string');
}

export type ImportKind = 'backup' | 'nutrition' | 'invalid';

export function classifyImport(data: unknown): ImportKind {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'invalid';
  const record = data as Record<string, unknown>;
  if (record.schemaVersion === 1 && record.settings && record.sessions) return 'backup';
  if ('proteinTargetG' in record || 'quickFoods' in record || 'mealWindows' in record || 'rules' in record) return 'nutrition';
  return 'invalid';
}
