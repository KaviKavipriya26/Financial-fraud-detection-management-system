import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { BarChart3, History as HistoryIcon, LayoutDashboard, ScanSearch, ShieldCheck, type LucideIcon } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import Detect from './pages/Detect';
import History from './pages/History';
import Analytics from './pages/Analytics';
import Details from './pages/Details';
import { Account, Activity, Alerts, Login, logout, Reports, session, Users } from './pages/Extra';
import { EmptyState } from './components/ui';
import { useApi } from './services/api';

const links: [string, string, LucideIcon][] = [
  ['/', 'Dashboard', LayoutDashboard], ['/detect', 'Fraud detection', ScanSearch],
  ['/history', 'History', HistoryIcon], ['/analytics', 'Analytics', BarChart3],
];

function Status() {
  const { data, error } = useApi<{ modelFilePresent: boolean }>('/health');
  const [dot, text] = error ? ['bg-high', 'Backend offline'] : !data ? ['bg-slate-500', 'Connecting…']
    : data.modelFilePresent ? ['bg-safe', 'Model ready'] : ['bg-mid', 'Model file missing'];
  return <p className="hidden items-center gap-2 text-xs text-ink-300 md:flex"><span className={`h-2 w-2 rounded-full ${dot}`} />{text}</p>;
}

function AlertCount() {
  const { data } = useApi<unknown[]>('/alerts', true);
  return data?.length ? <span className="rounded-full bg-high px-2 text-xs text-white">{data.length}</span> : null;
}

export default function App() {
  const user = session();
  const { pathname } = useLocation();
  if (!user) return <Login />;
  return (
    <div className="min-h-screen md:flex">
      <aside className="flex flex-col gap-4 bg-ink-950 p-4 text-white md:sticky md:top-0 md:h-screen md:w-60 md:gap-8 md:p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-brand p-2"><ShieldCheck size={22} /></div>
          <div>
            <p className="font-display text-lg font-bold leading-tight">FraudGuard</p>
            <p className="hidden text-xs text-ink-300 md:block">Fraud detection management</p>
          </div>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto md:flex-1 md:flex-col">
          {links.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) =>
              `flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'bg-ink-800 text-white' : 'text-ink-300 hover:bg-ink-900 hover:text-white'}`}>
              {({ isActive }) => <><Icon size={18} className={isActive ? 'text-brand-light' : ''} />{label}</>}
            </NavLink>
          ))}
          <NavLink to="/alerts" className="flex items-center gap-2 px-3 py-2.5 text-sm text-ink-300">Alerts<AlertCount key={pathname} /></NavLink>
          <NavLink to="/reports" className="px-3 py-2.5 text-sm text-ink-300">Reports</NavLink>
          {user.role === 'admin' && <NavLink to="/users" className="px-3 py-2.5 text-sm text-ink-300">Users</NavLink>}
          {user.role === 'admin' && <NavLink to="/activity" className="px-3 py-2.5 text-sm text-ink-300">Activity</NavLink>}
          <NavLink to="/account" className="whitespace-nowrap px-3 py-2.5 text-sm text-ink-300">Change password</NavLink>
          <button onClick={logout} className="whitespace-nowrap px-3 py-2.5 text-left text-sm text-ink-300">Log out</button>
        </nav>
        <Status />
      </aside>
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/detect" element={<Detect />} />
            <Route path="/history" element={<History />} />
            <Route path="/history/:id" element={<Details />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/users" element={<Users />} />
            <Route path="/account" element={<Account />} />
            <Route path="/activity" element={<Activity />} />
            <Route path="*" element={<EmptyState title="Page not found" text="Use the menu to go back to a page that exists." />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}
