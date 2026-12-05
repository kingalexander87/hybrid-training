import { EQUIPMENT_CATALOG } from '../domain/library';
import { formatDetail, formatWork } from '../domain/prescription';
import type { CustomEquipment, ExerciseKind, IntensityTag } from '../domain/types';

export function equipmentLabel(id: string, custom: CustomEquipment[]): string {
  return EQUIPMENT_CATALOG.find((item) => item.id === id)?.label ?? custom.find((item) => item.id === id)?.label ?? id;
}

export function prescription(exercise: {
  kind: ExerciseKind | string;
  repLabel: string;
  repLow?: number;
  repHigh?: number;
  restSec?: number;
  tempo?: string;
  effort?: string;
  tags?: IntensityTag[];
  sets: { length: number } | number;
}): string {
  const work = formatWork(exercise);
  const detail = formatDetail(exercise);
  return detail ? `${work} · ${detail}` : work;
}
