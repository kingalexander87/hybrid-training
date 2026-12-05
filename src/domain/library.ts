import { BIG_GYM_MOVEMENTS } from './gymMovements';
import type { ExerciseKind, IntensityTag, SwapOption } from './types';

export interface Movement {
  id: string;
  name: string;
  kind: ExerciseKind;
  sets: number;
  repLabel: string;
  repLow?: number;
  repHigh?: number;
  rir?: string;
  restSec?: number;
  tempo?: string;
  effort?: string;
  tags?: IntensityTag[];
  supersetPartner?: string;
  requires: string[];
  weightStep: number;
  coaching?: string;
  alternatives: SwapOption[];
}

function swap(
  name: string,
  requires: string[],
  extra: Partial<SwapOption> = {},
): SwapOption {
  const loaded = requires.includes('dumbbells') || requires.includes('leg-press');
  return {
    name,
    requires,
    kind: extra.kind ?? 'lift',
    repLabel: extra.repLabel ?? '8–12',
    weightStep: extra.weightStep ?? (loaded ? 5 : 0),
    repLow: extra.repLow,
    repHigh: extra.repHigh,
    rir: extra.rir,
  };
}

const liftAlt = { repLow: 8, repHigh: 12, rir: '1–2' };

const RAW_MOVEMENTS: Movement[] = [
  {
    id: 'db-bench',
    name: 'Dumbbell bench press',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells', 'bench'],
    weightStep: 5,
    coaching: 'Control the bells. Leave 1–2 reps in reserve.',
    alternatives: [
      swap('Dumbbell floor press', ['dumbbells'], liftAlt),
      swap('Push-ups', ['bodyweight'], { ...liftAlt, weightStep: 0 }),
    ],
  },
  {
    id: 'incline-db',
    name: 'Incline dumbbell press',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells', 'bench'],
    weightStep: 5,
    alternatives: [
      swap('Dumbbell floor press', ['dumbbells'], liftAlt),
      swap('Push-ups', ['bodyweight'], { ...liftAlt, weightStep: 0 }),
    ],
  },
  {
    id: 'seated-press',
    name: 'Seated dumbbell shoulder press',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells', 'bench'],
    weightStep: 5,
    alternatives: [
      swap('Standing dumbbell press', ['dumbbells'], liftAlt),
      swap('Pike push-ups', ['bodyweight'], { ...liftAlt, weightStep: 0 }),
    ],
  },
  {
    id: 'lateral-raise',
    name: 'Lateral raises',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells'],
    weightStep: 5,
    coaching: 'Light is fine. Stop before the neck takes over.',
    alternatives: [swap('Pike push-ups', ['bodyweight'], { ...liftAlt, weightStep: 0 })],
  },
  {
    id: 'triceps',
    name: 'Triceps extensions',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells'],
    weightStep: 5,
    alternatives: [
      swap('Bench dips', ['bench'], { ...liftAlt, weightStep: 0 }),
      swap('Diamond push-ups', ['bodyweight'], { ...liftAlt, weightStep: 0 }),
    ],
  },
  {
    id: 'leg-raise',
    name: 'Leg raises',
    kind: 'core',
    sets: 3,
    repLabel: '10–15',
    repLow: 10,
    repHigh: 15,
    requires: ['bodyweight'],
    weightStep: 0,
    coaching: 'Low back stays quiet. Bend the knees if it grabs.',
    alternatives: [swap('Dead bugs', ['bodyweight'], { kind: 'core', repLabel: '8 each side', repLow: 8, repHigh: 12, weightStep: 0 })],
  },
  {
    id: 'dead-bug',
    name: 'Dead bugs',
    kind: 'core',
    sets: 3,
    repLabel: '8–12 each side',
    repLow: 8,
    repHigh: 12,
    requires: ['bodyweight'],
    weightStep: 0,
    alternatives: [swap('Leg raises', ['bodyweight'], { kind: 'core', repLabel: '10–15', repLow: 10, repHigh: 15, weightStep: 0 })],
  },
  {
    id: 'one-arm-row',
    name: '1-arm dumbbell row',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells', 'bench'],
    weightStep: 5,
    coaching: 'Support yourself on the bench. Pull the elbow toward the hip.',
    alternatives: [
      swap('Bent-over dumbbell row', ['dumbbells'], liftAlt),
      swap('Pull-ups', ['pull-up-bar'], { ...liftAlt, weightStep: 0 }),
      swap('Back extensions', ['bodyweight'], { ...liftAlt, weightStep: 0 }),
    ],
  },
  {
    id: 'chest-row',
    name: 'Chest-supported dumbbell row',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells', 'bench'],
    weightStep: 5,
    coaching: 'Lie face down on the incline bench and row both bells.',
    alternatives: [
      swap('1-arm dumbbell row', ['dumbbells', 'bench'], liftAlt),
      swap('Bent-over dumbbell row', ['dumbbells'], liftAlt),
    ],
  },
  {
    id: 'pullover',
    name: 'Dumbbell pullover',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells', 'bench'],
    weightStep: 5,
    alternatives: [
      swap('Straight-arm dumbbell pullover on the floor', ['dumbbells'], liftAlt),
    ],
  },
  {
    id: 'rear-delt',
    name: 'Rear delt fly',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells'],
    weightStep: 5,
    coaching: 'Hinge forward. Soft elbows. Light weight.',
    alternatives: [swap('Back extensions', ['bodyweight'], { ...liftAlt, weightStep: 0 })],
  },
  {
    id: 'curl',
    name: 'Curls',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells'],
    weightStep: 5,
    alternatives: [swap('Towel curls', ['bodyweight'], { ...liftAlt, weightStep: 0 })],
  },
  {
    id: 'leg-press',
    name: 'Leg press',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['leg-press'],
    weightStep: 10,
    coaching: 'Full range you can own. Don’t slam the lockout.',
    alternatives: [
      swap('Goblet squat', ['dumbbells'], liftAlt),
      swap('Bodyweight squat', ['bodyweight'], { ...liftAlt, weightStep: 0 }),
    ],
  },
  {
    id: 'rdl',
    name: 'Dumbbell RDL',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells'],
    weightStep: 5,
    coaching: 'Soft knees, hips back, bells close to the legs.',
    alternatives: [swap('Bodyweight hip hinge', ['bodyweight'], { ...liftAlt, weightStep: 0 })],
  },
  {
    id: 'bulgarian',
    name: 'Bulgarian split squat',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12 each leg',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells', 'bench'],
    weightStep: 5,
    coaching: 'Rear foot on the bench. Shorten the range if the knee complains.',
    alternatives: [
      swap('Split squat', ['dumbbells'], { ...liftAlt, repLabel: '8–12 each leg' }),
      swap('Bodyweight split squat', ['bodyweight'], { ...liftAlt, weightStep: 0, repLabel: '8–12 each leg' }),
    ],
  },
  {
    id: 'lunge',
    name: 'Walking lunges',
    kind: 'lift',
    sets: 3,
    repLabel: '8–12 each leg',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells'],
    weightStep: 5,
    alternatives: [
      swap('Bodyweight walking lunges', ['bodyweight'], { ...liftAlt, weightStep: 0, repLabel: '8–12 each leg' }),
    ],
  },
  {
    id: 'calf',
    name: 'Calf raises',
    kind: 'lift',
    sets: 3,
    repLabel: '10–15',
    repLow: 10,
    repHigh: 15,
    requires: ['bodyweight'],
    weightStep: 5,
    coaching: 'Bodyweight or hold dumbbells. Pause at the top.',
    alternatives: [swap('Leg press calf raise', ['leg-press'], { repLabel: '10–15', repLow: 10, repHigh: 15, weightStep: 10 })],
  },
  {
    id: 'thruster',
    name: 'Dumbbell thrusters',
    kind: 'lift',
    sets: 5,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    rir: '1–2',
    requires: ['dumbbells'],
    weightStep: 5,
    coaching: 'Squat and press in one motion.',
    alternatives: [swap('Bodyweight squat to press', ['bodyweight'], { ...liftAlt, weightStep: 0 })],
  },
  {
    id: 'farmer',
    name: 'Farmer carry',
    kind: 'carry',
    sets: 5,
    repLabel: '40 steps',
    requires: ['dumbbells'],
    weightStep: 5,
    coaching: 'Heavy bells, tall posture, short steps.',
    alternatives: [swap('Backpack carry', ['bodyweight'], { kind: 'carry', repLabel: '40 steps', weightStep: 0 })],
  },
  {
    id: 'burpee',
    name: 'Burpees',
    kind: 'lift',
    sets: 5,
    repLabel: '8–12',
    repLow: 8,
    repHigh: 12,
    requires: ['bodyweight'],
    weightStep: 0,
    alternatives: [swap('Squat thrusts', ['bodyweight'], { repLabel: '8–12', repLow: 8, repHigh: 12, weightStep: 0 })],
  },
  {
    id: 'bike-intervals',
    name: 'Bike intervals',
    kind: 'cardio',
    sets: 1,
    repLabel: '10 min',
    requires: ['bike'],
    weightStep: 0,
    coaching: '30 seconds hard, 90 seconds easy, for 10 minutes.',
    alternatives: [
      swap('Brisk walk or stair step-ups', ['bodyweight'], { kind: 'cardio', repLabel: '10 min', weightStep: 0 }),
    ],
  },
  {
    id: 'bike-sprint',
    name: 'Bike sprint',
    kind: 'cardio',
    sets: 5,
    repLabel: '30s hard / 30s easy',
    requires: ['bike'],
    weightStep: 0,
    alternatives: [
      swap('Fast step-ups', ['bodyweight'], { kind: 'cardio', repLabel: '30s hard / 30s easy', weightStep: 0 }),
    ],
  },
  {
    id: 'easy-cardio',
    name: 'Easy bike',
    kind: 'cardio',
    sets: 1,
    repLabel: '35–45 min',
    requires: ['bike'],
    weightStep: 0,
    coaching: 'BodyPump or GRIT replaces this if that class is on.',
    alternatives: [
      swap('Easy SkiErg', ['skierg'], { kind: 'cardio', repLabel: '35–45 min', weightStep: 0 }),
      swap('Easy row', ['rower'], { kind: 'cardio', repLabel: '35–45 min', weightStep: 0 }),
      swap('BodyPump or GRIT', ['bodyweight'], { kind: 'cardio', repLabel: 'Class', weightStep: 0 }),
      swap('Easy jog', ['outdoors'], { kind: 'cardio', repLabel: '35–45 min', weightStep: 0 }),
    ],
  },
  {
    id: 'easy-bike',
    name: 'Easy bike',
    kind: 'cardio',
    sets: 1,
    repLabel: '45 min',
    requires: ['bike'],
    weightStep: 0,
    coaching: 'Conversational. You should be able to talk.',
    alternatives: [swap('Easy jog', ['outdoors'], { kind: 'cardio', repLabel: '35–45 min', weightStep: 0 })],
  },
  {
    id: 'easy-run',
    name: 'Easy run',
    kind: 'cardio',
    sets: 1,
    repLabel: '30–40 min',
    requires: ['outdoors'],
    weightStep: 0,
    coaching: 'Conversational. Denver altitude is already stress, so keep the pace easy.',
    alternatives: [swap('Easy bike', ['bike'], { kind: 'cardio', repLabel: '30–40 min', weightStep: 0 })],
  },
  {
    id: 'long-run',
    name: 'Long easy run',
    kind: 'cardio',
    sets: 1,
    repLabel: '45–60 min',
    requires: ['outdoors'],
    weightStep: 0,
    coaching: 'Easy and outdoors. Walk the hills if you need to. Stay conversational.',
    alternatives: [swap('Easy bike', ['bike'], { kind: 'cardio', repLabel: '45–60 min', weightStep: 0 })],
  },
  {
    id: 'short-run',
    name: 'Short easy run',
    kind: 'cardio',
    sets: 1,
    repLabel: '20–30 min',
    requires: ['outdoors'],
    weightStep: 0,
    coaching: 'Very easy. This is the short option for the day.',
    alternatives: [swap('Easy bike', ['bike'], { kind: 'cardio', repLabel: '20–30 min', weightStep: 0 })],
  },
  {
    id: 'quality-run',
    name: 'Quality run',
    kind: 'cardio',
    sets: 1,
    repLabel: '30–40 min',
    requires: ['outdoors'],
    weightStep: 0,
    alternatives: [swap('Bike repeats', ['bike'], { kind: 'cardio', repLabel: '30–40 min', weightStep: 0 })],
  },
  {
    id: 'strides',
    name: 'Strides',
    kind: 'cardio',
    sets: 1,
    repLabel: '4 × 20 sec',
    requires: ['outdoors'],
    weightStep: 0,
    coaching: 'Smooth and quick, not a sprint. Full easy walk-back between.',
    alternatives: [swap('Easy spin with pickups', ['bike'], { kind: 'cardio', repLabel: '4 × 20 sec', weightStep: 0 })],
  },
  {
    id: 'swim',
    name: 'Pool swim',
    kind: 'cardio',
    sets: 1,
    repLabel: '30–40 min',
    requires: ['bodyweight'],
    weightStep: 0,
    coaching: 'At the pool. Smooth technique. The apartment doesn’t have a lane.',
    alternatives: [swap('Easy bike', ['bike'], { kind: 'cardio', repLabel: '30–40 min', weightStep: 0 })],
  },
  {
    id: 'brick',
    name: 'Brick',
    kind: 'cardio',
    sets: 1,
    repLabel: 'Bike, then a short run',
    requires: ['bike'],
    weightStep: 0,
    coaching: 'Ride first, then run right after on legs that already worked.',
    alternatives: [
      swap('Bike only', ['bike'], { kind: 'cardio', repLabel: 'Ride', weightStep: 0 }),
      swap('Run only', ['outdoors'], { kind: 'cardio', repLabel: 'Run', weightStep: 0 }),
    ],
  },
];

