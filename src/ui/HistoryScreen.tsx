import { useState } from 'react';
import { formatDuration, formatMiles, formatPace } from '../domain/cardioImport';
import { formatDay, formatMonth, formatWeekday, mondayOf, parseISO, todayISO } from '../domain/dates';
import { planFor, sessionOn } from '../state/sessions';
import { dayStatus, streakEnding, streakLabel, trackingStart, weekVolume, type DayMark } from '../domain/stats';
import { useStore } from '../state/Store';

export function HistoryScreen() {
  const { snapshot, open } = useStore();
  const today = todayISO();
  const [cursor, setCursor] = useState(today.slice(0, 7) + '-01');
  const start = trackingStart([
    ...snapshot.sessions.map((session) => session.date),
    ...snapshot.weighIns.map((item) => item.date),
    ...snapshot.foodLog.map((item) => item.date),
  ]);
  const statusOf = (date: string): DayMark =>
    dayStatus({
      date,
      today,
      trackingStart: start,
      plan: planFor(snapshot, date),
      session: sessionOn(snapshot, date),
    });
  const streak = streakEnding(today, statusOf);
  const volume = weekVolume(snapshot.sessions, mondayOf(today));
  const cells = monthCells(cursor);

  return (
    <div className="screen">
      <h1>History</h1>
      <p className="streak-lg">{streakLabel(streak)}</p>
      <div className="history-split">
      <div className="history-col">
      <p className="note">Completed sessions count. Planned rest and optional easy days don’t break it. A missed training day does.</p>
      <section className="card volume">
        <h2>This week</h2>
        <p>
          <strong>{volume.completed}</strong> {volume.completed === 1 ? 'session' : 'sessions'} finished
        </p>
        <p>
          <strong>{volume.setsLogged}</strong> sets logged
          {snapshot.settings.liftLogging ? '' : ' (lift logging is off)'}
        </p>
        {volume.minutesLogged > 0 ? (
          <p>
            <strong>{volume.minutesLogged}</strong> cardio minutes logged
          </p>
        ) : null}
      </section>
      <section className="card">
        <h2>Cardio log</h2>
        {snapshot.cardioLog.length === 0 ? <p className="note">Garmin imports and Strava activities land here.</p> : null}
        <ul className="log">
          {[...snapshot.cardioLog].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 12).map((entry) => (
            <li key={entry.id}>
              <span>
                <strong>{entry.name}</strong>
                <small>
                  {formatDay(entry.date)} · {formatDuration(entry.durationSec)}
                  {entry.distanceM ? ` · ${formatMiles(entry.distanceM)}` : ''}
                  {entry.paceSecPerMile ? ` · ${formatPace(entry.paceSecPerMile)}` : ''}
                  {entry.avgHr ? ` · ${entry.avgHr}${entry.maxHr ? `/${entry.maxHr}` : ''} bpm` : ''}
                </small>
              </span>
            </li>
          ))}
        </ul>
      </section>
      </div>
      <div className="history-col">
      <div className="pager">
        <button type="button" className="btn ghost" aria-label="Previous month" onClick={() => setCursor((value) => shiftMonth(value, -1))}>
          ‹
        </button>
        <h2>{formatMonth(cursor)}</h2>
        <button type="button" className="btn ghost" aria-label="Next month" onClick={() => setCursor((value) => shiftMonth(value, 1))}>
          ›
        </button>
      </div>
      <div className="cal" role="grid" aria-label={formatMonth(cursor)}>
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => (
          <span key={label} className="cal-dow">
            {label}
          </span>
        ))}
        {cells.map((date, index) =>
          date ? (
            <button key={date} type="button" className={`cal-day ${statusOf(date)} ${date === today ? 'is-today' : ''}`} aria-label={formatDay(date)} title={formatDay(date)} onClick={() => open({ name: 'session', date })}>
              <span className="cal-mini">{formatWeekday(date)}</span>
              {Number(date.slice(8))}
            </button>
          ) : (
            <span key={`e-${index}`} />
          ),
        )}
      </div>
      <p className="note">Filled days are done. A ring is today. Hollow days are missed training days after you started logging.</p>
      </div>
      </div>
    </div>
  );
}

function monthCells(firstOfMonth: string): (string | null)[] {
  const date = parseISO(firstOfMonth);
  const count = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const lead = (date.getDay() + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= count; day += 1) {
    cells.push(`${firstOfMonth.slice(0, 8)}${String(day).padStart(2, '0')}`);
  }
  return cells;
}

function shiftMonth(iso: string, delta: number): string {
  const date = parseISO(iso);
  date.setMonth(date.getMonth() + delta);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
}
