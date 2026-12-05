import { useRef, useState } from 'react';
import { addDays, formatDay, mondayOf, todayISO } from '../domain/dates';
import { shortFocus } from '../domain/plan';
import { makeWeekDefault, orderForWeek, swapTrainingDays } from '../domain/weekOrder';
import { planFor, sessionOn } from '../state/sessions';
import { actualFocus } from './LoggedDay';
import { useStore } from '../state/Store';
import { Sheet } from './ui';

export function WeekStrip({ focus, onOpen }: { focus: string; onOpen: (date: string) => void }) {
  const { snapshot, update } = useStore();
  const todayIso = todayISO();
  const monday = mondayOf(focus);
  const week = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  const [drag, setDrag] = useState<{ date: string; x: number; y: number; over: string | null } | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ from: string; to: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number; date: string; pointerId: number; el: HTMLElement; kind: string } | null>(null);
  const active = useRef<string | null>(null);
  const moved = useRef(false);
  const weekOrder = orderForWeek(snapshot.settings, monday);
  const customWeek = weekOrder.some((value, index) => value !== snapshot.settings.defaultWeekOrder[index]);

  function beginDrag(clientX: number, clientY: number) {
    const origin = start.current;
    if (!origin || active.current) return;
    active.current = origin.date;
    moved.current = true;
    try {
      origin.el.setPointerCapture(origin.pointerId);
    } catch {
      /* pointer already released */
    }
    setDrag({ date: origin.date, x: clientX, y: clientY, over: null });
  }

  function clearTimer() {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
  }

  function trySwap(from: string, to: string, force = false) {
    const result = swapTrainingDays(snapshot, from, to, { force });
    if (!result.ok && result.reason === 'completed') {
      setConfirm({ from, to });
      return;
    }
    if (!result.ok) {
      setMessage(result.reason === 'different-week' ? 'Swap inside the same week.' : 'Pick two different days.');
      return;
    }
    update(() => result.snapshot);
    setMessage(`${formatDay(from)} and ${formatDay(to)} swapped for this week.`);
    setMenuFor(null);
  }

  return (
    <section>
      <div className="row-between">
        <h2>This week</h2>
        <button type="button" className="btn ghost" onClick={() => setMenuFor(focus)}>
          Move to…
        </button>
      </div>
      <ol className="week">
        {week.map((day) => {
          const item = planFor(snapshot, day);
          const session = sessionOn(snapshot, day);
          const label = actualFocus(shortFocus(item), session);
          const complete = Boolean((session?.completed && !session.restedInstead) || (session?.loggedSessions?.length ?? 0) > 0);
          return (
            <li key={day}>
              <button
                type="button"
                data-day={day}
                className={['week-day', day === todayIso ? 'is-today' : '', day === focus ? 'is-selected' : '', drag?.date === day ? 'is-dragging' : '', drag?.over === day ? 'is-drop' : ''].filter(Boolean).join(' ')}
                aria-label={`${formatDay(day)}, ${label}${complete ? ', done' : ''}. Long press to move.`}
                onContextMenu={(event) => event.preventDefault()}
                onClick={() => {
                  if (moved.current) {
                    moved.current = false;
                    return;
                  }
                  onOpen(day);
                }}
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  start.current = {
                    x: event.clientX,
                    y: event.clientY,
                    date: day,
                    pointerId: event.pointerId,
                    el: event.currentTarget,
                    kind: event.pointerType,
                  };
                  clearTimer();
                  if (event.pointerType !== 'mouse') {
                    timer.current = window.setTimeout(() => beginDrag(event.clientX, event.clientY), 320);
                  }
                }}
                onPointerMove={(event) => {
                  if (!start.current || start.current.date !== day) return;
                  if (active.current === day) {
                    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-day]');
                    const over = hit instanceof HTMLElement ? hit.dataset.day ?? null : null;
                    setDrag({ date: day, x: event.clientX, y: event.clientY, over });
                    return;
                  }
                  const distance = Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y);
                  if (start.current.kind === 'mouse' && distance > 8) beginDrag(event.clientX, event.clientY);
                  if (start.current.kind !== 'mouse' && distance > 12) clearTimer();
                }}
                onPointerUp={(event) => {
                  clearTimer();
                  if (active.current === day) {
                    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-day]');
                    const over = hit instanceof HTMLElement ? hit.dataset.day ?? null : null;
                    if (over && over !== day) trySwap(day, over);
                    active.current = null;
                    setDrag(null);
                  }
                  start.current = null;
                }}
                onPointerCancel={() => {
                  clearTimer();
                  if (active.current === day) {
                    active.current = null;
                    setDrag(null);
                  }
                  start.current = null;
                }}
              >
                <span className="dow">{formatDay(day)}</span>
                <span className="focus">{label}</span>
                {complete ? <span className="dot" aria-label="Done" /> : null}
              </button>
            </li>
          );
        })}
      </ol>
      {drag ? (
        <div className="drag-ghost" style={{ left: drag.x, top: drag.y }}>
          {formatDay(drag.date)}
          <br />
          {shortFocus(planFor(snapshot, drag.date))}
        </div>
      ) : null}
      {message ? <p className="note">{message}</p> : null}
      {customWeek ? (
        <button type="button" className="btn ghost" onClick={() => update((state) => makeWeekDefault(state, focus))}>
          Make this the default
        </button>
      ) : null}
      {menuFor ? (
        <Sheet title={`Swap ${formatDay(menuFor)}`} onClose={() => setMenuFor(null)}>
          <div className="stack">
            {week.filter((day) => day !== menuFor).map((day) => (
              <button key={day} type="button" className="list-btn" onClick={() => trySwap(menuFor, day)}>
                <span>Swap with {formatDay(day)}</span>
                <span className="muted">{shortFocus(planFor(snapshot, day))}</span>
              </button>
            ))}
          </div>
        </Sheet>
      ) : null}
      {confirm ? (
        <Sheet title="That day is already done" onClose={() => setConfirm(null)}>
          <p>{formatDay(confirm.from)} and {formatDay(confirm.to)} include a finished session. Swap them anyway? Logged sets stay with the workout.</p>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              trySwap(confirm.from, confirm.to, true);
              setConfirm(null);
            }}
          >
            Swap anyway
          </button>
        </Sheet>
      ) : null}
    </section>
  );
}
