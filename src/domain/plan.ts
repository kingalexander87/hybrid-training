import { addDays, daysOutLabel, diffDays, mondayOf, parseISO } from './dates';
import { equipmentFits, movementById } from './library';
import { tuneForPhase } from './prescription';
import type { DayPlan, EventType, Focus, IntensityTag, Phase, PlannedExercise, SwapOption, TrainingEvent } from './types';
import { isStrengthFocus } from './types';

/**
 * Phase is taken from the Monday of the week being planned, compared with the event date.
 * Race week: event falls in this Mon–Sun.
 * Taper: 7–27 days from Monday (about 1–3 weeks).
 * Specific: 28–62 days (about 4–8 weeks).
 * Build: 63–118 days (about 9–16 weeks).
 * Base: 119+ days.
 * After: the event was before this Monday.
 */
export function phaseFromMonday(monday: string, eventDate: string): Phase {
  const days = diffDays(monday, eventDate);
  if (days < 0) return 'after';
  if (days <= 6) return 'race';
  if (days <= 27) return 'taper';
  if (days <= 62) return 'specific';
  if (days <= 118) return 'build';
  return 'base';
}

export const LIFT_GUIDANCE =
  '3–4 sets of 8–12, leaving 1–2 reps in reserve. Add reps up to the top of the range before you add weight.';

interface Block {
  movement: string;
  name?: string;
  sets?: number;
  repLabel?: string;
  notes?: string;
  repLow?: number;
  repHigh?: number;
  restSec?: number;
  tempo?: string;
  effort?: string;
  tags?: IntensityTag[];
}

interface DayDef {
  weekday: number;
  title: string;
  focus: Focus;
  summary: string;
  guidance?: string;
  style: 'sets' | 'rounds';
  rounds: number;
  optionalRest: boolean;
  rest: boolean;
  blocks: Block[];
}

function blocks(items: Array<string | Block>): Block[] {
  return items.map((item) => (typeof item === 'string' ? { movement: item } : item));
}

function day(
  weekday: number,
  title: string,
  focus: Focus,
  summary: string,
  items: Array<string | Block>,
  extra: Partial<DayDef> = {},
): DayDef {
  return {
    weekday,
    title,
    focus,
    summary,
    guidance: extra.guidance,
    style: extra.style ?? 'sets',
    rounds: extra.rounds ?? 1,
    optionalRest: extra.optionalRest ?? false,
    rest: extra.rest ?? false,
    blocks: blocks(items),
  };
}

const PUSH = ['bb-bench', 'incline-bb', 'cable-fly', 'cable-lateral', 'triceps-pushdown', 'leg-raise', 'skierg-intervals'];
const PUSH_SHORT = ['bb-bench', 'cable-lateral', 'triceps-pushdown', 'leg-raise'];
const PULL = ['pull-up', 'lat-pulldown', 'cable-row', 'rear-cable', 'cable-curl', 'dead-bug', 'rower-intervals'];
const PULL_SHORT = ['pull-up', 'cable-row', 'cable-curl', 'dead-bug'];
const LEGS = ['back-squat', 'bb-rdl', 'leg-curl', 'leg-extension', 'lunge', 'calf'];
const LEGS_SHORT = ['back-squat', 'bb-rdl', 'lunge', 'calf'];

function hyroxBlocks(rounds: number): Block[] {
  const emom = { tags: ['emom'] as IntensityTag[], effort: 'Start each minute', restSec: 0 };
  return [
    { movement: 'skierg', sets: rounds, ...emom },
    { movement: 'sled-push', sets: rounds, ...emom },
    { movement: 'sled-pull', sets: rounds, ...emom },
    { movement: 'burpee-broad', sets: rounds, ...emom, tags: ['emom', 'amrap'] },
    { movement: 'row-erg', sets: rounds, ...emom },
    { movement: 'farmer', sets: rounds, ...emom },
    { movement: 'sandbag-lunge', sets: rounds, repLabel: '10 each leg', ...emom },
    { movement: 'wall-ball', sets: rounds, ...emom },
  ];
}

