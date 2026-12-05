import { formatDay, todayISO } from '../domain/dates';
import { proteinSum } from '../domain/nutrition';
import { daysOutLabel } from '../domain/plan';
import { PHASE_LABEL } from '../domain/types';
import { dayStatus, streakEnding, streakLabel, trackingStart } from '../domain/stats';
import { profileForDate } from '../domain/profiles';
import { planFor, sessionOn } from '../state/sessions';
import { useStore } from '../state/Store';
import { markRest, setDayLocation } from '../state/updates';
import { prescription } from './format';
import { useEditorFocus } from './editorFocus';
import { ProteinGauge } from './ProteinGauge';
import { WeekStrip } from './WeekStrip';
import { QuickLog } from './QuickLog';

export function TodayScreen({ selectedDate }: { selectedDate?: string }) {
  const { snapshot, open, update } = useStore();
  const { activeId, setActiveId } = useEditorFocus();
  const today = todayISO();
  const focus = selectedDate ?? today;
  const plan = planFor(snapshot, focus);
  const saved = sessionOn(snapshot, focus);
  const locked = Boolean(saved && (saved.dirty || saved.completed || saved.restedInstead));
  const title = locked && saved ? saved.title : plan.title;
  const summary = locked && saved ? saved.summary : plan.summary;
  const guidance = locked && saved ? saved.guidance : plan.guidance;
  const exercises = saved && saved.exercises.length > 0 ? saved.exercises : plan.exercises;
  const rested = Boolean(saved?.restedInstead);
  const done = Boolean(saved?.completed && !saved.restedInstead);
  const start = trackingStart([
    ...snapshot.sessions.map((session) => session.date),
    ...snapshot.weighIns.map((item) => item.date),
    ...snapshot.foodLog.map((item) => item.date),
    ...snapshot.recoveryLogs.map((item) => item.date),
  ]);
  const streak = streakEnding(today, (date) =>
    dayStatus({
      date,
      today,
      trackingStart: start,
      plan: planFor(snapshot, date),
      session: sessionOn(snapshot, date),
    }),
  );

  return (
    <div className="screen">
      <header className="top">
        <p className="wordmark">Hybrid</p>
        <p className="streak">{streakLabel(streak)}</p>
      </header>
      <div className="today-head">
        <div>
          <p className="kicker">{formatDay(focus)}</p>
          <div className="chips" aria-label="Gym for this session">
            {snapshot.settings.profiles.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === profileForDate(snapshot.settings, focus).id ? 'chip on' : 'chip'}
                onClick={() => update((state) => setDayLocation(state, focus, item.id))}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>
        <ProteinGauge grams={proteinSum(snapshot.foodLog.filter((entry) => entry.date === today))} target={snapshot.nutrition.proteinTargetG} size={96} />
      </div>
      {plan.showBanner && plan.eventName && plan.phase ? (
        <p className="pill">
          {plan.eventName} · {PHASE_LABEL[plan.phase]}
          {plan.daysOut != null ? ` · ${daysOutLabel(plan.daysOut)}` : ''}
        </p>
      ) : null}
      {plan.showBanner && plan.phaseNote ? <p className="note">{plan.phaseNote}</p> : null}
      <h1>{rested ? 'Rest' : title}</h1>
      <p className="lede">{rested ? 'You marked today as rest.' : summary}</p>
      {guidance && !rested && !plan.rest ? <p className="guidance">{guidance}</p> : null}
      {done ? <p className="done-flag">Done today.</p> : null}
      {plan.rest && !locked ? (
        <div className="actions">
          <button type="button" className="btn primary" onClick={() => open({ name: 'session', date: focus })}>
            I trained anyway
          </button>
        </div>
      ) : (
        <div className="actions">
          <button type="button" className="btn primary" onClick={() => open({ name: 'session', date: focus })}>
            {done ? 'Review session' : rested ? 'Open day' : saved?.dirty ? 'Resume' : 'Start session'}
          </button>
          {plan.optionalRest && !done && !rested ? (
            <button type="button" className="btn ghost" onClick={() => update((current) => markRest(current, focus))}>
              Rest today
            </button>
          ) : null}
        </div>
      )}
      {!rested && exercises.length > 0 ? (
        <ol className="preview">
          {exercises.map((exercise) => (
            <li key={exercise.id}>
              <button
                type="button"
                className={exercise.id === activeId ? 'preview-btn on' : 'preview-btn'}
                onClick={() => {
                  setActiveId(exercise.id);
                  open({ name: 'session', date: focus });
                }}
              >
                <span>{exercise.name}</span>
                <span className="muted">{exercise.kind === 'cardio' ? exercise.repLabel : prescription(exercise)}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      <WeekStrip focus={focus} onOpen={(day) => open({ name: 'session', date: day })} />
      <QuickLog date={focus} placement="dock" />
    </div>
  );
}
