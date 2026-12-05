import { EQUIPMENT_CATALOG } from '../domain/library';
import type { CustomEquipment, ExerciseKind } from '../domain/types';

export function equipmentLabel(id: string, custom: CustomEquipment[]): string {
  return EQUIPMENT_CATALOG.find((item) => item.id === id)?.label ?? custom.find((item) => item.id === id)?.label ?? id;
}

export function prescription(exercise: {
  kind: ExerciseKind | string;
  repLabel: string;
  rir?: string;
  sets: { length: number } | number;
}): string {
  if (exercise.kind === 'cardio') return exercise.repLabel;
  const count = typeof exercise.sets === 'number' ? exercise.sets : exercise.sets.length;
  const sets = exercise.rir && count >= 3 && count <= 4 ? '3–4' : String(count);
  const rir = exercise.rir ? ` · ${exercise.rir} RIR` : '';
  return `${sets} × ${exercise.repLabel}${rir}`;
}
