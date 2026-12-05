import { useState } from 'react';
import { daysOutLabel, diffDays, formatDay, mondayOf, todayISO } from '../domain/dates';
import { phaseFromMonday } from '../domain/plan';
import { EVENT_LABEL, PHASE_LABEL, type EventType, type TrainingEvent } from '../domain/types';
import { uid } from '../domain/ids';
import { deleteEvent, saveEvent, withActiveEvent } from '../state/updates';
import { useStore } from '../state/Store';

const TYPES: EventType[] = ['hyrox', 'running', 'triathlon', 'other'];

export function EventsScreen() {
  const { snapshot, update, back } = useStore();
  const [draft, setDraft] = useState<TrainingEvent | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const today = todayISO();
  const active = snapshot.events.find((event) => event.id === snapshot.settings.activeEventId) ?? null;
  const events = [...snapshot.events].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="screen">
      <button type="button" className="btn ghost" onClick={back}>
        Back
      </button>
      <h1>Events</h1>
      <p className="lede">One event can drive the week. Phases shift the mix toward that event and keep strength in the plan. You can switch back to the usual hybrid week anytime.</p>
      {active ? (
        <section className="card">
          <p className="pill">Driving the plan · {active.name}</p>
          <button type="button" className="btn primary" onClick={() => update((state) => withActiveEvent(state, null))}>
            Usual hybrid week
          </button>
        </section>
      ) : (
        <p className="note">You’re on the usual hybrid week.</p>
      )}
      <div className="stack">
        {events.map((event) => {
          const days = diffDays(today, event.date);
          const phase = phaseFromMonday(mondayOf(today), event.date);
          const driving = snapshot.settings.activeEventId === event.id;
          return (
            <article key={event.id} className="card">
              <h2>{event.name}</h2>
              <p className="muted">
                {EVENT_LABEL[event.type]} · {formatDay(event.date)} · {daysOutLabel(days)}
              </p>
              <p>{PHASE_LABEL[phase]}</p>
              {event.notes ? <p>{event.notes}</p> : null}
              <div className="actions">
                {driving ? null : (
                  <button type="button" className="btn primary" onClick={() => update((state) => withActiveEvent(state, event.id))}>
                    Train for this
                  </button>
                )}
                <button type="button" className="btn ghost" onClick={() => setDraft(event)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="btn ghost danger"
                  onClick={() => {
                    if (armed === event.id) {
                      update((state) => deleteEvent(state, event.id));
                      setArmed(null);
                    } else setArmed(event.id);
                  }}
                >
                  {armed === event.id ? 'Confirm delete' : 'Delete'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {draft ? (
        <EventForm
          event={draft}
          onCancel={() => setDraft(null)}
          onSave={(event) => {
            update((state) => saveEvent(state, event));
            setDraft(null);
          }}
        />
      ) : (
        <button
          type="button"
          className="btn primary"
          onClick={() =>
            setDraft({
              id: uid(),
              name: '',
              type: 'hyrox',
              date: today,
              notes: '',
            })
          }
        >
          Add event
        </button>
      )}
    </div>
  );
}

function EventForm({ event, onSave, onCancel }: { event: TrainingEvent; onSave: (event: TrainingEvent) => void; onCancel: () => void }) {
  const [name, setName] = useState(event.name);
  const [type, setType] = useState<EventType>(event.type);
  const [date, setDate] = useState(event.date);
  const [notes, setNotes] = useState(event.notes);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="card"
      onSubmit={(submit) => {
        submit.preventDefault();
        if (!name.trim() || !date) {
          setError('Name and date are required.');
          return;
        }
        onSave({ ...event, name: name.trim(), type, date, notes: notes.trim() });
      }}
    >
      <h2>{event.name ? 'Edit event' : 'New event'}</h2>
      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(input) => setName(input.target.value)} />
      </label>
      <label className="field">
        <span>Type</span>
        <select value={type} onChange={(input) => setType(input.target.value as EventType)}>
          {TYPES.map((item) => (
            <option key={item} value={item}>
              {EVENT_LABEL[item]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Date</span>
        <input type="date" value={date} onChange={(input) => setDate(input.target.value)} />
      </label>
      <label className="field">
        <span>Notes</span>
        <textarea rows={3} value={notes} onChange={(input) => setNotes(input.target.value)} />
      </label>
      {error ? <p className="note">{error}</p> : null}
      <div className="actions">
        <button type="submit" className="btn primary">
          Save event
        </button>
        <button type="button" className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
