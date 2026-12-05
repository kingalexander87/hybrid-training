import { useStore } from '../state/Store';

export function MoreScreen() {
  const { open, snapshot } = useStore();
  return (
    <div className="screen">
      <h1>More</h1>
      <p className="lede">
        {snapshot.profile.name} · {snapshot.profile.age} · {snapshot.profile.height} · {snapshot.profile.location}
      </p>
      <div className="stack">
        <button type="button" className="list-btn" onClick={() => open({ name: 'events' })}>
          <span>Events</span>
          <span className="muted">{snapshot.settings.activeEventId ? 'A plan is active' : 'Usual hybrid week'}</span>
        </button>
        <button type="button" className="list-btn" onClick={() => open({ name: 'recovery' })}>
          <span>Recovery</span>
          <span className="muted">Tools, stretches</span>
        </button>
        <button type="button" className="list-btn" onClick={() => open({ name: 'settings' })}>
          <span>Settings</span>
          <span className="muted">Equipment, logging, backup</span>
        </button>
      </div>
    </div>
  );
}
