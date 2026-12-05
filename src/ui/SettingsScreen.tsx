import { useState } from 'react';
import { EQUIPMENT_CATALOG } from '../domain/library';
import { slug } from '../domain/ids';
import { classifyImport, parseSnapshot } from '../data/snapshot';
import { localOnlySync } from '../data/sync';
import { parseFit, parseGarminCsv, parseGpx, type CardioDraft } from '../domain/cardioImport';
import { fetchStravaActivities, fetchStravaClientId, readStravaTokens, stravaAuthorizeUrl, writeStravaTokens } from '../data/strava';
import { applyNutritionImport, importCardioEntries, renameProfile, replaceSnapshot, resetNutrition, updateProfileEquipment, withCustomEquipment, withLiftLogging, withProfile, withTheme } from '../state/updates';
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
  const [editingProfileId, setEditingProfileId] = useState(snapshot.settings.activeProfileId || 'big-gym');
  const [stravaName, setStravaName] = useState(() => readStravaTokens()?.athleteName ?? '');
  const profile = snapshot.profile;
  const gym = snapshot.settings.profiles.find((item) => item.id === editingProfileId) ?? snapshot.settings.profiles[0];

  const owned = new Set(gym?.equipment ?? []);
  const catalogIds = new Set(EQUIPMENT_CATALOG.map((item) => item.id));
  const custom = snapshot.customEquipment.filter((item) => !catalogIds.has(item.id));

  function toggleEquipment(id: string) {
    if (!gym) return;
    const next = owned.has(id) ? gym.equipment.filter((item) => item !== id) : [...gym.equipment, id];
    update((state) => updateProfileEquipment(state, gym.id, next));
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
        <h2>Equipment profiles</h2>
        <p>Big gym is the commercial floor. Apartment gym is the leg press, dumbbells, bench, bike, and rower. Edit either list. The Workout screen picks which one a session uses.</p>
        <div className="chips">
          {snapshot.settings.profiles.map((item) => (
            <button key={item.id} type="button" className={item.id === gym?.id ? 'chip on' : 'chip'} onClick={() => setEditingProfileId(item.id)}>
              {item.name}
            </button>
          ))}
        </div>
        {gym ? (
          <label className="field">
            <span>Profile name</span>
            <input value={gym.name} onChange={(event) => update((state) => renameProfile(state, gym.id, event.target.value))} />
          </label>
        ) : null}
        <p>Bodyweight and outdoor running stay available in both places.</p>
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
              const current = withCustom.settings.profiles.find((item) => item.id === gym?.id);
              const list = current?.equipment ?? [];
              return updateProfileEquipment(withCustom, gym?.id ?? 'big-gym', list.includes(id) ? list : [...list, id]);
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
        <p className="note">In {gym?.name}: {(gym?.equipment ?? []).map((id) => equipmentLabel(id, snapshot.customEquipment)).join(', ') || 'bodyweight only'}.</p>
      </section>
      <section className="card">
        <h2>Appearance</h2>
        <div className="chips">
          {([
            ['light', 'Light'],
            ['dark', 'Dark'],
            ['system', 'System'],
          ] as const).map(([theme, label]) => (
            <button key={theme} type="button" className={snapshot.settings.theme === theme ? 'chip on' : 'chip'} onClick={() => update((state) => withTheme(state, theme))}>
              {label}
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
        <h2>Integrations</h2>
        <p>Garmin files stay on this phone. Strava tokens stay on this phone too. The client secret only lives on the Vercel API.</p>
        <label className="field">
          <span>API base</span>
          <input
            value={snapshot.settings.apiBase}
            placeholder="https://your-app.vercel.app"
            onChange={(event) => update((state) => ({ ...state, settings: { ...state.settings, apiBase: event.target.value.trim() }, updatedAt: new Date().toISOString() }))}
          />
        </label>
        <p className="note">Leave this as your Vercel URL. On GitHub Pages the Strava button needs it. If this install is the Vercel site, you can put that same URL here.</p>
        <label className="file-btn">
          Import Garmin CSV, GPX, or FIT
          <input
            type="file"
            accept=".csv,.gpx,.fit,text/csv,application/gpx+xml"
            multiple
            onChange={async (event) => {
              const files = [...(event.target.files ?? [])];
              const drafts: CardioDraft[] = [];
              for (const file of files) {
                if (/\.fit$/i.test(file.name)) {
                  const parsed = parseFit(await file.arrayBuffer());
                  if (parsed) drafts.push(parsed);
                } else {
                  const text = await file.text();
                  if (/\.gpx$/i.test(file.name) || text.includes('<gpx')) {
                    const parsed = parseGpx(text, file.name);
                    if (parsed) drafts.push(parsed);
                  } else drafts.push(...parseGarminCsv(text));
                }
              }
              let added = 0;
              update((state) => {
                const result = importCardioEntries(state, drafts);
                added = result.added;
                return result.snapshot;
              });
              setMessage(added ? `Added ${added} new activities. Matches were skipped.` : 'Nothing new. Those activities were already in the log.');
              event.target.value = '';
            }}
          />
        </label>
        {snapshot.settings.apiBase ? (
          <button
            type="button"
            className="btn primary"
            onClick={async () => {
              try {
                let clientId = snapshot.settings.stravaClientId;
                if (!clientId) clientId = await fetchStravaClientId(snapshot.settings.apiBase);
                if (!clientId) {
                  setMessage('The API did not return a Strava client id. Check STRAVA_CLIENT_ID on Vercel.');
                  return;
                }
                update((state) => ({ ...state, settings: { ...state.settings, stravaClientId: clientId }, updatedAt: new Date().toISOString() }));
                window.location.assign(stravaAuthorizeUrl(clientId));
              } catch (error) {
                setMessage(error instanceof Error ? error.message : 'Could not reach the Strava API.');
              }
            }}
          >
            {stravaName ? `Strava connected${stravaName ? ` · ${stravaName}` : ''}` : 'Connect Strava'}
          </button>
        ) : (
          <p className="note">Strava sync needs the Vercel API base above. The button shows up once that URL is saved.</p>
        )}
        {stravaName ? (
          <button
            type="button"
            className="btn ghost"
            onClick={async () => {
              const tokens = readStravaTokens();
              if (!tokens || !snapshot.settings.apiBase) return;
              try {
                const drafts = await fetchStravaActivities(snapshot.settings.apiBase, tokens);
                const latest = readStravaTokens();
                if (latest) writeStravaTokens({ ...latest, lastSyncAt: Math.floor(Date.now() / 1000) });
                let added = 0;
                update((state) => {
                  const result = importCardioEntries(state, drafts);
                  added = result.added;
                  return result.snapshot;
                });
                setMessage(added ? `Strava added ${added} activities.` : 'Strava is up to date.');
              } catch (error) {
                setMessage(error instanceof Error ? error.message : 'Strava sync failed.');
              }
            }}
          >
            Sync Strava now
          </button>
        ) : null}
        {readStravaTokens() ? (
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              writeStravaTokens(null);
              setStravaName('');
              setMessage('Strava disconnected on this phone. The token was removed from this device.');
            }}
          >
            Disconnect Strava
          </button>
        ) : null}
      </section>
      <section className="card">
        <h2>On this phone</h2>
        <p>
          Training, meals, weigh-ins, and recovery stay in this browser ({localOnlySync.label}). Strava tokens, if you connect, stay in this browser too. Export a backup before you change phones.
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