const PRESCRIBE: Record<string, Partial<Movement>> = {
  'db-bench': { sets: 4, repLow: 6, repHigh: 10, restSec: 120, tempo: '3-1-1', effort: 'RIR 1–2', rir: '1–2' },
  'incline-db': { sets: 3, repLow: 8, repHigh: 10, restSec: 90, tempo: '3-1-1', effort: 'RIR 1–2', rir: '1–2' },
  'seated-press': { sets: 3, repLow: 6, repHigh: 10, restSec: 90, effort: 'RIR 1–2', rir: '1–2' },
  'lateral-raise': { sets: 3, repLow: 12, repHigh: 15, restSec: 60, effort: 'Drop set on the last set', rir: undefined, tags: ['drop-set'] },
  triceps: { sets: 3, repLow: 12, repHigh: 15, restSec: 60, effort: 'Last set to failure', rir: undefined, tags: ['failure', 'superset'], supersetPartner: 'leg-raise' },
  'leg-raise': { sets: 3, repLow: 12, repHigh: 15, restSec: 45, effort: 'Smooth reps', tags: ['superset'], supersetPartner: 'triceps-pushdown' },
  'dead-bug': { sets: 3, repLow: 8, repHigh: 12, restSec: 45, effort: 'Smooth reps', tags: ['superset'], supersetPartner: 'cable-curl' },
  'bb-bench': { sets: 4, repLow: 6, repHigh: 10, restSec: 120, tempo: '3-1-1', effort: 'RIR 1–2', rir: '1–2' },
  'incline-bb': { sets: 3, repLow: 8, repHigh: 10, restSec: 90, tempo: '3-1-1', effort: 'RIR 1–2', rir: '1–2' },
  'cable-fly': { sets: 3, repLow: 10, repHigh: 15, restSec: 60, effort: 'RIR 1–2', rir: '1–2' },
  'cable-lateral': { sets: 3, repLow: 12, repHigh: 15, restSec: 60, effort: 'Drop set on the last set', tags: ['drop-set'] },
  'triceps-pushdown': { sets: 3, repLow: 12, repHigh: 15, restSec: 60, effort: 'Last set to failure', tags: ['failure', 'superset'], supersetPartner: 'leg-raise' },
  'pull-up': { sets: 4, repLow: 6, repHigh: 10, restSec: 120, tempo: '3-1-1', effort: 'RIR 1–2', rir: '1–2' },
  'lat-pulldown': { sets: 3, repLow: 8, repHigh: 12, restSec: 90, effort: 'RIR 1–2', rir: '1–2' },
  'cable-row': { sets: 4, repLow: 6, repHigh: 10, restSec: 120, tempo: '2-1-1', effort: 'RIR 1–2', rir: '1–2' },
  'rear-cable': { sets: 3, repLow: 12, repHigh: 15, restSec: 60, effort: 'RIR 1–2', rir: '1–2' },
  'cable-curl': { sets: 3, repLow: 12, repHigh: 15, restSec: 60, effort: 'Last set to failure', tags: ['failure', 'superset'], supersetPartner: 'dead-bug' },
  'back-squat': { sets: 4, repLow: 6, repHigh: 10, restSec: 150, tempo: '3-1-1', effort: 'RIR 1–2', rir: '1–2' },
  'bb-rdl': { sets: 3, repLow: 6, repHigh: 10, restSec: 120, tempo: '3-1-1', effort: 'RIR 1–2', rir: '1–2' },
  'leg-curl': { sets: 3, repLow: 10, repHigh: 15, restSec: 60, effort: 'RIR 1–2', rir: '1–2' },
  'leg-extension': { sets: 3, repLow: 12, repHigh: 15, restSec: 60, effort: 'Last set to failure', tags: ['failure'] },
  'sled-push': { restSec: 0, effort: 'Start each minute', tags: ['emom'] },
  'sled-pull': { restSec: 0, effort: 'Start each minute', tags: ['emom'] },
  'wall-ball': { sets: 4, repLow: 15, repHigh: 20, restSec: 0, effort: 'Start each minute', tags: ['emom'] },
  'sandbag-lunge': { sets: 4, repLow: 8, repHigh: 10, restSec: 0, effort: 'Start each minute', tags: ['emom'] },
  'burpee-broad': { sets: 4, repLow: 8, repHigh: 12, restSec: 0, effort: 'As many as are clean', tags: ['emom', 'amrap'] },
  skierg: { restSec: 0, effort: 'Start each minute', tags: ['emom'] },
  'row-erg': { restSec: 0, effort: 'Start each minute', tags: ['emom'] },
  'skierg-intervals': { restSec: 90, effort: '30s hard / 90s easy' },
  'rower-intervals': { restSec: 90, effort: '30s hard / 90s easy' },
  'easy-row': { restSec: 0, effort: 'Conversational' },
  'easy-ski': { restSec: 0, effort: 'Conversational' },
  'one-arm-row': { sets: 4, repLow: 6, repHigh: 10, restSec: 120, tempo: '3-1-1', effort: 'RIR 1–2', rir: '1–2' },
  'chest-row': { sets: 3, repLow: 8, repHigh: 10, restSec: 90, effort: 'RIR 1–2', rir: '1–2' },
  pullover: { sets: 3, repLow: 8, repHigh: 12, restSec: 90, effort: 'RIR 1–2', rir: '1–2' },
  'rear-delt': { sets: 3, repLow: 12, repHigh: 15, restSec: 60, effort: 'RIR 1–2', rir: '1–2' },
  curl: { sets: 3, repLow: 12, repHigh: 15, restSec: 60, effort: 'Last set to failure', rir: undefined, tags: ['failure', 'superset'], supersetPartner: 'dead-bug' },
  'leg-press': { sets: 4, repLow: 6, repHigh: 10, restSec: 120, effort: 'RIR 1–2', rir: '1–2' },
  rdl: { sets: 3, repLow: 6, repHigh: 10, restSec: 120, tempo: '3-1-1', effort: 'RIR 1–2', rir: '1–2' },
  bulgarian: { sets: 3, repLow: 6, repHigh: 10, restSec: 90, effort: 'RIR 1–2', rir: '1–2' },
  lunge: { sets: 3, repLow: 8, repHigh: 10, restSec: 90, effort: 'RIR 1–2', rir: '1–2' },
  calf: { sets: 3, repLow: 12, repHigh: 15, restSec: 60, effort: 'Drop set on the last set', tags: ['drop-set'] },
  thruster: { sets: 5, repLow: 8, repHigh: 12, restSec: 0, effort: 'Start each minute', tags: ['emom'] },
  farmer: { restSec: 0, effort: 'Start each minute', tags: ['emom'] },
  burpee: { sets: 5, repLow: 8, repHigh: 12, restSec: 0, effort: 'As many as are clean', tags: ['emom', 'amrap'] },
  'bike-intervals': { restSec: 90, effort: '30s hard / 90s easy' },
  'bike-sprint': { restSec: 0, effort: 'Hard, then rest the rest of the minute', tags: ['emom'] },
};

