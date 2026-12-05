import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { exchangeStravaCode, fetchStravaActivities, readStravaTokens, takeStravaCode, writeStravaTokens } from '../data/strava';
import { buildDemoSnapshot } from '../data/demo';
import { importCardioEntries } from './updates';
import { loadSnapshotIdb, loadSnapshotSync, parkRealSnapshot, pickNewer, saveSnapshotSync, takeParkedSnapshot } from '../data/storage';
import { seedSnapshot } from '../data/snapshot';
import type { AppSnapshot } from '../data/snapshotTypes';

export type TabName = 'today' | 'nutrition' | 'weight' | 'history' | 'more';

export type Screen =
  | { name: TabName }
  | { name: 'session'; date: string }
  | { name: 'events' }
  | { name: 'recovery' }
  | { name: 'settings' };

interface StoreValue {
  snapshot: AppSnapshot;
  persistError: string | null;
  corrupt: boolean;
  screen: Screen;
  update: (fn: (snapshot: AppSnapshot) => AppSnapshot) => void;
  tab: (name: TabName) => void;
  open: (screen: Screen) => void;
  back: () => void;
  loadDemo: () => void;
  clearDemo: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const initial = useRef(loadSnapshotSync()).current;
  const [snapshot, setSnapshot] = useState(initial.snapshot);
  const [corrupt] = useState(initial.corrupt);
  const [persistError, setPersistError] = useState<string | null>(initial.persistError);
  const [hydrated, setHydrated] = useState(false);
  const [stack, setStack] = useState<Screen[]>([{ name: 'today' }]);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const stackRef = useRef(stack);
  stackRef.current = stack;
  const ignorePop = useRef(false);

  useEffect(() => {
    let cancel = false;
    loadSnapshotIdb().then((fromIdb) => {
      if (cancel) return;
      setSnapshot((current) => {
        if (current.demo) return current;
        const picked = pickNewer(current, fromIdb);
        if (!picked.updatedAt) return { ...picked, updatedAt: new Date().toISOString() };
        return picked;
      });
      setHydrated(true);
    });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setPersistError(saveSnapshotSync(snapshot));
  }, [snapshot, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    let cancel = false;
    const apiBase = snapshotRef.current.settings.apiBase;
    const code = takeStravaCode();
    const run = async () => {
      if (!apiBase) return;
      if (code) {
        const tokens = await exchangeStravaCode(apiBase, code);
        writeStravaTokens(tokens);
      }
      const tokens = readStravaTokens();
      if (!tokens) return;
      const drafts = await fetchStravaActivities(apiBase, tokens);
      const latest = readStravaTokens();
      if (latest) writeStravaTokens({ ...latest, lastSyncAt: Math.floor(Date.now() / 1000) });
      if (cancel) return;
      setSnapshot((current) => importCardioEntries(current, drafts).snapshot);
    };
    void run().catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [hydrated]);

  useEffect(() => {
    const flush = () => {
      if (hydrated) saveSnapshotSync(snapshotRef.current);
    };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [hydrated]);

  useEffect(() => {
    const root = document.documentElement;
    const theme = snapshot.settings.theme;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme !== 'light' && query.matches);
      root.setAttribute('data-theme', dark ? 'dark' : 'light');
      root.style.colorScheme = dark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#ffffff');
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [snapshot.settings.theme]);

  useEffect(() => {
    const onPop = () => {
      if (ignorePop.current) {
        ignorePop.current = false;
        return;
      }
      setStack((current) => (current.length > 1 ? current.slice(0, -1) : current));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const update = useCallback((fn: (snapshot: AppSnapshot) => AppSnapshot) => {
    setSnapshot((current) => {
      const next = fn(current);
      return next === current ? current : next;
    });
  }, []);

  const tab = useCallback((name: TabName) => {
    setStack([{ name }]);
    history.replaceState({ depth: 1 }, '');
  }, []);

  const open = useCallback((screen: Screen) => {
    history.pushState({ app: true }, '');
    setStack((current) => [...current, screen]);
  }, []);

  const loadDemo = useCallback(() => {
    setSnapshot((current) => {
      if (!current.demo) parkRealSnapshot(current);
      return current.demo ? current : buildDemoSnapshot();
    });
  }, []);

  const clearDemo = useCallback(() => {
    setSnapshot((current) => {
      if (!current.demo) return current;
      return takeParkedSnapshot() ?? { ...seedSnapshot(), updatedAt: new Date().toISOString() };
    });
  }, []);

  const back = useCallback(() => {
    if (stackRef.current.length <= 1) return;
    ignorePop.current = true;
    history.back();
    setStack((current) => (current.length > 1 ? current.slice(0, -1) : current));
  }, []);

  const screen = stack[stack.length - 1] ?? { name: 'today' as const };
  const value = useMemo(
    () => ({ snapshot, persistError, corrupt, screen, update, tab, open, back, loadDemo, clearDemo }),
    [snapshot, persistError, corrupt, screen, update, tab, open, back, loadDemo, clearDemo],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('Store missing');
  return value;
}