function circuit(
  weekday: number,
  rounds: number,
  summary: string,
): DayDef {
  return day(weekday, 'HYROX circuit', 'hybrid', summary, hyroxBlocks(rounds), {
    style: 'rounds',
    rounds,
    guidance: 'EMOM stations: SkiErg, sled push, sled pull, burpee broad jumps, row, farmers, sandbag lunges, wall balls. At the apartment these swap to the rower, lunges, rows, thrusters, and carries.',
  });
}

const strengthGuide = { guidance: LIFT_GUIDANCE };
const shortGuide = { guidance: 'Short sets. Stop while it still feels crisp. Leave more in the tank than a normal week.' };

function defaultWeek(): DayDef[] {
  return [
    day(0, 'Short easy run', 'run', '20–30 minutes very easy, or take the day off.', ['short-run'], {
      optionalRest: true,
      guidance: 'The run is the plan. Rest is fine if you want it.',
    }),
    day(1, 'Push + abs', 'push', 'Barbell pressing, cables, abs, then a short SkiErg finisher.', PUSH, strengthGuide),
    day(2, 'Legs', 'legs', 'Squat, RDL, curl, extension, lunges, and calves.', LEGS, strengthGuide),
    day(3, 'Easy cardio', 'cardio', 'BodyPump or GRIT if that class is on. Otherwise 35–45 min easy bike, rower, or SkiErg.', ['easy-cardio'], {
      guidance: 'One of those is the session. Swap to the rower or SkiErg from the exercise if you want that instead of the bike.',
    }),
    day(4, 'Pull + abs', 'pull', 'Pull-ups, pulldown, cable rows, curls, abs, then a short rower finisher.', PULL, strengthGuide),
    circuit(5, 5, '4–5 rounds. Five is the plan. Stop at four if form fades.'),
    day(6, 'Long easy run', 'run', '45–60 minutes outdoors, easy enough to talk.', ['long-run']),
  ];
}

