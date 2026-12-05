import type { IntensityTag, Phase } from './types';

export const INTENSITY: Record<IntensityTag, { label: string; how: string }> = {
  'drop-set': {
    label: 'Drop set',
    how: 'On the last set, drop the weight about 20% and keep going until you can’t.',
  },
  failure: {
    label: 'To failure',
    how: 'The last set stops when the next rep would break form. Stop there.',
  },
  amrap: {
    label: 'AMRAP',
    how: 'As many reps as you can until form goes. Count them.',
  },
  superset: {
    label: 'Superset',
    how: 'Do this and the paired move back to back, then rest.',
  },
  'rest-pause': {
    label: 'Rest-pause',
    how: 'Hit the set, rest 15 seconds, then a few more reps. Two pauses is enough.',
  },
  'myo-reps': {
    label: 'Myo-reps',
    how: 'One hard activation set, then short sets of 3–5 after about 5 breaths, until the reps fall off.',
  },
  emom: {
    label: 'EMOM',
    how: 'Start the station at the top of every minute. Rest with the time that’s left.',
  },
};

export const INTENSITY_TAGS = Object.keys(INTENSITY) as IntensityTag[];

const GRIND: IntensityTag[] = ['drop-set', 'failure', 'rest-pause', 'myo-reps'];

export function formatRest(seconds?: number): string {
  if (!seconds || seconds <= 0) return '';
  return `rest ${seconds}s`;
}

export function formatWork(exercise: {
  kind: string;
  sets: number | { length: number };
  repLabel: string;
  repLow?: number;
  repHigh?: number;
  tags?: IntensityTag[];
}): string {
  if (exercise.tags?.includes('emom')) return `${exercise.repLabel} · EMOM`;
  if (exercise.kind === 'cardio' || exercise.kind === 'carry') return exercise.repLabel;
  const count = typeof exercise.sets === 'number' ? exercise.sets : exercise.sets.length;
  if (exercise.repLow == null || exercise.repHigh == null) return `${count} × ${exercise.repLabel}`;
  const range = exercise.repLow === exercise.repHigh ? String(exercise.repLow) : `${exercise.repLow}–${exercise.repHigh}`;
  const suffix = /each leg/i.test(exercise.repLabel) ? ' each leg' : /each side/i.test(exercise.repLabel) ? ' each side' : '';
  return `${count} × ${range}${suffix}`;
}

export function formatDetail(exercise: { restSec?: number; tempo?: string; effort?: string }): string {
  return [formatRest(exercise.restSec), exercise.tempo ? `tempo ${exercise.tempo}` : '', exercise.effort ?? ''].filter(Boolean).join(' · ');
}

export function tuneForPhase<T extends {
  kind: string;
  sets: number;
  restSec: number;
  effort: string;
  tags: IntensityTag[];
  supersetPartner?: string;
}>(exercise: T, phase: Phase | null): T {
  if (!phase || phase === 'base' || phase === 'build' || phase === 'after') return exercise;
  if (exercise.kind === 'cardio' || exercise.kind === 'carry') {
    if (phase === 'taper' || phase === 'race') return { ...exercise, restSec: exercise.restSec + 15 };
    return exercise;
  }
  let sets = exercise.sets;
  let tags = exercise.tags;
  let effort = exercise.effort;
  let supersetPartner = exercise.supersetPartner;
  if (phase === 'specific' && sets >= 4) sets -= 1;
  if (phase === 'taper' || phase === 'race') {
    sets = Math.max(2, sets - (phase === 'race' ? 2 : 1));
    tags = tags.filter((tag) => !GRIND.includes(tag));
    if (!tags.includes('superset')) supersetPartner = undefined;
    if (effort.toLowerCase().includes('failure')) effort = 'RIR 2–3';
    return { ...exercise, sets, tags, effort, supersetPartner, restSec: exercise.restSec + 15 };
  }
  return { ...exercise, sets };
}
