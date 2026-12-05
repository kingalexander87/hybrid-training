import { useEffect, useRef, useState } from 'react';
import { nowTime } from '../domain/dates';
import { habitHints, parseQuickLog, type ParsedFoodItem, type QuickParse } from '../domain/quickLog';
import type { MealSlot } from '../domain/types';
import { applyQuickLog } from '../state/updates';
import { useStore } from '../state/Store';

const MEALS: { id: MealSlot; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snack-pm', label: 'Snack' },
];

interface SpeechRec {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechResult) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechResult {
  results: ArrayLike<{ 0?: { transcript: string } }>;
}

function speechCtor(): (new () => SpeechRec) | null {
  if (typeof window === 'undefined') return null;
  const host = window as Window & { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

export function QuickLog({ date, placement = 'inline' }: { date: string; placement?: 'dock' | 'inline' }) {
  const { snapshot, update } = useStore();
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<QuickParse | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [canDictate, setCanDictate] = useState(false);
  const rec = useRef<SpeechRec | null>(null);

  useEffect(() => {
    setCanDictate(speechCtor() != null);
  }, []);

  function submit() {
    const parsed = parseQuickLog(text, { customFoods: snapshot.customFoods ?? [] });
    if (parsed.kind === 'empty') return;
    setDraft(parsed);
    setNote(null);
  }

  function dictate() {
    const Ctor = speechCtor();
    if (!Ctor) return;
    if (listening && rec.current) {
      rec.current.stop();
      return;
    }
    const next = new Ctor();
    next.lang = 'en-US';
    next.interimResults = true;
    next.continuous = false;
    next.onresult = (event) => {
      let spoken = '';
      for (let index = 0; index < event.results.length; index += 1) spoken += event.results[index]?.[0]?.transcript ?? '';
      setText(spoken.trim());
    };
    next.onend = () => setListening(false);
    next.onerror = () => setListening(false);
    rec.current = next;
    setListening(true);
    next.start();
  }

  function save() {
    if (!draft || draft.kind === 'empty') return;
    update((state) => applyQuickLog(state, date, draft, nowTime()));
    setDraft(null);
    setText('');
    setNote(draft.kind === 'food' ? 'Meal saved.' : 'Workout saved.');
  }

  return (
    <div className={placement === 'dock' ? 'quick-dock' : 'quick-inline'}>
      {draft && draft.kind !== 'empty' ? (
        <section className="quick-card" aria-live="polite" aria-label="Confirm log">
          <div className="quick-card-body">
            {draft.kind === 'food' ? <FoodCard draft={draft} onChange={setDraft} /> : <WorkoutCard draft={draft} onChange={setDraft} />}
          </div>
          <button type="button" className="btn primary" onClick={save}>
            Save
          </button>
          <button type="button" className="btn ghost" onClick={() => setDraft(null)}>
            Discard
          </button>
        </section>
      ) : null}
      <form
        className="quick-bar"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input
          aria-label="Quick log"
          placeholder="Log a meal or workout"
          value={text}
          enterKeyHint="send"
          onChange={(event) => setText(event.target.value)}
        />
        {canDictate ? (
          <button type="button" className={listening ? 'btn primary icon-btn' : 'btn ghost icon-btn'} aria-label="Dictate" aria-pressed={listening} onClick={dictate}>
            Mic
          </button>
        ) : null}
        <button type="submit" className="btn primary" aria-label="Log">
          Log
        </button>
      </form>
      {note ? <p className="note quick-note">{note}</p> : null}
    </div>
  );
}

function FoodCard({ draft, onChange }: { draft: Extract<QuickParse, { kind: 'food' }>; onChange: (next: QuickParse) => void }) {
  const hints = habitHints(draft.items);
  const total = draft.items.reduce((sum, item) => sum + item.proteinG, 0);
  const meal = draft.meal === 'snack-am' ? 'snack-pm' : draft.meal;
  return (
    <>
      {draft.time ? <p className="note">At {draft.time}</p> : null}
      <div className="chips" aria-label="Meal">
        {MEALS.map((item) => (
          <button key={item.id} type="button" className={meal === item.id ? 'chip on' : 'chip'} onClick={() => onChange({ ...draft, meal: item.id })}>
            {item.label}
          </button>
        ))}
      </div>
      <ul className="quick-items">
        {draft.items.map((item, index) => (
          <li key={`${item.name}-${index}`}>
            <span>
              <strong>{item.name}</strong>
              {item.unknown ? <small className="unknown">Unknown, tap to set protein</small> : <small>{item.servingLabel}</small>}
            </span>
            <NumberEdit
              label={`Protein for ${item.name}`}
              value={item.proteinG}
              suffix="g"
              onChange={(proteinG) => onChange({ ...draft, items: replaceItem(draft.items, index, { ...item, proteinG }) })}
            />
          </li>
        ))}
      </ul>
      <p className="quick-total">
        <strong>{total}g protein</strong>
      </p>
      <p className="note">{hints.fruitVeg ? 'Fruit and veg checked. ' : ''}{hints.proteinEach ? 'Protein at this meal checked.' : 'No protein food yet.'}</p>
    </>
  );
}

function WorkoutCard({ draft, onChange }: { draft: Extract<QuickParse, { kind: 'workout' }>; onChange: (next: QuickParse) => void }) {
  return (
    <>
      <h2>{draft.title}</h2>
      {draft.lifts.length > 0 ? (
        <ul className="quick-items">
          {draft.lifts.map((lift, index) => (
            <li key={`${lift.name}-${index}`}>
              <strong>{lift.name}</strong>
              <span className="quick-sets">
                <NumberEdit label={`Sets for ${lift.name}`} value={lift.sets} onChange={(sets) => onChange({ ...draft, lifts: draft.lifts.map((item, itemIndex) => (itemIndex === index ? { ...item, sets } : item)) })} />
                <span>×</span>
                <NumberEdit label={`Reps for ${lift.name}`} value={lift.reps} onChange={(reps) => onChange({ ...draft, lifts: draft.lifts.map((item, itemIndex) => (itemIndex === index ? { ...item, reps } : item)) })} />
                <span>@</span>
                <NumberEdit
                  label={`Weight for ${lift.name}`}
                  value={lift.weightLb ?? 0}
                  suffix="lb"
                  onChange={(weightLb) => onChange({ ...draft, lifts: draft.lifts.map((item, itemIndex) => (itemIndex === index ? { ...item, weightLb } : item)) })}
                />
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {draft.cardio ? (
        <ul className="quick-items">
          <li>
            <strong>{draft.cardio.name}</strong>
            <span className="quick-sets">
              <NumberEdit
                label="Minutes"
                value={Math.round(draft.cardio.durationSec / 60)}
                suffix="min"
                onChange={(minutes) => onChange({ ...draft, cardio: draft.cardio ? { ...draft.cardio, durationSec: minutes * 60 } : null })}
              />
              <NumberEdit
                label="Miles"
                value={draft.cardio.distanceM == null ? 0 : Math.round((draft.cardio.distanceM / 1609.344) * 100) / 100}
                suffix="mi"
                onChange={(miles) => onChange({ ...draft, cardio: draft.cardio ? { ...draft.cardio, distanceM: miles > 0 ? miles * 1609.344 : null } : null })}
              />
            </span>
          </li>
        </ul>
      ) : null}
    </>
  );
}

function NumberEdit({ label, value, suffix, onChange }: { label: string; value: number; suffix?: string; onChange: (value: number) => void }) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState(String(value));
  if (!open) {
    return (
      <button type="button" className="quick-num" aria-label={label} onClick={() => { setRaw(String(value)); setOpen(true); }}>
        {value}
        {suffix ? <small>{suffix}</small> : null}
      </button>
    );
  }
  return (
    <input
      aria-label={label}
      className="quick-num-input"
      inputMode="decimal"
      value={raw}
      autoFocus
      onChange={(event) => setRaw(event.target.value)}
      onBlur={() => {
        const next = Number(raw);
        if (Number.isFinite(next) && next >= 0) onChange(Math.round(next * 100) / 100);
        setOpen(false);
      }}
    />
  );
}

function replaceItem(items: ParsedFoodItem[], index: number, item: ParsedFoodItem): ParsedFoodItem[] {
  return items.map((current, itemIndex) => (itemIndex === index ? item : current));
}