function hyroxWeek(phase: Phase): DayDef[] {
  if (phase === 'base') {
    return [
      day(0, 'Short easy run', 'run', '20 minutes easy, or rest.', ['short-run'], { optionalRest: true }),
      day(1, 'Push + abs', 'push', 'Keep the pressing strength. Stations stay easy this phase.', PUSH, strengthGuide),
      day(2, 'Legs', 'legs', 'Strength first. Running volume comes around it, not instead of it.', LEGS, strengthGuide),
      day(3, 'Easy run', 'run', '30–40 minutes easy. This is aerobic time for the race.', [{ movement: 'easy-run', repLabel: '30–40 min' }]),
      day(4, 'Pull + abs', 'pull', 'Pull strength stays in the week while running picks up.', PULL, strengthGuide),
      circuit(5, 3, 'Three easy rounds. Learn the stations. Don’t race them.'),
      day(6, 'Easy run', 'run', '40–50 minutes easy.', [{ movement: 'easy-run', name: 'Easy run', repLabel: '40–50 min' }]),
    ];
  }
  if (phase === 'build') {
    return [
      day(0, 'Short easy run', 'run', '20 minutes easy, or rest.', ['short-run'], { optionalRest: true }),
      day(1, 'Push', 'push', 'Strength stays. Two or three sets is enough if the running is adding up.', PUSH_SHORT, strengthGuide),
      day(2, 'Legs', 'legs', 'A bit shorter so Friday’s circuit and Saturday’s run have something left.', LEGS_SHORT, strengthGuide),
      day(3, 'Run repeats', 'run', '30–40 minutes with 6 × 2 min a little stronger, easy jog between.', [
        { movement: 'quality-run', name: 'Run repeats', repLabel: '30–40 min', notes: '6 × 2 min stronger, easy between. Or the same shape on the bike.' },
      ]),
      day(4, 'Pull', 'pull', 'Pulling strength, kept crisp.', PULL_SHORT, strengthGuide),
      circuit(5, 5, 'Five rounds. Work the stations, rest as needed, stay moving.'),
      day(6, 'Long easy run', 'run', '55–70 minutes easy.', [{ movement: 'long-run', repLabel: '55–70 min' }]),
    ];
  }
  if (phase === 'specific') {
    return [
      day(0, 'Rest', 'rest', 'Day off. A short walk is plenty.', [], { rest: true }),
      day(1, 'Push', 'push', 'Maintenance pressing. Don’t chase a hard session.', PUSH_SHORT, shortGuide),
      day(2, 'Legs', 'legs', 'Shorter leg strength. Save the real work for the circuit and the run.', LEGS_SHORT, shortGuide),
      day(3, 'Easy run', 'run', '30 minutes easy.', [{ movement: 'easy-run', repLabel: '30 min' }]),
      day(4, 'Pull', 'pull', 'Maintenance pulling.', PULL_SHORT, shortGuide),
      circuit(5, 5, 'Race-shape rounds. Stations plus the bike sprints, five times. This is the specific practice.'),
      day(6, 'Long run', 'run', '50–65 minutes easy, last 10 a little quicker if you feel good.', [
        { movement: 'long-run', name: 'Long run', repLabel: '50–65 min', notes: 'Last 10 minutes a little quicker, still controlled.' },
      ]),
    ];
  }
  return [
    day(0, 'Rest', 'rest', 'Rest.', [], { rest: true }),
    day(1, 'Push', 'push', 'Two short sets of pressing. In and out.', PUSH_SHORT, shortGuide),
    day(2, 'Legs', 'legs', 'Two short sets. Smooth reps, no grind.', LEGS_SHORT, shortGuide),
    day(3, 'Easy spin or jog', 'cardio', '20–25 minutes very easy.', [{ movement: 'easy-cardio', repLabel: '20–25 min', notes: 'Very easy.' }]),
    day(4, 'Pull', 'pull', 'Two short sets of pulling.', PULL_SHORT, shortGuide),
    circuit(5, 3, 'Three crisp rounds. Stop while it still feels sharp.'),
    day(6, 'Easy run', 'run', '25–30 minutes very easy.', [{ movement: 'easy-run', repLabel: '25–30 min' }]),
  ];
}

