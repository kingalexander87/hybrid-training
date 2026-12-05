import { useEffect, useMemo, useRef, useState } from 'react';
import { formatDay } from '../domain/dates';
import { equipmentFits, MOVEMENTS } from '../domain/library';
import { equipmentForDate } from '../domain/profiles';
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
import { INTENSITY, INTENSITY_TAGS } from '../domain/prescription';
import type { IntensityTag } from '../domain/types';
import { prescription } from './format';
import { useEditorFocus } from './editorFocus';
import { NumberStepper, Sheet } from './ui';
import { QuickLog } from './QuickLog';

export function SessionScreen({ date, showBack = true }: { date: string; showBack?: boolean }) {
  const { snapshot, update, back } = useStore();
  const logging = snapshot.settings.liftLogging;
  const [swapId, setSwapId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState('');
  const [removeId, setRemoveId] = useState<string | null>(null);

  useEffect(() => {
    update((current) => ensureSession(current, date).snapshot);
  }, [date, snapshot.settings.locationByDate, snapshot.settings.activeProfileId, snapshot.settings.profiles, snapshot.settings.activeEventId, snapshot.settings.liftLogging, update]);

  const session = snapshot.sessions.find((item) => item.date === date);
  const history = useMemo(() => snapshot.sessions.filter((item) => item.date !== date && item.completed), [snapshot.sessions, date]);
  const { activeId, setActiveId } = useEditorFocus();
  const clock = useRef({ date, at: Date.now() });
  if (clock.current.date !== date) clock.current = { date, at: Date.now() };
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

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
  const active = session.exercises.some((exercise) => exercise.id === activeId) ? activeId : (session.exercises[0]?.id ?? null);
  const elapsed = formatElapsed(now - clock.current.at);

  return (
    <div className="screen session-screen">
      <header className="session-top">
        {showBack ? (
          <button type="button" className="btn ghost" onClick={back}>
            Back
          </button>
        ) : (
          <span />
        )}
        <p className="kicker">
          {formatDay(date)} · {elapsed}
        </p>
      </header>
      <QuickLog date={date} />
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
      <div
        className="stack"
        onFocusCapture={(event) => {
          const card = event.target instanceof HTMLElement ? event.target.closest('[data-exercise]') : null;
          if (card instanceof HTMLElement && card.dataset.exercise) setActiveId(card.dataset.exercise);
        }}
      >
        {session.exercises.map((exercise) => (
          <ExerciseCard
            key={exercise.id}
            exercise={exercise}
            active={exercise.id === active}
            partners={session.exercises.filter((item) => item.id !== exercise.id).map((item) => ({ id: item.id, name: item.name }))}
            partnerName={session.exercises.find((item) => item.id === exercise.supersetWith)?.name}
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
            onChange={(next) =>
              patch((current) => ({
                ...current,
                exercises: current.exercises.map((item) => {
                  if (item.id === next.id) return next;
                  if (next.supersetWith && item.id === next.supersetWith) {
                    return { ...item, supersetWith: next.id, tags: item.tags.includes('superset') ? item.tags : [...item.tags, 'superset'] };
                  }
                  if (item.supersetWith === next.id && next.supersetWith !== item.id) {
                    return { ...item, supersetWith: undefined, tags: item.tags.filter((tag) => tag !== 'superset') };
                  }
                  return item;
                }),
              }))
            }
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
            equipment={equipmentForDate(snapshot.settings, date)}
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
            {MOVEMENTS.filter((movement) => equipmentFits(movement.requires, equipmentForDate(snapshot.settings, date))).map((movement) => (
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

function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function ExerciseCard({
  exercise,
  active,
  partners,
  partnerName,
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
  active: boolean;
  partners: { id: string; name: string }[];
  partnerName?: string;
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
  const [help, setHelp] = useState<IntensityTag | null>(null);
  const [editing, setEditing] = useState(false);
  const updateSet = (setId: string, patch: Partial<SessionExercise['sets'][number]>) => {
    onChange({
      ...exercise,
      sets: exercise.sets.map((set) => (set.id === setId ? { ...set, ...patch, touched: true } : set)),
    });
  };
  return (
    <article className={active ? 'card is-active' : 'card'} data-exercise={exercise.id}>
      <header className="ex-head">
        <h2>{exercise.name}</h2>
        {exercise.swappedFrom ? <p className="swapped">Instead of {exercise.swappedFrom}</p> : null}
        <p className="presc">{prescription(exercise)}</p>
        {partnerName ? <p className="note">Superset with {partnerName}</p> : null}
        {exercise.tags.length > 0 ? (
          <div className="chips">
            {exercise.tags.map((tag) => (
              <button key={tag} type="button" className={help === tag ? 'chip on' : 'chip'} onClick={() => setHelp(help === tag ? null : tag)}>
                {INTENSITY[tag].label}
              </button>
            ))}
          </div>
        ) : null}
        {help ? <p className="note">{INTENSITY[help].how}</p> : null}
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
        <button type="button" className="btn ghost" onClick={() => setEditing(true)}>
          Prescription
        </button>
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
      {editing ? (
        <PrescriptionEditor
          exercise={exercise}
          partners={partners}
          onClose={() => setEditing(false)}
          onSave={(next) => {
            onChange(next);
            setEditing(false);
          }}
        />
      ) : null}
    </article>
  );
}

function PrescriptionEditor({
  exercise,
  partners,
  onClose,
  onSave,
}: {
  exercise: SessionExercise;
  partners: { id: string; name: string }[];
  onClose: () => void;
  onSave: (exercise: SessionExercise) => void;
}) {
  const [sets, setSets] = useState(exercise.sets.length);
  const [repLow, setRepLow] = useState(exercise.repLow ?? 8);
  const [repHigh, setRepHigh] = useState(exercise.repHigh ?? 12);
  const [restSec, setRestSec] = useState(exercise.restSec || 90);
  const [tempo, setTempo] = useState(exercise.tempo ?? '');
  const [effort, setEffort] = useState(exercise.effort);
  const [tags, setTags] = useState<IntensityTag[]>(exercise.tags);
  const [partner, setPartner] = useState(exercise.supersetWith ?? '');
  const lift = exercise.kind !== 'cardio';
  return (
    <Sheet title="Prescription" onClose={onClose}>
      <div className="stack">
        <NumberStepper label="Sets" integer step={1} value={sets} onChange={(value) => setSets(Math.max(1, value ?? 1))} />
        {lift ? (
          <>
            <NumberStepper label="Reps from" integer step={1} value={repLow} onChange={(value) => setRepLow(Math.max(1, value ?? 1))} />
            <NumberStepper label="Reps to" integer step={1} value={repHigh} onChange={(value) => setRepHigh(Math.max(repLow, value ?? repLow))} />
          </>
        ) : null}
        <NumberStepper label="Rest seconds" integer step={15} value={restSec} onChange={(value) => setRestSec(Math.max(0, value ?? 0))} />
        <label className="field">
          <span>Tempo</span>
          <input value={tempo} placeholder="3-1-1" onChange={(event) => setTempo(event.target.value)} />
        </label>
        <label className="field">
          <span>Effort</span>
          <input value={effort} onChange={(event) => setEffort(event.target.value)} />
        </label>
        <div className="chips">
          {INTENSITY_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              className={tags.includes(tag) ? 'chip on' : 'chip'}
              onClick={() => setTags((current) => (current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag]))}
            >
              {INTENSITY[tag].label}
            </button>
          ))}
        </div>
        {tags.includes('superset') ? (
          <label className="field">
            <span>Pair with</span>
            <select value={partner} onChange={(event) => setPartner(event.target.value)}>
              <option value="">Choose a move</option>
              {partners.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            const low = Math.min(repLow, repHigh);
            const high = Math.max(repLow, repHigh);
            const suffix = /each leg/i.test(exercise.repLabel) ? ' each leg' : /each side/i.test(exercise.repLabel) ? ' each side' : '';
            const nextSets = resizeSets(exercise.sets, sets);
            onSave({
              ...exercise,
              sets: nextSets,
              repLow: lift ? low : exercise.repLow,
              repHigh: lift ? high : exercise.repHigh,
              repLabel: lift ? `${low === high ? low : `${low}–${high}`}${suffix}` : exercise.repLabel,
              restSec,
              tempo: tempo.trim() || undefined,
              effort: effort.trim(),
              tags,
              supersetWith: tags.includes('superset') && partner ? partner : undefined,
              rir: effort.includes('RIR') ? effort.replace('RIR ', '') : exercise.rir,
            });
          }}
        >
          Save prescription
        </button>
      </div>
    </Sheet>
  );
}

function resizeSets(sets: SessionExercise['sets'], count: number): SessionExercise['sets'] {
  if (count === sets.length) return sets;
  if (count < sets.length) return sets.slice(0, Math.max(1, count));
  return [...sets, ...Array.from({ length: count - sets.length }, () => emptySet())];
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
      repLow: exercise.repLow,
      repHigh: exercise.repHigh,
      weightStep: exercise.weightStep,
      lastSetToFailure: exercise.tags?.includes('failure') || (exercise.effort ?? '').toLowerCase().includes('failure'),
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
