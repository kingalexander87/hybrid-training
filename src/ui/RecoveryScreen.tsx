import { useState } from 'react';
import { formatShort, todayISO } from '../domain/dates';
import { DURATION_CHIPS, FOCUS_CHIPS, mobilityFor } from '../domain/recovery';
import { uid } from '../domain/ids';
import { planFor, sessionOn } from '../state/sessions';
import { addRecoveryLog, deleteRecoveryLog, setRecoveryTools } from '../state/updates';
import { useStore } from '../state/Store';

export function RecoveryScreen() {
  const { snapshot, update, back } = useStore();
  const today = todayISO();
  const saved = sessionOn(snapshot, today);
  const plan = planFor(snapshot, today);
  const focus = saved && (saved.dirty || saved.completed) ? saved.focus : plan.focus;
  const mobility = mobilityFor(focus);
  const [toolId, setToolId] = useState(snapshot.recoveryTools[0]?.id ?? '');
  const [minutes, setMinutes] = useState(15);
  const [area, setArea] = useState('Legs');
  const [editing, setEditing] = useState(false);
  const [newName, setNewName] = useState('');
  const logs = [...snapshot.recoveryLogs].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 20);

  return (
    <div className="screen">
      <button type="button" className="btn ghost" onClick={back}>
        Back
      </button>
      <h1>Recovery</h1>
      <p className="lede">Optional. Log a tool when you use it. Stretch only if you want to.</p>
      <section className="card">
        <h2>{mobility.title}</h2>
        <p>{mobility.intro}</p>
        <ul>
          {mobility.moves.map((move) => (
            <li key={move}>{move}</li>
          ))}
        </ul>
      </section>
      <section className="card">
        <div className="row-between">
          <h2>Tools</h2>
          <button type="button" className="btn ghost" onClick={() => setEditing((value) => !value)}>
            {editing ? 'Done' : 'Edit list'}
          </button>
        </div>
        <div className="chips">
          {snapshot.recoveryTools.map((tool) => (
            <button key={tool.id} type="button" className={toolId === tool.id ? 'chip on' : 'chip'} onClick={() => setToolId(tool.id)}>
              {tool.name}
            </button>
          ))}
        </div>
        {editing ? (
          <div className="stack">
            {snapshot.recoveryTools.map((tool) => (
              <div key={tool.id} className="food-row">
                <label className="field">
                  <span className="sr">Rename {tool.name}</span>
                  <input
                    value={tool.name}
                    onChange={(event) =>
                      update((state) =>
                        setRecoveryTools(
                          state,
                          state.recoveryTools.map((item) => (item.id === tool.id ? { ...item, name: event.target.value } : item)),
                        ),
                      )
                    }
                  />
                </label>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => update((state) => setRecoveryTools(state, state.recoveryTools.filter((item) => item.id !== tool.id)))}
                >
                  Remove
                </button>
              </div>
            ))}
            <form
              className="inline-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!newName.trim()) return;
                const tool = { id: uid(), name: newName.trim() };
                update((state) => setRecoveryTools(state, [...state.recoveryTools, tool]));
                setToolId(tool.id);
                setNewName('');
              }}
            >
              <label className="field">
                <span>Add a tool</span>
                <input value={newName} onChange={(event) => setNewName(event.target.value)} />
              </label>
              <button type="submit" className="btn ghost">
                Add
              </button>
            </form>
          </div>
        ) : null}
        <h3>Log a session</h3>
        <div className="chips">
          {DURATION_CHIPS.map((value) => (
            <button key={value} type="button" className={minutes === value ? 'chip on' : 'chip'} onClick={() => setMinutes(value)}>
              {value} min
            </button>
          ))}
        </div>
        <div className="chips">
          {FOCUS_CHIPS.map((value) => (
            <button key={value} type="button" className={area === value ? 'chip on' : 'chip'} onClick={() => setArea(value)}>
              {value}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn primary"
          disabled={!toolId}
          onClick={() => {
            const tool = snapshot.recoveryTools.find((item) => item.id === toolId);
            if (!tool) return;
            update((state) =>
              addRecoveryLog(state, {
                date: todayISO(),
                toolId: tool.id,
                toolName: tool.name,
                durationMin: minutes,
                focus: area,
                notes: '',
              }),
            );
          }}
        >
          Save recovery
        </button>
      </section>
      <ul className="log">
        {logs.map((log) => (
          <li key={log.id}>
            <span>
              <strong>{log.toolName}</strong>
              <small>
                {formatShort(log.date)} · {log.durationMin} min · {log.focus}
              </small>
            </span>
            <button type="button" className="btn ghost" aria-label="Delete recovery log" onClick={() => update((state) => deleteRecoveryLog(state, log.id))}>
              ✕
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