function triWeek(phase: Phase): DayDef[] {
  if (phase === 'base') {
    return [
      day(0, 'Long easy run', 'run', '45–60 minutes easy.', [{ movement: 'long-run', repLabel: '45–60 min' }]),
      day(1, 'Push', 'push', 'Strength stays in the week while swim, bike, and run get their time.', PUSH_SHORT, strengthGuide),
      day(2, 'Legs', 'legs', 'Leg strength early in the week, away from the long bike.', LEGS_SHORT, strengthGuide),
      day(3, 'Pool swim', 'swim', '30–40 minutes easy technique.', [{ movement: 'swim', repLabel: '30–40 min' }]),
      day(4, 'Pull', 'pull', 'Pulling and a little core.', PULL_SHORT, strengthGuide),
      day(5, 'Easy bike', 'bike', '45 minutes easy.', [{ movement: 'easy-bike', repLabel: '45 min' }]),
      day(6, 'Long bike', 'bike', '75–90 minutes easy.', [{ movement: 'easy-bike', name: 'Long bike', repLabel: '75–90 min' }]),
    ];
  }
  if (phase === 'build') {
    return [
      day(0, 'Easy run', 'run', '40–55 minutes easy.', [{ movement: 'easy-run', name: 'Easy run', repLabel: '40–55 min' }]),
      day(1, 'Push', 'push', 'Maintenance pressing around the bigger bike and run days.', PUSH_SHORT, strengthGuide),
      day(2, 'Pool swim', 'swim', 'Include a few faster lengths. Stay smooth.', [
        { movement: 'swim', repLabel: '35–45 min', notes: 'A few faster lengths inside an easy swim.' },
      ]),
      day(3, 'Bike with steady pieces', 'bike', '60–75 minutes with 3 × 5 min steady, easy between.', [
        { movement: 'easy-bike', name: 'Bike with steady pieces', repLabel: '60–75 min', notes: '3 × 5 min steady, easy spinning between.' },
      ]),
      day(4, 'Pull', 'pull', 'Maintenance pulling.', PULL_SHORT, strengthGuide),
      day(5, 'Run with steady pieces', 'run', '40 minutes with 4 × 3 min steady.', [
        { movement: 'quality-run', name: 'Run with steady pieces', repLabel: '40 min', notes: '4 × 3 min steady, easy jog between.' },
      ]),
      day(6, 'Brick', 'brick', '80–100 minutes on the bike, then 15 minutes easy running.', [
        { movement: 'brick', repLabel: '80–100 min bike + 15 min run', notes: 'Run starts as soon as the ride ends. Keep the run easy.' },
      ]),
    ];
  }
  if (phase === 'specific') {
    return [
      day(0, 'Easy run', 'run', '30 minutes easy, or rest if Saturday’s brick was plenty.', ['short-run'], { optionalRest: true }),
      day(1, 'Push', 'push', 'Short maintenance. Two or three sets.', PUSH_SHORT, shortGuide),
      day(2, 'Pool swim', 'swim', 'A few race-pace lengths, then easy swimming.', [
        { movement: 'swim', repLabel: '30–40 min', notes: 'A few race-pace lengths. Nothing new in the water.' },
      ]),
      day(3, 'Bike race-pace', 'bike', 'Include 2 × 10 min at the effort you want on race day.', [
        { movement: 'easy-bike', name: 'Bike with race-pace pieces', repLabel: '50–70 min', notes: '2 × 10 min at race effort, easy around them.' },
      ]),
      day(4, 'Pull', 'pull', 'Short maintenance.', PULL_SHORT, shortGuide),
      day(5, 'Easy run and strides', 'run', '25 minutes easy, then a few strides.', [
        { movement: 'easy-run', repLabel: '25 min' },
        { movement: 'strides' },
      ]),
      day(6, 'Brick', 'brick', 'About 60 minutes biking, then 20 minutes running with a few minutes at race effort.', [
        { movement: 'brick', repLabel: '60 min bike + 20 min run', notes: 'A few minutes of the run at race effort. The rest easy.' },
      ]),
    ];
  }
  return [
    day(0, 'Rest', 'rest', 'Rest.', [], { rest: true }),
    day(1, 'Push', 'push', 'Two short sets.', PUSH_SHORT, shortGuide),
    day(2, 'Pool swim', 'swim', '20–30 minutes with a few short pickups.', [
      { movement: 'swim', repLabel: '20–30 min', notes: 'A few short pickups. Mostly easy.' },
    ]),
    day(3, 'Bike openers', 'bike', '40 minutes with 3 × 3 min at race effort.', [
      { movement: 'easy-bike', name: 'Bike openers', repLabel: '40 min', notes: '3 × 3 min at race effort.' },
    ]),
    day(4, 'Pull', 'pull', 'Two short sets.', PULL_SHORT, shortGuide),
    day(5, 'Easy run', 'run', '20 minutes easy.', [{ movement: 'easy-run', repLabel: '20 min' }]),
    day(6, 'Short brick', 'brick', '30 minutes biking, then 10 minutes easy running.', [
      { movement: 'brick', repLabel: '30 min bike + 10 min run' },
    ]),
  ];
}

