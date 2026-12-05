import { useCallback, useEffect, useRef } from 'react';
import { todayISO } from './domain/dates';
import { Nav } from './ui/Nav';
import { EventsScreen } from './ui/EventsScreen';
import { HistoryScreen } from './ui/HistoryScreen';
import { MoreScreen } from './ui/MoreScreen';
import { NutritionScreen } from './ui/NutritionScreen';
import { RecoveryScreen } from './ui/RecoveryScreen';
import { SessionScreen } from './ui/SessionScreen';
import { SettingsScreen } from './ui/SettingsScreen';
import { TodayScreen } from './ui/TodayScreen';
import { WeightScreen } from './ui/WeightScreen';
import { EditorFocusProvider, useKeepEditorOnFold } from './ui/editorFocus';
import { useStore } from './state/Store';

export default function App() {
  const { screen, persistError, corrupt, snapshot, open } = useStore();
  const workout = screen.name === 'today' || screen.name === 'session';
  const editorDate = screen.name === 'session' ? screen.date : todayISO();
  const folding = useRef(false);
  useEffect(() => {
    if (screen.name === 'today') folding.current = false;
  }, [screen.name]);
  const keepEditor = useCallback(() => {
    if (screen.name !== 'today' || folding.current) return;
    folding.current = true;
    open({ name: 'session', date: editorDate });
  }, [screen.name, editorDate, open]);
  useKeepEditorOnFold(keepEditor);

  return (
    <div className="app">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <main id="content" className={screen.name === 'session' ? 'main main-session' : 'main'}>
        {snapshot.demo ? (
          <p className="banner">Demo data. Your real logs are set aside and are not mixed with this preview.</p>
        ) : null}
        {corrupt ? <p className="banner">Saved data couldn’t be read. A copy was kept on this phone and a fresh plan was started.</p> : null}
        {persistError ? <p className="banner">{persistError}</p> : null}
        {workout ? (
          <EditorFocusProvider date={editorDate}>
            <div className={screen.name === 'session' ? 'workspace is-session' : 'workspace is-today'}>
              <div className="pane pane-list">
                <TodayScreen selectedDate={editorDate} />
              </div>
              <div className="pane pane-editor" data-editor>
                <SessionScreen date={editorDate} showBack={screen.name === 'session'} />
              </div>
            </div>
          </EditorFocusProvider>
        ) : null}
        {screen.name === 'nutrition' ? <NutritionScreen /> : null}
        {screen.name === 'weight' ? <WeightScreen /> : null}
        {screen.name === 'history' ? <HistoryScreen /> : null}
        {screen.name === 'more' ? <MoreScreen /> : null}
        {screen.name === 'events' ? <EventsScreen /> : null}
        {screen.name === 'recovery' ? <RecoveryScreen /> : null}
        {screen.name === 'settings' ? <SettingsScreen /> : null}
      </main>
      {screen.name === 'session' ? null : <Nav />}
    </div>
  );
}
