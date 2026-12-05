import { useState } from 'react';
import { addDays, formatDay, todayISO } from '../domain/dates';
import { fuelingNote, proteinSum } from '../domain/nutrition';
import { classifyImport } from '../data/snapshot';
import { planFor } from '../state/sessions';
import { addFood, addQuickFood, applyNutritionImport, deleteFood, deleteQuickFood, resetNutrition, setChecks, setProteinTarget, updateFoodTime } from '../state/updates';
import { useStore } from '../state/Store';
import { nowTime } from '../domain/dates';
import { ProteinGauge } from './ProteinGauge';
import { QuickLog } from './QuickLog';

const SCHEMA = `{
  "proteinTargetG": 125,
  "mealWindows": [
    { "id": "lunch", "label": "Lunch", "time": "1:30–2:30", "guidance": "Rice capped at 1 cup. Extra vegetables." }
  ],
  "quickFoods": [
    { "id": "smoothie", "name": "Smoothie", "proteinG": 45, "detail": "Greek yogurt, berries, spinach, whey, milk", "group": "meal" }
  ],
  "rules": {
    "good": ["Fat, fiber, and protein together"],
    "limit": ["Late-night eating"],
    "notes": ["Treats are fine in moderation, just not late at night."]
  }
}`;

export function NutritionScreen() {
  const { snapshot, update } = useStore();
  const [date, setDate] = useState(todayISO());
  const [raw, setRaw] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [customName, setCustomName] = useState('');
  const [customProtein, setCustomProtein] = useState('20');
  const [confirmReset, setConfirmReset] = useState(false);
  const today = todayISO();
  const entries = snapshot.foodLog.filter((entry) => entry.date === date).sort((a, b) => a.time.localeCompare(b.time));
  const total = proteinSum(entries);
  const target = snapshot.nutrition.proteinTargetG;
  const checks = snapshot.checks.find((item) => item.date === date) ?? { date, fruitVeg: false, proteinEach: false, stoppedEarly: false };
  const plan = planFor(snapshot, today);
  const fueling = fuelingNote(plan.phase, Boolean(snapshot.settings.activeEventId) && plan.phase !== 'after');
  const groups = [
    ['meal', 'Meals'],
    ['snack', 'Snacks'],
    ['drink', 'Drinks'],
  ] as const;

  return (
    <div className="screen food-screen">
      <div className="food-split">
      <div className="food-col">
      <div className="pager">
        <button type="button" className="btn ghost" aria-label="Previous day" onClick={() => setDate((value) => addDays(value, -1))}>
          ‹
        </button>
        <h1>{formatDay(date)}</h1>
        <button type="button" className="btn ghost" aria-label="Next day" disabled={date >= today} onClick={() => setDate((value) => addDays(value, 1))}>
          ›
        </button>
      </div>
      <ProteinGauge grams={total} target={target} />
      <label className="field inline">
        <span>Daily protein target</span>
        <Numberish value={target} onChange={(value) => update((state) => setProteinTarget(state, value))} />
      </label>
      <div className="stack">
        <Check label="Fruit and veg at meals" checked={checks.fruitVeg} onChange={(fruitVeg) => update((state) => setChecks(state, date, { fruitVeg }))} />
        <Check label="Protein at every meal and snack" checked={checks.proteinEach} onChange={(proteinEach) => update((state) => setChecks(state, date, { proteinEach }))} />
        <Check label="Stopped eating early" checked={checks.stoppedEarly} onChange={(stoppedEarly) => update((state) => setChecks(state, date, { stoppedEarly }))} />
      </div>
      {fueling ? (
        <section className="card">
          <h2>Workout fueling</h2>
          <p>{fueling}</p>
        </section>
      ) : null}
      <section>
        <h2>Quick add</h2>
        {groups.map(([group, label]) => {
          const foods = snapshot.nutrition.quickFoods.filter((food) => (food.group ?? 'meal') === group);
          if (foods.length === 0) return null;
          return (
            <div key={group}>
              <h3>{label}</h3>
              <div className="stack">
                {foods.map((food) => (
                  <div key={food.id} className="food-row">
                    <button
                      type="button"
                      className="food-add"
                      onClick={() =>
                        update((state) =>
                          addFood(state, { date, time: nowTime(), name: food.name, proteinG: food.proteinG }),
                        )
                      }
                    >
                      <span>
                        <strong>{food.name}</strong>
                        <small>{food.detail}</small>
                      </span>
                      <span className="grams">{food.proteinG} g</span>
                    </button>
                    <button type="button" className="btn ghost" aria-label={`Remove ${food.name} from quick add`} onClick={() => update((state) => deleteQuickFood(state, food.id))}>
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            const protein = Number(customProtein);
            if (!customName.trim() || !Number.isFinite(protein) || protein < 0 || protein > 200) {
              setMessage('Give the food a name and a protein amount from 0 to 200.');
              return;
            }
            update((state) => addQuickFood(state, customName, Math.round(protein)));
            setCustomName('');
            setMessage('Added to quick add.');
          }}
        >
          <h3>Add a food</h3>
          <label className="field">
            <span>Name</span>
            <input value={customName} onChange={(event) => setCustomName(event.target.value)} />
          </label>
          <label className="field">
            <span>Protein (g)</span>
            <input inputMode="numeric" value={customProtein} onChange={(event) => setCustomProtein(event.target.value)} />
          </label>
          <button type="submit" className="btn ghost">
            Save food
          </button>
        </form>
      </section>
      <QuickLog date={date} />
      </div>
      <div className="food-col">
      <section>
        <h2>Log</h2>
        {entries.length === 0 ? <p className="note">Nothing logged yet. Tap a food to add it with the current time.</p> : null}
        <ul className="log">
          {entries.map((entry) => (
            <li key={entry.id}>
              <label>
                <span className="sr">Time for {entry.name}</span>
                <input type="time" value={entry.time} onChange={(event) => update((state) => updateFoodTime(state, entry.id, event.target.value))} />
              </label>
              <span>
                <strong>{entry.name}</strong>
                <small>
                  {mealName(entry.mealSlot)}
                  {entry.proteinG} g
                </small>
              </span>
              <button type="button" className="btn ghost" aria-label={`Delete ${entry.name}`} onClick={() => update((state) => deleteFood(state, entry.id))}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2>Meal windows</h2>
        <ul className="windows">
          {snapshot.nutrition.mealWindows.map((window) => (
            <li key={window.id}>
              <div className="window-head">
                <strong>{window.label}</strong>
                <span className="muted">{window.time}</span>
              </div>
              <p>{window.guidance}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="card rules">
        <h2>Food rules</h2>
        <h3>Good</h3>
        <ul>
          {snapshot.nutrition.rules.good.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <h3>Limit</h3>
        <ul>
          {snapshot.nutrition.rules.limit.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {snapshot.nutrition.rules.notes.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </section>
      <section className="card">
        <h2>Import nutrition JSON</h2>
        <p>Paste JSON from a nutrition assistant. Include only the parts you want to replace. Omitted parts stay as they are. A full app backup belongs in Settings.</p>
        <pre className="schema">{SCHEMA}</pre>
        <label className="field">
          <span>JSON</span>
          <textarea rows={8} value={raw} spellCheck={false} onChange={(event) => setRaw(event.target.value)} />
        </label>
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            let parsed: unknown;
            try {
              parsed = JSON.parse(raw);
            } catch {
              setMessage('That text isn’t valid JSON.');
              return;
            }
            if (classifyImport(parsed) === 'backup') {
              setMessage('This is a full backup. Import it in Settings so it doesn’t get mixed into meals.');
              return;
            }
            let note = '';
            update((state) => {
              const applied = applyNutritionImport(state, parsed);
              note = applied.result.ok ? `Updated ${applied.result.updated.join(', ')}.` : applied.result.error;
              return applied.snapshot;
            });
            setMessage(note);
            if (note.startsWith('Updated')) setRaw('');
          }}
        >
          Import
        </button>
        {message ? <p className="note">{message}</p> : null}
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            if (!confirmReset) {
              setConfirmReset(true);
              return;
            }
            update(resetNutrition);
            setConfirmReset(false);
            setMessage('Nutrition plan reset to the starter version.');
          }}
        >
          {confirmReset ? 'Confirm reset' : 'Reset to starter plan'}
        </button>
      </section>
      </div>
      </div>
    </div>
  );
}

function mealName(slot?: string): string {
  if (slot === 'breakfast') return 'Breakfast · ';
  if (slot === 'lunch') return 'Lunch · ';
  if (slot === 'dinner') return 'Dinner · ';
  if (slot === 'snack-am' || slot === 'snack-pm') return 'Snack · ';
  return '';
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <button type="button" className={checked ? 'check-row on' : 'check-row'} aria-pressed={checked} onClick={() => onChange(!checked)}>
      <span className="box" aria-hidden="true">
        {checked ? '✓' : ''}
      </span>
      <span>{label}</span>
    </button>
  );
}

function Numberish({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <div className="stepper">
      <button type="button" aria-label="Decrease protein target" onClick={() => onChange(Math.max(0, value - 5))}>
        −5
      </button>
      <label className="stepper-field">
        <span className="sr">Protein target grams</span>
        <input
          inputMode="numeric"
          value={value}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (Number.isFinite(next) && next >= 0 && next <= 400) onChange(Math.round(next));
          }}
        />
        <span className="suffix">g</span>
      </label>
      <button type="button" aria-label="Increase protein target" onClick={() => onChange(Math.min(400, value + 5))}>
        +5
      </button>
    </div>
  );
}