function runWeek(phase: Phase): DayDef[] {
  if (phase === 'base') {
    return [
      day(0, 'Short easy run', 'run', '20 minutes easy, or rest.', ['short-run'], { optionalRest: true }),
      day(1, 'Push', 'push', 'Pressing strength stays while the running grows.', PUSH, strengthGuide),
      day(2, 'Easy run', 'run', '35–45 minutes easy.', [{ movement: 'easy-run', repLabel: '35–45 min' }]),
      day(3, 'Legs', 'legs', 'Leg strength, a notch under a bodybuilding day so the long run survives.', LEGS_SHORT, strengthGuide),
      day(4, 'Pull', 'pull', 'Pulling strength.', PULL_SHORT, strengthGuide),
      day(5, 'Easy run and strides', 'run', '30 minutes easy, then four strides.', [
        { movement: 'easy-run', repLabel: '30 min' },
        { movement: 'strides' },
      ]),
      day(6, 'Long easy run', 'run', '60–75 minutes easy.', [{ movement: 'long-run', repLabel: '60–75 min' }]),
    ];
  }
  if (phase === 'build') {
    return [
      day(0, 'Rest', 'rest', 'Rest, or a very easy walk.', [], { rest: true }),
      day(1, 'Push', 'push', 'Upper strength around the quality run.', PUSH_SHORT, strengthGuide),
      day(2, 'Tempo run', 'run', 'About 40 minutes with 20 minutes steady in the middle.', [
        { movement: 'quality-run', name: 'Tempo run', repLabel: '40 min', notes: '20 minutes steady in the middle. Warm up and cool down easy.' },
      ]),
      day(3, 'Legs', 'legs', 'Shorter leg work. No grinding.', LEGS_SHORT, shortGuide),
      day(4, 'Pull', 'pull', 'Pulling strength.', PULL_SHORT, strengthGuide),
      day(5, 'Easy run and strides', 'run', '30 minutes easy, then strides.', [
        { movement: 'easy-run', repLabel: '30 min' },
        { movement: 'strides' },
      ]),
      day(6, 'Long easy run', 'run', '70–85 minutes easy.', [{ movement: 'long-run', repLabel: '70–85 min' }]),
    ];
  }
  if (phase === 'specific') {
    return [
      day(0, 'Rest', 'rest', 'Rest.', [], { rest: true }),
      day(1, 'Push', 'push', 'Short upper maintenance. Legs stay fresh for the race-pace work.', PUSH_SHORT, shortGuide),
      day(2, 'Race-pace run', 'run', '3 × 8 minutes around race effort, easy jog between.', [
        { movement: 'quality-run', name: 'Race-pace repeats', repLabel: '40–50 min', notes: '3 × 8 min around the effort you could hold for the race. Jog easy between.' },
      ]),
      day(3, 'Easy run', 'run', '30 minutes easy. No heavy legs this close to race pace.', [{ movement: 'easy-run', repLabel: '30 min' }]),
      day(4, 'Pull', 'pull', 'Short pulling.', PULL_SHORT, shortGuide),
      day(5, 'Easy run and strides', 'run', '25 minutes easy, then strides.', [
        { movement: 'easy-run', repLabel: '25 min' },
        { movement: 'strides' },
      ]),
      day(6, 'Long run', 'run', 'About 60 minutes, last 15 a little quicker.', [
        { movement: 'long-run', name: 'Long run', repLabel: '60 min', notes: 'Last 15 minutes a little quicker, still controlled.' },
      ]),
    ];
  }
  return [
    day(0, 'Rest', 'rest', 'Rest.', [], { rest: true }),
    day(1, 'Push', 'push', 'Two short sets.', PUSH_SHORT, shortGuide),
    day(2, 'Short faster run', 'run', '20 minutes with 4 × 1 min a little faster.', [
      { movement: 'quality-run', name: 'Short faster run', repLabel: '20 min', notes: '4 × 1 min a little faster, easy between.' },
    ]),
    day(3, 'Easy run', 'run', '20 minutes very easy.', [{ movement: 'easy-run', repLabel: '20 min' }]),
    day(4, 'Pull', 'pull', 'Two short sets.', PULL_SHORT, shortGuide),
    day(5, 'Strides', 'run', 'Easy 10 minutes, then four short strides.', [
      { movement: 'strides', notes: 'After a few minutes easy.' },
    ]),
    day(6, 'Easy run', 'run', '25 minutes very easy.', [{ movement: 'easy-run', repLabel: '25 min' }]),
  ];
}

function otherSpecific(): DayDef[] {
  const days = defaultWeek();
  return days.map((item) => {
    if (item.weekday === 5) {
      return { ...item, summary: 'Treat this circuit like practice for your event. Keep the strength days in the week.' };
    }
    if (item.weekday === 6) {
      return { ...item, summary: '45–60 minutes easy. A few minutes a little quicker at the end if you feel good.' };
    }
    return item;
  });
}

