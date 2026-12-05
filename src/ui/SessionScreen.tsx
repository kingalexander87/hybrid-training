import { useEffect, useMemo, useState } from 'react';
import { formatLong } from '../domain/dates';
import { equipmentFits, MOVEMENTS } from '../domain/library';
import { lastForIndex, lastLift } from '../domain/overload';
import type { SessionExercise, SessionRecord, SwapOption } from '../domain/types';
import {
  addCustomExercise,
  addMovement,
  addRound,
  applySwap,
  completedRounds,
  ensureSession,
  finishRound,
  mapSession,
} from '../state/sessions';
import { clearDay, completeSession, reopenSession } from '../state/updates';
import { useStore } from '../state/Store';
import { prescription } from './format';
import { NumberStepper, Sheet } from './ui';

export function SessionScreen({ date }: { date: string }) {
  const { snapshot, update, back } = useStore();
  const logging = snapshot.settings.liftLogging;
  const [swapId, setSwapId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState('');
  const [removeId, setRemoveId] = useState<string | null>(null);

  useEffect(() => {
    update((current) => ensureSession(current, date).snapshot);
  }, [date, snapshot.settings.equipment, snapshot.settings.activeEventId, snapshot.settings.liftLogging, update]);

  const session = snapshot.sessions.find((item) => item.date === date);
  const history = useMemo(() => snapshot.sessions.filter((item) => item.date !== date && item.completed), [snapshot.sessions, date]);

  if (!session) {
    return (
      <div className="screen">
        <button type="button" className="btn ghost" onClick={back}>
          Back
        </button>
        <p>Getting today’s session ready.</p>
      </div>
    );
  }

  const patch = (fn: (current: SessionRecord) => SessionRecord) => update((state) => mapSession(state, date, fn));
  const roundsDone = completedRounds(session);
  const swapExercise = session.exercises.find((exercise) => exercise.id === swapId) ?? null;

  return (
    <div className="screen session-screen">
      <header className="session-top">
        <button type="button" className="btn ghost" onClick={back}>
          Back
        </button>
        <p className="kicker">{formatLong(date)}</p>
      </header>
      <h1>{session.title}</h1>
      <p className="lede">{session.summary}</p>
      {session.guidance ? <p className="guidance">{session.guidance}</p> : null}
      {!logging ? (
        <p className="note">Lift logging is off, so this session is one check when you’re done. Turn it on in Settings to record weight and reps.</p>
      ) : null}
      {session.style === 'rounds' ? (
        <div className="rounds">
          <p className="pill">
            {roundsDone >= session.rounds ? `All ${session.rounds} rounds` : `Round ${roundsDone + 1} of ${session.rounds}`}
          </p>
          <div className="chips">
            {session.exercises[0]?.sets.map((set, index) => (
              <button
                key={set.id}
                type="button"
                className={index < roundsDone ? 'chip done' : 'chip'}
                onClick={() => {
                  if (index === roundsDone) patch(finishRound);
                }}
              >
                Round {index + 1}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="stack">
        {session.exercises.map((exercise) => (
          <ExerciseCard
            key={exercise.id}
            exercise={exercise}
            logging={logging}
            rounds={session.style === 'rounds'}
            history={history}
            date={date}
            armed={removeId === exercise.id}
            onArm={() => setRemoveId(exercise.id)}
            onRemove={() => {
              patch((current) => ({ ...current, exercises: current.exercises.filter((item) => item.id !== exercise.id) }));
              setRemoveId(null);
            }}
            onSwap={() => setSwapId(exercise.id)}
            onChange={(next) => patch((current) => ({ ...current, exercises: current.exercises.map((item) => (item.id === next.id ? next : item)) }))}
          />
        ))}
      </div>
      <div className="actions">
        {session.style === 'rounds' && logging && roundsDone < session.rounds ? (
          <button type="button" className="btn primary" onClick={() => patch(finishRound)}>
            Finish round {roundsDone + 1}
          </button>
        ) : null}
        <button type="button" className="btn ghost" onClick={() => setAdding(true)}>
          Add exercise
        </button>
        {session.style === 'rounds' ? (
          <button type="button" className="btn ghost" onClick={() => patch(addRound)}>
            Add a round
          </button>
        ) : null}
      </div>
      <label className="field">
        <span>Session note</span>
        <textarea value={session.notes} rows={3} onChange={(event) => patch((current) => ({ ...current, notes: event.target.value }))} />
      </label>
      <div className="finish-bar">
        {session.completed ? (
          <>
            <p className="done-flag">Marked complete.</p>
            <button type="button" className="btn ghost" onClick={() => update((state) => reopenSession(state, date))}>
              Undo complete
            </button>
          </>
        ) : (
          <button type="button" className="btn primary" onClick={() => update((state) => completeSession(state, date))}>
            Mark complete
          </button>
        )}
        {session.restedInstead ? (
          <button type="button" className="btn ghost" onClick={() => update((state) => clearDay(state, date))}>
            Undo rest
          </button>
        ) : null}
      </div>
      {swapExercise ? (
        <Sheet title="Swap exercise" onClose={() => setSwapId(null)}>
          <SwapList
            exercise={swapExercise}
            equipment={snapshot.settings.equipment}
            onPick={(option) => {
              patch((current) => ({
                ...current,
                exercises: current.exercises.map((item) => (item.id === swapExercise.id ? applySwap(item, option) : item)),
              }));
              setSwapId(null);
            }}
          />
        </Sheet>
      ) : null}
      {adding ? (
        <Sheet title="Add exercise" onClose={() => setAdding(false)}>
          <div className="stack">
            {MOVEMENTS.filter((movement) => equipmentFits(movement.requires, snapshot.settings.equipment)).map((movement) => (
              <button
                key={movement.id}
                type="button"
                className="list-btn"
                onClick={() => {
                  patch((current) => addMovement(current, movement.id));
                  setAdding(false);
                }}
              >
                <span>{movement.name}</span>
                <span className="muted">{movement.repLabel}</span>
              </button>
            ))}
            <form
              className="inline-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!custom.trim()) return;
                patch((current) => addCustomExercise(current, custom));
                setCustom('');
                setAdding(false);
              }}
            >
              <label className="field">
                <span>Custom name</span>
                <input value={custom} onChange={(event) => setCustom(event.target.value)} />
              </label>
              <button type="submit" className="btn primary">
                Add custom
              </button>
            </form>
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}

function ExerciseCard({
  exercise,
  logging,
  rounds,
  history,
  date,
  armed,
  onArm,
  onRemove,
  onSwap,
  onChange,
}: {
  exercise: SessionExercise;
  logging: boolean;
  rounds: boolean;
  history: SessionRecord[];
  date: string;
  armed: boolean;
  onArm: () => void;
  onRemove: () => void;
  onSwap: () => void;
  onChange: (exercise: SessionExercise) => void;
}) {
  const last = logging ? lastLift(toHistory(history), exercise.name, date) : null;
  const [openNote, setOpenNote] = useState(false);
  const updateSet = (setId: string, patch: Partial<SessionExercise['sets'][number]>) => {
    onChange({
      ...exercise,
      sets: exercise.sets.map((set) => (set.id === setId ? { ...set, ...patch, touched: true } : set)),
    });
  };
  return (
    <article className="card">
      <header className="ex-head">
        <h2>{exercise.name}</h2>
        {exercise.swappedFrom ? <p className="swapped">Instead of {exercise.swappedFrom}</p> : null}
        <p className="presc">{rounds ? exercise.repLabel : prescription(exercise)}</p>
        {exercise.coaching ? <p className="note">{exercise.coaching}</p> : null}
        {exercise.unavailable ? <p className="note">Needs equipment that isn’t on your list.</p> : null}
        {logging && last ? (
          <p className="cue">
            Last time: {last.summary}. {last.cue}
          </p>
        ) : null}
        {logging && !last && exercise.kind === 'lift' && exercise.rir ? (
          <p className="cue">No numbers yet. Pick a weight that leaves 1–2 reps in reserve.</p>
        ) : null}
      </header>
      {logging && !rounds
        ? exercise.sets.map((set, index) => {
            const sample = lastForIndex(last, index);
            const done = () => {
              const nextDone = !set.done;
              updateSet(set.id, {
                done: nextDone,
                weightLb: nextDone ? (set.weightLb ?? sample?.weightLb ?? null) : set.weightLb,
                reps: nextDone ? (set.reps ?? sample?.reps ?? null) : set.reps,
              });
              if (nextDone && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(12);
            };
            if (exercise.kind === 'cardio') {
              return (
                <div className="set" key={set.id}>
                  <div className="chips">
                    {[20, 30, 40, 45, 60].map((minutes) => (
                      <button key={minutes} type="button" className={set.minutes === minutes ? 'chip on' : 'chip'} onClick={() => updateSet(set.id, { minutes })}>
                        {minutes}
                      </button>
                    ))}
                  </div>
                  <NumberStepper label="Minutes" suffix="min" integer step={5} value={set.minutes} onChange={(minutes) => updateSet(set.id, { minutes })} />
                  <button type="button" className={set.done ? 'check on' : 'check'} aria-label={set.done ? 'Mark not done' : 'Mark done'} onClick={done}>
                    ✓
                  </button>
                </div>
              );
            }
            return (
              <div className="set" key={set.id}>
                <p className="set-label">Set {index + 1}</p>
                {exercise.weightStep > 0 ? (
                  <NumberStepper
                    label={`Set ${index + 1} weight`}
                    suffix="lb"
                    step={exercise.weightStep}
                    value={set.weightLb}
                    onChange={(weightLb) => updateSet(set.id, { weightLb })}
                  />
                ) : null}
                <NumberStepper label={`Set ${index + 1} reps`} integer step={1} value={set.reps} onChange={(reps) => updateSet(set.id, { reps })} />
                <button type="button" className={set.done ? 'check on' : 'check'} aria-label={set.done ? 'Mark set not done' : 'Mark set done'} onClick={done}>
                  ✓
                </button>
              </div>
            );
          })
        : null}
      {logging && rounds && exercise.weightStep > 0 ? (
        <NumberStepper
          label={`${exercise.name} weight`}
          suffix="lb"
          step={exercise.weightStep}
          value={openSet(exercise)?.weightLb ?? null}
          onChange={(weightLb) => onChange({ ...exercise, sets: exercise.sets.map((set) => (!set.done ? { ...set, weightLb } : set)) })}
        />
      ) : null}
      {logging && rounds && exercise.kind !== 'cardio' && exercise.kind !== 'carry' ? (
        <NumberStepper
          label={`${exercise.name} reps`}
          integer
          step={1}
          value={openSet(exercise)?.reps ?? null}
          onChange={(reps) => onChange({ ...exercise, sets: exercise.sets.map((set) => (!set.done ? { ...set, reps } : set)) })}
        />
      ) : null}
      <div className="ex-actions">
        <button type="button" className="btn ghost" onClick={onSwap}>
          Swap
        </button>
        <button type="button" className="btn ghost" onClick={() => setOpenNote((value) => !value)}>
          Note
        </button>
        {logging && !rounds ? (
          <button type="button" className="btn ghost" onClick={() => onChange({ ...exercise, sets: [...exercise.sets, emptySet()] })}>
            Add set
          </button>
        ) : null}
        <button type="button" className="btn ghost danger" onClick={armed ? onRemove : onArm}>
          {armed ? 'Confirm remove' : 'Remove'}
        </button>
      </div>
      {openNote ? (
        <label className="field">
          <span>Note</span>
          <textarea rows={2} value={exercise.notes} onChange={(event) => onChange({ ...exercise, notes: event.target.value })} />
        </label>
      ) : null}
    </article>
  );
}

function openSet(exercise: SessionExercise) {
  return exercise.sets.find((set) => !set.done) ?? exercise.sets[exercise.sets.length - 1];
}

function emptySet() {
  return { id: crypto.randomUUID(), reps: null, weightLb: null, minutes: null, done: false, touched: false };
}

function toHistory(sessions: SessionRecord[]) {
  return sessions.map((session) => ({
    date: session.date,
    completed: session.completed,
    exercises: session.exercises.map((exercise) => ({
      name: exercise.name,
      repHigh: exercise.repHigh,
      weightStep: exercise.weightStep,
      sets: exercise.sets.map((set) => ({ reps: set.reps, weightLb: set.weightLb, done: set.done })),
    })),
  }));
}

function SwapList({
  exercise,
  equipment,
  onPick,
}: {
  exercise: SessionExercise;
  equipment: string[];
  onPick: (option: SwapOption) => void;
}) {
  const suggested = exercise.alternatives.filter((option) => option.name !== exercise.name && equipmentFits(option.requires, equipment));
  const suggestedNames = new Set(suggested.map((option) => option.name));
  return (
    <div className="stack">
      {suggested.length === 0 ? <p className="note">No direct swap fits your equipment. Pick another movement below.</p> : null}
      {suggested.map((option) => (
        <button key={option.name} type="button" className="list-btn" onClick={() => onPick(option)}>
          <span>{option.name}</span>
          <span className="muted">{option.repLabel}</span>
        </button>
      ))}
      <h3>Other movements</h3>
      {MOVEMENTS.filter((movement) => movement.name !== exercise.name && !suggestedNames.has(movement.name) && equipmentFits(movement.requires, equipment)).map((movement) => (
        <button
          key={movement.id}
          type="button"
          className="list-btn"
          onClick={() =>
            onPick({
              name: movement.name,
              requires: movement.requires,
              kind: movement.kind,
              repLabel: movement.repLabel,
              weightStep: movement.weightStep,
              repLow: movement.repLow,
              repHigh: movement.repHigh,
              rir: movement.rir,
            })
          }
        >
          <span>{movement.name}</span>
          <span className="muted">{movement.repLabel}</span>
        </button>
      ))}
    </div>
  );
}