function prescribe(movement: Movement): Movement {
  const extra = PRESCRIBE[movement.id] ?? {};
  const next: Movement = { ...movement, ...extra, tags: extra.tags ?? movement.tags ?? [] };
  next.restSec = next.restSec ?? (next.kind === 'cardio' || next.kind === 'carry' ? 60 : 90);
  next.effort = next.effort ?? (next.rir ? `RIR ${next.rir}` : '');
  if (extra.repLow != null && extra.repHigh != null) {
    const range = extra.repLow === extra.repHigh ? String(extra.repLow) : `${extra.repLow}–${extra.repHigh}`;
    const suffix = /each leg/i.test(movement.repLabel) ? ' each leg' : /each side/i.test(movement.repLabel) ? ' each side' : '';
    next.repLabel = `${range}${suffix}`;
  }
  return next;
}

export const MOVEMENTS: Movement[] = [...RAW_MOVEMENTS, ...BIG_GYM_MOVEMENTS].map(prescribe);

const byId = new Map(MOVEMENTS.map((movement) => [movement.id, movement]));

export function movementById(id: string): Movement {
  const movement = byId.get(id);
  if (!movement) throw new Error(`Unknown movement: ${id}`);
  return movement;
}

export const EQUIPMENT_CATALOG: { id: string; label: string }[] = [
  { id: 'barbell', label: 'Barbells' },
  { id: 'rack', label: 'Squat rack' },
  { id: 'cables', label: 'Cables' },
  { id: 'machines', label: 'Machines' },
  { id: 'smith', label: 'Smith machine' },
  { id: 'pull-up-bar', label: 'Pull-up bar' },
  { id: 'sled', label: 'Sled' },
  { id: 'skierg', label: 'SkiErg' },
  { id: 'rower', label: 'Rower' },
  { id: 'assault-bike', label: 'Assault bike' },
  { id: 'wall-ball', label: 'Wall ball' },
  { id: 'sandbag', label: 'Sandbag' },
  { id: 'kettlebell', label: 'Kettlebells' },
  { id: 'treadmill', label: 'Treadmill' },
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'bench', label: 'Bench' },
  { id: 'leg-press', label: 'Leg press' },
  { id: 'bike', label: 'Bike' },
];

export const BIG_GYM_EQUIPMENT = EQUIPMENT_CATALOG.map((item) => item.id);
export const APARTMENT_EQUIPMENT = ['dumbbells', 'bench', 'leg-press', 'bike', 'rower'];
export const DEFAULT_EQUIPMENT = BIG_GYM_EQUIPMENT;

export interface EquipmentProfile {
  id: string;
  name: string;
  equipment: string[];
}

export function defaultProfiles(): EquipmentProfile[] {
  return [
    { id: 'big-gym', name: 'Big gym', equipment: [...BIG_GYM_EQUIPMENT] },
    { id: 'apartment', name: 'Apartment gym', equipment: [...APARTMENT_EQUIPMENT] },
  ];
}

export function equipmentFits(requires: string[], owned: readonly string[]): boolean {
  return requires.every((tag) => tag === 'bodyweight' || tag === 'outdoors' || owned.includes(tag));
}