function capDay(item: DayDef): DayDef {
  if (item.rest) return item;
  if (item.style === 'rounds') {
    const rounds = Math.min(3, item.rounds);
    return {
      ...item,
      rounds,
      summary: `${item.summary} Keep it short.`,
      guidance: item.guidance,
      blocks: item.blocks.map((block) => ({ ...block, sets: rounds })),
    };
  }
  return {
    ...item,
    summary: `${item.summary} Keep it short.`,
    guidance: item.focus === 'push' || item.focus === 'pull' || item.focus === 'legs' ? shortGuide.guidance : item.guidance,
    blocks: item.blocks.map((block) => {
      const movement = movementById(block.movement);
      if (movement.kind === 'cardio') {
        return { ...block, repLabel: shortenCardio(block.repLabel ?? movement.repLabel) };
      }
      const current = block.sets ?? movement.sets;
      return { ...block, sets: Math.min(2, current) };
    }),
  };
}

function shortenCardio(label: string): string {
  const mapped: Record<string, string> = {
    '45–60 min': '25–35 min',
    '35–45 min': '20–30 min',
    '30–40 min': '20 min',
    '20–30 min': '15–20 min',
    '10 min': '8 min',
  };
  return mapped[label] ?? label;
}

function raceDay(weekday: number, event: TrainingEvent): DayDef {
  const summary =
    event.type === 'hyrox'
      ? 'Warm up, then race. Nothing else in the gym today.'
      : event.type === 'triathlon'
        ? 'Race morning. Familiar breakfast, then the event. Nothing extra.'
        : event.type === 'running'
          ? 'Easy warm-up, then the race. No lifting today.'
          : 'Event day. Warm up and do the thing. No extra session.';
  return day(weekday, event.name, 'race', summary, []);
}

function shakeout(weekday: number): DayDef {
  return day(
    weekday,
    'Shakeout',
    'run',
    '15–20 minutes very easy, or full rest if you feel flat.',
    [{ movement: 'short-run', name: 'Shakeout jog', repLabel: '15–20 min' }],
    { optionalRest: true, guidance: 'Optional. A few strides only if you want them.' },
  );
}

function overlayRace(defs: DayDef[], event: TrainingEvent): DayDef[] {
  const dow = parseISO(event.date).getDay();
  const before = (dow + 6) % 7;
  return defs.map((item) => {
    if (item.weekday === dow) return raceDay(dow, event);
    if (item.weekday === before) return shakeout(before);
    return item;
  });
}

function weekDefs(phase: Phase | null, event: TrainingEvent | null): DayDef[] {
  if (!event || !phase || phase === 'after') return defaultWeek();
  if (event.type === 'hyrox') return hyroxWeek(phase === 'race' ? 'taper' : phase);
  if (event.type === 'triathlon') return triWeek(phase === 'race' ? 'taper' : phase);
  if (event.type === 'running') return runWeek(phase === 'race' ? 'taper' : phase);
  if (phase === 'specific') return otherSpecific();
  if (phase === 'taper' || phase === 'race') return defaultWeek().map(capDay);
  return defaultWeek();
}

