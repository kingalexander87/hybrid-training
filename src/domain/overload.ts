export interface LoggedSet {
  reps: number | null;
  weightLb: number | null;
  done: boolean;
}

export interface OverloadCue {
  summary: string;
  cue: string;
}

export function overloadCue(
  sets: LoggedSet[],
  range: { repLow?: number; repHigh: number; step: number; lastSetToFailure?: boolean },
): OverloadCue | null {
  const done = sets.filter((set) => set.done && set.reps != null);
  if (done.length === 0) return null;
  const judged = range.lastSetToFailure && done.length > 1 ? done.slice(0, -1) : done;
  const reps = judged.map((set) => set.reps as number);
  const weights = judged.map((set) => set.weightLb);
  const uniform = weights.every((weight) => weight != null && weight === weights[0]);
  const weight = uniform ? weights[0] : null;
  const repText = done.map((set) => set.reps).join(', ');
  const summary = weight == null ? `${repText} reps` : `${weight} lb × ${repText}`;
  const low = range.repLow ?? Math.max(1, range.repHigh - 4);
  const high = range.repHigh;
  const allTop = reps.every((rep) => rep >= high);
  const minRep = Math.min(...reps);
  if (allTop && weight != null && range.step > 0) {
    return { summary, cue: `All working sets hit ${high}. Try ${weight + range.step} lb and start around ${low}.` };
  }
  if (allTop && (weight == null || range.step === 0)) {
    return { summary, cue: `All working sets hit ${high}. Hold the top of the range and keep the reps clean.` };
  }
  if (minRep < low) {
    const load = weight == null ? 'this effort' : `${weight} lb`;
    return { summary, cue: `Stay at ${load} and get every set to ${low} before you add reps.` };
  }
  if (minRep < high) {
    const load = weight == null ? 'this effort' : `${weight} lb`;
    return { summary, cue: `Stay at ${load} and add a rep on the short sets, toward ${high}.` };
  }
  return { summary, cue: weight == null ? 'Repeat this.' : `Repeat ${weight} lb.` };
}

export interface LastLift {
  date: string;
  sets: { reps: number | null; weightLb: number | null }[];
  summary: string;
  cue: string | null;
}

export interface HistoryExercise {
  name: string;
  repLow?: number;
  repHigh?: number;
  weightStep: number;
  lastSetToFailure?: boolean;
  sets: LoggedSet[];
}

export interface HistorySession {
  date: string;
  completed: boolean;
  exercises: HistoryExercise[];
}

export function lastLift(sessions: HistorySession[], name: string, beforeDate: string): LastLift | null {
  const key = name.trim().toLowerCase();
  const matches = sessions
    .filter((session) => session.completed && session.date < beforeDate)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  for (const session of matches) {
    const exercise = session.exercises.find((item) => item.name.trim().toLowerCase() === key);
    if (!exercise) continue;
    const done = exercise.sets.filter((set) => set.done && (set.reps != null || set.weightLb != null));
    if (done.length === 0) continue;
    const cue = exercise.repHigh != null
      ? overloadCue(exercise.sets, {
          repLow: exercise.repLow,
          repHigh: exercise.repHigh,
          step: exercise.weightStep,
          lastSetToFailure: exercise.lastSetToFailure,
        })
      : null;
    const summary = cue?.summary ?? done.map((set) => (set.weightLb != null ? `${set.weightLb} lb` : `${set.reps}`)).join(', ');
    return {
      date: session.date,
      sets: done.map((set) => ({ reps: set.reps, weightLb: set.weightLb })),
      summary: cue?.summary ?? summary,
      cue: cue?.cue ?? null,
    };
  }
  return null;
}

export function lastForIndex(last: LastLift | null, index: number): { reps: number | null; weightLb: number | null } | null {
  if (!last || last.sets.length === 0) return null;
  return last.sets[Math.min(index, last.sets.length - 1)] ?? null;
}
