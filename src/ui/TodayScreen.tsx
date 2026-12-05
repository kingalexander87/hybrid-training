import { addDays, formatLong, formatWeekday, mondayOf, todayISO } from '../domain/dates';
import { daysOutLabel, shortFocus } from '../domain/plan';
import { PHASE_LABEL } from '../domain/types';
import { dayStatus, streakEnding, streakLabel, trackingStart } from '../domain/stats';
import { planFor, sessionOn } from '../state/sessions';
import { useStore } from '../state/Store';
import { markRest } from '../state/updates';
import { prescription } from './format';

export function TodayScreen() {
  const { snapshot, open, update } = useStore();
  const today = todayISO();
  const plan = planFor(snapshot, today);
  const saved = sessionOn(snapshot, today);
  const locked = Boolean(saved && (saved.dirty || saved.completed || saved.restedInstead));
  const title = locked && saved ? saved.title : plan.title;
  const summary = locked && saved ? saved.summary : plan.summary;
  const guidance = locked && saved ? saved.guidance : plan.guidance;
  const exercises = locked && saved ? saved.exercises : plan.exercises;
  const rested = Boolean(saved?.restedInstead);
  const done = Boolean(saved?.completed && !saved.restedInstead);
  const monday = mondayOf(today);
  const week = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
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
      <p className="kicker">{formatLong(today)}</p>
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
          <button type="button" className="btn primary" onClick={() => open({ name: 'session', date: today })}>
            I trained anyway
          </button>
        </div>
      ) : (
        <div className="actions">
          <button type="button" className="btn primary" onClick={() => open({ name: 'session', date: today })}>
            {done ? 'Review session' : rested ? 'Open day' : 'Start session'}
          </button>
          {plan.optionalRest && !done && !rested ? (
            <button type="button" className="btn ghost" onClick={() => update((current) => markRest(current, today))}>
              Rest today
            </button>
          ) : null}
        </div>
      )}
      {!rested && exercises.length > 0 ? (
        <ol className="preview">
          {exercises.map((exercise) => (
            <li key={exercise.id}>
              <span>{exercise.name}</span>
              <span className="muted">{exercise.kind === 'cardio' ? exercise.repLabel : prescription(exercise)}</span>
            </li>
          ))}
        </ol>
      ) : null}
      <section>
        <h2>This week</h2>
        <ol className="week">
          {week.map((date) => {
            const item = planFor(snapshot, date);
            const session = sessionOn(snapshot, date);
            const complete = Boolean(session?.completed && !session.restedInstead);
            return (
              <li key={date}>
                <button
                  type="button"
                  className={date === today ? 'week-day is-today' : 'week-day'}
                  onClick={() => open({ name: 'session', date })}
                >
                  <span className="dow">{formatWeekday(date)}</span>
                  <span className="focus">{shortFocus(item)}</span>
                  {complete ? <span className="dot" aria-label="Done" /> : null}
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
