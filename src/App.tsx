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
import { useStore } from './state/Store';

export default function App() {
  const { screen, persistError, corrupt } = useStore();
  const session = screen.name === 'session';
  return (
    <div className="app">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <main id="content" className={session ? 'main main-session' : 'main'}>
        {corrupt ? <p className="banner">Saved data couldn’t be read. A copy was kept on this phone and a fresh plan was started.</p> : null}
        {persistError ? <p className="banner">{persistError}</p> : null}
        {screen.name === 'today' ? <TodayScreen /> : null}
        {screen.name === 'nutrition' ? <NutritionScreen /> : null}
        {screen.name === 'weight' ? <WeightScreen /> : null}
        {screen.name === 'history' ? <HistoryScreen /> : null}
        {screen.name === 'more' ? <MoreScreen /> : null}
        {screen.name === 'session' ? <SessionScreen date={screen.date} /> : null}
        {screen.name === 'events' ? <EventsScreen /> : null}
        {screen.name === 'recovery' ? <RecoveryScreen /> : null}
        {screen.name === 'settings' ? <SettingsScreen /> : null}
      </main>
      {session ? null : <Nav />}
    </div>
  );
}
