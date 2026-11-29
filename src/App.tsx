import { lazy, Suspense } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { cx } from './ui';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { useActiveSession } from './hooks/useData';
import { useNow } from './hooks/useNow';
import { formatDuration } from './domain/time';
import { sessionElapsedSec } from './domain/timer';
import HomePage from './features/home/HomePage';
import WorkoutPage from './features/workout/WorkoutPage';
import SummaryPage from './features/workout/SummaryPage';
import PlanPage from './features/plan/PlanPage';
import TemplateEditor from './features/plan/TemplateEditor';
import ExerciseEditor from './features/plan/ExerciseEditor';
import WeekPage from './features/week/WeekPage';
import HistoryPage from './features/history/HistoryPage';
import SessionDetailPage from './features/history/SessionDetailPage';
import SettingsPage from './features/settings/SettingsPage';

// Charts (recharts) are heavy – load on demand.
const AnalyzePage = lazy(() => import('./features/analyze/AnalyzePage'));

const TABS = [
  { to: '/', label: 'Today', icon: '◉' },
  { to: '/plan', label: 'Plan', icon: '☰' },
  { to: '/week', label: 'Week', icon: '▦' },
  { to: '/analyze', label: 'Analyze', icon: '↗' },
  { to: '/history', label: 'History', icon: '⟲' },
];

function ActiveBanner() {
  const session = useActiveSession();
  const { pathname } = useLocation();
  const now = useNow(1000, !!session);
  if (!session || pathname === '/workout') return null;
  return (
    <Link
      to="/workout"
      className="mx-3 mb-2 flex items-center justify-between rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950"
    >
      <span>● {session.name} in progress</span>
      <span className="tabular-nums">{formatDuration(sessionElapsedSec(session, now))}</span>
    </Link>
  );
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <main className="flex-1 px-4 pb-40">
        <ErrorBoundary resetKey={pathname}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/workout" element={<WorkoutPage />} />
          <Route path="/workout/summary/:id" element={<SummaryPage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/plan/template/:id" element={<TemplateEditor />} />
          <Route path="/plan/exercise/:id" element={<ExerciseEditor />} />
          <Route path="/week" element={<WeekPage />} />
          <Route
            path="/analyze"
            element={
              <Suspense fallback={null}>
                <AnalyzePage />
              </Suspense>
            }
          />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/history/:id" element={<SessionDetailPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
        </ErrorBoundary>
      </main>
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-lg">
        <ActiveBanner />
        <nav className="flex border-t border-slate-800 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.to === '/'}
              className={({ isActive }) =>
                cx('flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px]', isActive ? 'text-emerald-400' : 'text-slate-500')
              }
            >
              <span className="text-lg leading-none">{t.icon}</span>
              {t.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