function phaseNote(phase: Phase, type: EventType): string {
  const notes: Record<EventType, Record<Phase, string>> = {
    hyrox: {
      base: 'Strength stays. Stations and running start easy.',
      build: 'More running and longer station rounds. Strength stays in the week.',
      specific: 'Practice the race mix: stations plus running. Strength is maintenance.',
      taper: 'Shorter sessions. Stay sharp, don’t grind.',
      race: 'Race week. Short openers, then rest before the event.',
      after: 'Back on the usual hybrid week.',
    },
    triathlon: {
      base: 'Swim, bike, and run get their days. Two or three strength sessions stay.',
      build: 'Bike and run grow, with a brick. Strength is maintenance.',
      specific: 'A little race-pace work on the bike and run. Strength stays short.',
      taper: 'Shorter sessions. Practice race-morning breakfast, not a new workout.',
      race: 'Race week. A few short openers, then rest.',
      after: 'Back on the usual hybrid week.',
    },
    running: {
      base: 'More easy running. Strength stays at two or three days.',
      build: 'A quality run and a longer long run. Strength stays.',
      specific: 'Race-pace running. Lifting is short maintenance, not heavy legs.',
      taper: 'Less running, a few strides, short lifting.',
      race: 'Race week. Short and easy, then the race.',
      after: 'Back on the usual hybrid week.',
    },
    other: {
      base: 'Usual hybrid week, with the event on the calendar.',
      build: 'Usual hybrid week. The date is still far enough to keep building.',
      specific: 'Usual mix, with the circuit and long run aimed at your event.',
      taper: 'Shorter version of the usual week.',
      race: 'Race week. Short sessions, then the event.',
      after: 'Back on the usual hybrid week.',
    },
  };
  return notes[type][phase];
}

function toSwap(option: SwapOption): SwapOption {
  return { ...option };
}

function realizeExercise(block: Block, index: number, date: string, equipment: string[], rounds: number, style: 'sets' | 'rounds'): PlannedExercise {
  const movement = movementById(block.movement);
  const sets = block.sets ?? (style === 'rounds' ? rounds : movement.sets);
  const base: PlannedExercise = {
    id: `${date}:${movement.id}:${index}`,
    movementId: movement.id,
    name: block.name ?? movement.name,
    kind: movement.kind,
    sets,
    repLabel: block.repLabel ?? movement.repLabel,
    repLow: block.repLow ?? movement.repLow,
    repHigh: block.repHigh ?? movement.repHigh,
    rir: movement.rir,
    restSec: block.restSec ?? movement.restSec ?? 90,
    tempo: block.tempo ?? movement.tempo,
    effort: block.effort ?? movement.effort ?? '',
    tags: block.tags ?? movement.tags ?? [],
    supersetPartner: block.tags ? (block.tags.includes('superset') ? movement.supersetPartner : undefined) : movement.supersetPartner,
    weightStep: movement.weightStep,
    requires: movement.requires,
    coaching: block.notes ?? movement.coaching,
    alternatives: movement.alternatives.map(toSwap),
  };
  if (equipmentFits(base.requires, equipment)) return base;
  const replacement = base.alternatives.find((option) => equipmentFits(option.requires, equipment));
  if (!replacement) {
    return { ...base, unavailable: true, coaching: 'Nothing in your equipment list covers this. Add gear in Settings, or swap it.' };
  }
  const original: SwapOption = {
    name: base.name,
    requires: base.requires,
    kind: base.kind,
    repLabel: base.repLabel,
    weightStep: base.weightStep,
    repLow: base.repLow,
    repHigh: base.repHigh,
    rir: base.rir,
    restSec: base.restSec,
    tempo: base.tempo,
    effort: base.effort,
    tags: base.tags,
  };
  return {
    ...base,
    name: replacement.name,
    kind: replacement.kind,
    repLabel: replacement.repLabel || base.repLabel,
    weightStep: replacement.weightStep,
    requires: replacement.requires,
    repLow: replacement.repLow,
    repHigh: replacement.repHigh,
    rir: replacement.rir,
    restSec: replacement.restSec ?? base.restSec,
    tempo: replacement.tempo,
    effort: replacement.effort ?? base.effort,
    tags: replacement.tags ?? [],
    supersetPartner: undefined,
    swappedFrom: base.name,
    alternatives: [original, ...base.alternatives.filter((option) => option.name !== replacement.name)],
  };
}

function isStrengthDay(item: DayDef): boolean {
  return item.focus === 'push' || item.focus === 'pull' || item.focus === 'legs' || item.focus === 'strength';
}

function topUpStrength(defs: DayDef[]): DayDef[] {
  let count = defs.filter(isStrengthDay).length;
  if (count >= 2) return defs;
  return defs.map((item) => {
    if (count >= 2 || item.focus === 'race' || item.rest || item.title === 'Shakeout' || isStrengthDay(item)) return item;
    count += 1;
    return day(
      item.weekday,
      'Short strength',
      'strength',
      'Two short sets so the week still has strength work.',
      PUSH_SHORT.map((movement) => ({ movement, sets: 2 })),
      shortGuide,
    );
  });
}

