import { useState } from 'react';
import { EQUIPMENT_CATALOG } from '../domain/library';
import { slug } from '../domain/ids';
import { classifyImport, parseSnapshot } from '../data/snapshot';
import { localOnlySync } from '../data/sync';
import { applyNutritionImport, replaceSnapshot, resetNutrition, withCustomEquipment, withEquipment, withLiftLogging, withProfile, withTheme } from '../state/updates';
import { useStore } from '../state/Store';
import { equipmentLabel } from './format';
import { Switch } from './ui';

export function SettingsScreen() {
  const { snapshot, update, back, loadDemo, clearDemo } = useStore();
  const [raw, setRaw] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmNutrition, setConfirmNutrition] = useState(false);
  const [gear, setGear] = useState('');
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const profile = snapshot.profile;

  const owned = new Set(snapshot.settings.equipment);
  const catalogIds = new Set(EQUIPMENT_CATALOG.map((item) => item.id));
  const custom = snapshot.customEquipment.filter((item) => !catalogIds.has(item.id));

  function toggleEquipment(id: string) {
    const next = owned.has(id) ? snapshot.settings.equipment.filter((item) => item !== id) : [...snapshot.settings.equipment, id];
    update((state) => withEquipment(state, next));
  }

  return (
    <div className="screen">
      <button type="button" className="btn ghost" onClick={back}>
        Back
      </button>
      <h1>Settings</h1>
      <section className="card demo-card">
        <h2>Preview demo</h2>
        <p>
          Load sample sessions, meals, weigh-ins, and a HYROX date so you can look around before anything is live. Demo data replaces only what is on screen. Your real logs are set aside and come back when you clear the demo. The two are never combined.
        </p>
        {snapshot.demo ? <p className="banner">Demo data is showing. Edits here stay in the preview.</p> : <p className="note">Real data is showing.</p>}
        <button
          type="button"
          className="btn primary"
          disabled={snapshot.demo}
          onClick={() => {
            if (snapshot.demo) return;
            if (!confirmDemo) {
              setConfirmDemo(true);
              setConfirmClearDemo(false);
              return;
            }
            loadDemo();
            setConfirmDemo(false);
            setMessage('Demo data is on. Your real logs are parked on this phone.');
          }}
        >
          {snapshot.demo ? 'Demo data is loaded' : confirmDemo ? 'Replace the screen with demo data' : 'Load demo data'}
        </button>
        <button
          type="button"
          className="btn ghost"
          disabled={!snapshot.demo && !confirmClearDemo}
          onClick={() => {
            if (!snapshot.demo) return;
            if (!confirmClearDemo) {
              setConfirmClearDemo(true);
              setConfirmDemo(false);
              return;
            }
            clearDemo();
            setConfirmClearDemo(false);
            setMessage('Demo cleared. Your real logs are back.');
          }}
        >
          {confirmClearDemo ? 'Restore my real logs' : 'Clear demo data'}
        </button>
      </section>
      <section className="card">
        <h2>Lift logging</h2>
        <Switch
          checked={snapshot.settings.liftLogging}
          label={snapshot.settings.liftLogging ? 'Logging on' : 'Logging off'}
          detail="Off: mark the session complete. On: log sets, see last time, and get a simple overload nudge — reps first, then weight."
          onChange={(value) => update((state) => withLiftLogging(state, value))}
        />
      </section>
      <section className="card">
        <h2>Equipment</h2>
        <p>Exercises and swaps follow this list. Bodyweight and outdoor running stay available.</p>
        <div className="stack">
          {EQUIPMENT_CATALOG.map((item) => (
            <Switch key={item.id} checked={owned.has(item.id)} label={item.label} onChange={() => toggleEquipment(item.id)} />
          ))}
          {custom.map((item) => (
            <Switch key={item.id} checked={owned.has(item.id)} label={item.label} onChange={() => toggleEquipment(item.id)} />
          ))}
        </div>
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            const label = gear.trim();
            if (!label) return;
            const id = slug(label);
            const exists = catalogIds.has(id) || snapshot.customEquipment.some((item) => item.id === id);
            update((state) => {
              const withCustom = exists ? state : withCustomEquipment(state, [...state.customEquipment, { id, label }]);
              return withEquipment(withCustom, withCustom.settings.equipment.includes(id) ? withCustom.settings.equipment : [...withCustom.settings.equipment, id]);
            });
            setGear('');
          }}
        >
          <label className="field">
            <span>Add equipment</span>
            <input value={gear} placeholder="Pull-up bar" onChange={(event) => setGear(event.target.value)} />
          </label>
          <button type="submit" className="btn ghost">
            Add
          </button>
        </form>
        <p className="note">Owned now: {snapshot.settings.equipment.map((id) => equipmentLabel(id, snapshot.customEquipment)).join(', ') || 'bodyweight only'}.</p>
      </section>
      <section className="card">
        <h2>Appearance</h2>
        <div className="chips">
          {(['system', 'dark', 'light'] as const).map((theme) => (
            <button key={theme} type="button" className={snapshot.settings.theme === theme ? 'chip on' : 'chip'} onClick={() => update((state) => withTheme(state, theme))}>
              {theme}
            </button>
          ))}
        </div>
      </section>
      <section className="card">
        <h2>About you</h2>
        <label className="field">
          <span>Name</span>
          <input value={profile.name} onChange={(event) => update((state) => withProfile(state, { ...state.profile, name: event.target.value }))} />
        </label>
        <label className="field">
          <span>Age</span>
          <input
            inputMode="numeric"
            value={profile.age}
            onChange={(event) => {
              const age = Number(event.target.value);
              if (Number.isFinite(age) && age > 0 && age < 120) update((state) => withProfile(state, { ...state.profile, age }));
            }}
          />
        </label>
        <label className="field">
          <span>Height</span>
          <input value={profile.height} onChange={(event) => update((state) => withProfile(state, { ...state.profile, height: event.target.value }))} />
        </label>
        <label className="field">
          <span>Location</span>
          <input value={profile.location} onChange={(event) => update((state) => withProfile(state, { ...state.profile, location: event.target.value }))} />
        </label>
        <label className="field">
          <span>Notes</span>
          <textarea rows={4} value={profile.about} onChange={(event) => update((state) => withProfile(state, { ...state.profile, about: event.target.value }))} />
        </label>
      </section>
      <section className="card">
        <h2>On this phone</h2>
        <p>
          Training, meals, weigh-ins, and recovery stay in this browser ({localOnlySync.label}). Sync is not set up. Export a backup before you change phones.
        </p>
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `hybrid-training-backup-${snapshot.updatedAt.slice(0, 10) || 'today'}.json`;
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          Export backup
        </button>
        <label className="file-btn">
          Choose a backup file
          <input
            type="file"
            accept="application/json,.json"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setRaw(await file.text());
              setConfirmReplace(false);
            }}
          />
        </label>
        <label className="field">
          <span>Or paste JSON</span>
          <textarea rows={6} value={raw} spellCheck={false} onChange={(event) => setRaw(event.target.value)} />
        </label>
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            let parsed: unknown;
            try {
              parsed = JSON.parse(raw);
            } catch {
              setMessage('That text isn’t valid JSON.');
              return;
            }
            const kind = classifyImport(parsed);
            if (kind === 'nutrition') {
              let note = '';
              update((state) => {
                const applied = applyNutritionImport(state, parsed);
                note = applied.result.ok ? `Updated nutrition: ${applied.result.updated.join(', ')}.` : applied.result.error;
                return applied.snapshot;
              });
              setMessage(note);
              return;
            }
            const backup = parseSnapshot(parsed);
            if (!backup) {
              setMessage('That file isn’t a Hybrid Training backup.');
              return;
            }
            if (!confirmReplace) {
              setConfirmReplace(true);
              setMessage(`This backup has ${backup.sessions.length} sessions, ${backup.weighIns.length} weigh-ins, and ${backup.foodLog.length} food entries. Tap again to replace everything on this phone.`);
              return;
            }
            update(() => replaceSnapshot(backup));
            setConfirmReplace(false);
            setRaw('');
            setMessage('Backup restored on this phone.');
          }}
        >
          {confirmReplace ? 'Replace data on this phone' : 'Import'}
        </button>
        {message ? <p className="note">{message}</p> : null}
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            if (!confirmNutrition) {
              setConfirmNutrition(true);
              return;
            }
            update(resetNutrition);
            setConfirmNutrition(false);
            setMessage('Nutrition plan reset to the starter version. Training logs were left alone.');
          }}
        >
          {confirmNutrition ? 'Confirm nutrition reset' : 'Reset nutrition only'}
        </button>
      </section>
      <section className="card">
        <h2>Add to your home screen</h2>
        <p>iPhone: open this site in Safari, tap Share, then Add to Home Screen.</p>
        <p>Android: open it in Chrome, tap the menu, then Install app or Add to Home screen.</p>
        <p>After that it opens full screen and keeps working offline.</p>
      </section>
    </div>
  );
}
