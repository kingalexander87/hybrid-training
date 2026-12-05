import { useState } from 'react';
import { addDays, formatClock, formatDay, mondayOf, nowTime } from '../domain/dates';
import type { LoggedSession, SessionRecord } from '../domain/types';
import { addLoggedSession, movePlannedWorkout, removeLoggedSession } from '../state/updates';
import { useStore } from '../state/Store';
import { Sheet } from './ui';

const PICKS: { title: string; kind: LoggedSession['kind']; duration: number }[] = [
  { title: 'Body Pump', kind: 'class', duration: 55 },
  { title: 'Body Combat', kind: 'class', duration: 55 },
  { title: 'RPM', kind: 'class', duration: 45 },
  { title: 'HIIT / HYROX', kind: 'class', duration: 60 },
  { title: 'Yoga', kind: 'class', duration: 60 },
  { title: 'Pilates', kind: 'class', duration: 45 },
  { title: 'Spin', kind: 'class', duration: 45 },
  { title: 'Gym session', kind: 'gym', duration: 60 },
];

export function LoggedDay({ date, planTitle, session }: { date: string; planTitle: string; session?: SessionRecord }) {
  const { update } = useStore();
  const [mode, setMode] = useState<'else' | 'add' | 'move' | null>(null);
  const [pick, setPick] = useState(PICKS[0]?.title ?? 'Body Pump');
  const [minutes, setMinutes] = useState(55);
  const logged = session?.loggedSessions ?? [];
  const skipped = session?.planOutcome === 'skipped';
  const monday = mondayOf(date);
  const days = Array.from({ length: 7 }, (_, index) => addDays(monday, index)).filter((day) => day !== date);

  function savePick() {
    const chosen = PICKS.find((item) => item.title === pick) ?? PICKS[0];
    if (!chosen) return;
    update((state) =>
      addLoggedSession(state, date, {
        title: chosen.title,
        kind: chosen.kind,
        time: nowTime(),
        durationMin: minutes,
        skipPlan: mode === 'else',
      }),
    );
    setMode(null);
  }

  return (
    <section className="card actual">
      <h2>What you actually did</h2>
      <p className="note">The plan is a suggestion. Log the class or gym session you did. It shows here, on the week, and in History. You can skip the plan or move it to another day.</p>
      {logged.length === 0 ? <p className="muted">Nothing logged besides the plan.</p> : null}
      <ul className="log">
        {logged.map((item) => (
          <li key={item.id}>
            <span>
              <strong>{item.title}</strong>
              <small>
                {formatClock(item.time)}
                {item.durationMin ? ` · ${item.durationMin} min` : ''}
              </small>
            </span>
            <button type="button" className="btn ghost" aria-label={`Remove ${item.title}`} onClick={() => update((state) => removeLoggedSession(state, date, item.id))}>
              ✕
            </button>
          </li>
        ))}
      </ul>
      {skipped ? <p className="note">Planned {planTitle} skipped.</p> : null}
      <div className="actions">
        <button type="button" className="btn primary" onClick={() => { setMode('else'); setMinutes(55); }}>
          Did something else
        </button>
        <button type="button" className="btn ghost" onClick={() => { setMode('add'); setPick('Gym session'); setMinutes(60); }}>
          Log what I actually did
        </button>
        {skipped ? (
          <button type="button" className="btn ghost" onClick={() => setMode('move')}>
            Move planned workout
          </button>
        ) : null}
      </div>
      {mode === 'else' || mode === 'add' ? (
        <Sheet title={mode === 'else' ? 'Did something else' : 'Log what I actually did'} onClose={() => setMode(null)}>
          <p className="note">{mode === 'else' ? `This marks ${planTitle} as skipped and adds what you did.` : 'This adds another session and leaves the plan in place.'}</p>
          <div className="chips">
            {PICKS.map((item) => (
              <button key={item.title} type="button" className={pick === item.title ? 'chip on' : 'chip'} onClick={() => { setPick(item.title); setMinutes(item.duration); }}>
                {item.title}
              </button>
            ))}
          </div>
          <div className="chips" aria-label="Duration">
            {[30, 45, 55, 60].map((value) => (
              <button key={value} type="button" className={minutes === value ? 'chip on' : 'chip'} onClick={() => setMinutes(value)}>
                {value} min
              </button>
            ))}
          </div>
          <button type="button" className="btn primary" onClick={savePick}>
            Save
          </button>
        </Sheet>
      ) : null}
      {mode === 'move' ? (
        <Sheet title={`Move ${planTitle}`} onClose={() => setMode(null)}>
          <p className="note">The planned workout moves. {logged.map((item) => item.title).join(', ') || 'What you logged'} stays on {formatDay(date)}.</p>
          <div className="stack">
            {days.map((day) => (
              <button
                key={day}
                type="button"
                className="list-btn"
                onClick={() => {
                  update((state) => {
                    const result = movePlannedWorkout(state, date, day);
                    return result.ok ? result.snapshot : state;
                  });
                  setMode(null);
                }}
              >
                <span>Move to {formatDay(day)}</span>
              </button>
            ))}
          </div>
        </Sheet>
      ) : null}
    </section>
  );
}

export function actualFocus(planLabel: string, session?: { loggedSessions?: { title: string }[]; planOutcome?: string }): string {
  const logged = session?.loggedSessions ?? [];
  if (logged[0]) {
    const name = logged[0].title;
    return logged.length > 1 ? `${name} +${logged.length - 1}` : name;
  }
  if (session?.planOutcome === 'skipped') return 'Skipped';
  return planLabel;
}