function linkSupersets(exercises: PlannedExercise[]): PlannedExercise[] {
  const byMovement = new Map(exercises.map((exercise) => [exercise.movementId, exercise]));
  return exercises.map((exercise) => {
    if (!exercise.tags.includes('superset') || !exercise.supersetPartner) return { ...exercise, supersetWith: undefined };
    return { ...exercise, supersetWith: byMovement.get(exercise.supersetPartner)?.id };
  });
}

function planKey(plan: Omit<DayPlan, 'planKey'>): string {
  return JSON.stringify({
    t: plan.title,
    f: plan.focus,
    p: plan.phase,
    e: plan.eventId,
    x: plan.exercises.map((exercise) => [exercise.name, exercise.sets, exercise.repLabel, exercise.restSec, exercise.effort, exercise.tags]),
  });
}

export interface PlanInput {
  date: string;
  equipment: readonly string[];
  event: TrainingEvent | null;
}

export function buildDayPlan(input: PlanInput): DayPlan {
  const monday = mondayOf(input.date);
  const phase = input.event ? phaseFromMonday(monday, input.event.date) : null;
  let defs = weekDefs(phase, input.event);
  if (input.event && phase === 'race') defs = overlayRace(defs, input.event);
  defs = topUpStrength(defs);
  const weekday = parseISO(input.date).getDay();
  const def = defs.find((item) => item.weekday === weekday) ?? defs[0];
  const equipment = [...input.equipment];
  const realized = def.blocks.map((block, index) => realizeExercise(block, index, input.date, equipment, def.rounds, def.style));
  const tuned = realized.map((exercise) => tuneForPhase(exercise, phase));
  const exercises = linkSupersets(tuned);
  const daysOut = input.event ? diffDays(input.date, input.event.date) : null;
  const showBanner = Boolean(input.event && phase && (phase !== 'after' || (daysOut != null && daysOut >= -14)));
  const draft: Omit<DayPlan, 'planKey'> = {
    date: input.date,
    weekday,
    title: def.title,
    focus: def.focus,
    summary: def.summary,
    guidance: def.guidance,
    style: def.style,
    rounds: def.style === 'rounds' ? def.rounds : 1,
    optionalRest: def.optionalRest,
    rest: def.rest,
    exercises,
    phase,
    phaseNote: input.event && phase ? phaseNote(phase, input.event.type) : null,
    eventId: input.event?.id ?? null,
    eventName: input.event?.name ?? null,
    eventType: input.event?.type ?? null,
    daysOut,
    showBanner,
  };
  return { ...draft, planKey: planKey(draft) };
}

export function buildWeek(anchor: string, equipment: readonly string[], event: TrainingEvent | null): DayPlan[] {
  const start = mondayOf(anchor);
  return Array.from({ length: 7 }, (_, index) => buildDayPlan({ date: addDays(start, index), equipment, event }));
}

export function strengthDayCount(days: DayPlan[]): number {
  return days.filter((item) => isStrengthFocus(item.focus)).length;
}

export function shortFocus(plan: Pick<DayPlan, 'focus' | 'title'>): string {
  switch (plan.focus) {
    case 'push':
      return 'Push';
    case 'pull':
      return 'Pull';
    case 'legs':
      return 'Legs';
    case 'strength':
      return 'Strength';
    case 'cardio':
      return 'Cardio';
    case 'hybrid':
      return 'Hybrid';
    case 'run':
      return plan.title.toLowerCase().includes('long') ? 'Long run' : 'Run';
    case 'swim':
      return 'Swim';
    case 'bike':
      return 'Bike';
    case 'brick':
      return 'Brick';
    case 'rest':
      return 'Rest';
    case 'race':
      return 'Race';
    default:
      return 'Train';
  }
}

export { daysOutLabel };
