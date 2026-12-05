import type { TabName } from '../state/Store';
import { useStore } from '../state/Store';

const TABS: { id: TabName; label: string; icon: 'today' | 'food' | 'weight' | 'history' | 'more' }[] = [
  { id: 'today', label: 'Workout', icon: 'today' },
  { id: 'nutrition', label: 'Food', icon: 'food' },
  { id: 'weight', label: 'Weight', icon: 'weight' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'more', label: 'More', icon: 'more' },
];

export function Nav() {
  const { screen, tab } = useStore();
  const current = screen.name === 'events' || screen.name === 'recovery' || screen.name === 'settings' ? 'more' : screen.name;
  return (
    <nav className="nav" aria-label="Primary">
      {TABS.map((item) => {
        const active = current === item.id;
        return (
          <button key={item.id} type="button" className={active ? 'nav-btn on' : 'nav-btn'} aria-current={active ? 'page' : undefined} onClick={() => tab(item.id)}>
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

function Icon({ name }: { name: 'today' | 'food' | 'weight' | 'history' | 'more' }) {
  if (name === 'today') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
      </svg>
    );
  }
  if (name === 'food') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 10h16v2a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6v-2z" />
        <path d="M8 10V7M12 10V5M16 10V7" />
      </svg>
    );
  }
  if (name === 'weight') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 16l5-5 3 3 8-8" />
        <path d="M15 6h5v5" />
      </svg>
    );
  }
  if (name === 'history') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M8 3v4M16 3v4M4 10h16" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="6" cy="12" r="1.4" />
      <circle cx="12" cy="12" r="1.4" />
      <circle cx="18" cy="12" r="1.4" />
    </svg>
  );
}
