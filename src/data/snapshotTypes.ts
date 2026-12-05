import type {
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
  CardioEntry,
  CustomFood,
} from '../domain/types';

export type {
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
  CardioEntry,
  CustomFood,
};

export interface AppSnapshot {
  schemaVersion: 1;
  updatedAt: string;
  profile: Profile;
  settings: Settings;
  customEquipment: CustomEquipment[];
  nutrition: NutritionPlan;
  events: TrainingEvent[];
  sessions: SessionRecord[];
  weighIns: WeighIn[];
  foodLog: FoodEntry[];
  checks: DailyCheck[];
  recoveryTools: RecoveryTool[];
  recoveryLogs: RecoveryLog[];
  cardioLog: CardioEntry[];
  customFoods: CustomFood[];
  integrations: {
    sync: 'local';
    nutritionFeed: 'manual';
  };
  /** Sample preview. Real logs are parked separately and are not merged in. */
  demo?: boolean;
}
