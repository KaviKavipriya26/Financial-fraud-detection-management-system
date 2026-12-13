import { useEffect, useState } from 'react';
import { api, errorText, useApi } from '../services/api';
import { Alert, PageHeader, State, Table } from '../components/ui';
import type { Transaction } from '../types';

export const session = (): { email: string; role: string; token: string } | null => {
  try { return JSON.parse(localStorage.getItem('session') || 'null'); } catch { return null; }
};
export const logout = async () => {
  await api.post('/auth/logout').catch(() => {});
  localStorage.removeItem('session'); location.assign('/');
};
const check = (email: string, pw: string) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email address'
  : pw.length < 8 || !/[a-z]/i.test(pw) || !/\d/.test(pw) ? 'Password needs 8+ characters with a letter and a number' : '';

export function Login() {
  const { data, error: setupError } = useApi<{ needed: boolean }>('/auth/setup');
  const [email, setEmail] = useState(''), [password, setPw] = useState(''), [error, setError] = useState('');
  const shownError = error || setupError;
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const bad = check(email, password);
    if (bad) return setError(bad);
    try {
      const r = await api.post(data.needed ? '/auth/setup' : '/auth/login', { email, password });
      localStorage.setItem('session', JSON.stringify(r.data)); location.assign('/');
    } catch (err) { setError(errorText(err)); }
  };
  return <div className="flex min-h-screen items-center justify-center bg-ink-950 p-4">
    <form onSubmit={go} noValidate className="card w-full max-w-sm space-y-4">
      <h1 className="text-2xl font-bold">{data?.needed ? 'Create admin account' : 'Log in to FraudGuard'}</h1>
      <label className="block text-sm">Email<input className="input mt-1" type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label className="block text-sm">Password<input className="input mt-1" type="password" value={password} onChange={e => setPw(e.target.value)} /></label>
      {shownError && <Alert>{shownError}</Alert>}
      <button className="btn w-full justify-center" disabled={!data}>{!data && !setupError ? 'Loading…' : data?.needed ? 'Create account' : 'Log in'}</button>
    </form>
  </div>;
}

export function Alerts() {
  const { data, error } = useApi<Transaction[]>('/alerts');
  return <><PageHeader title="Alerts" text="Fraudulent results that nobody has reviewed yet." />
    {data ? <Table rows={data} /> : <State error={error} />}</>;
}

export function Reports() {
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [type, setType] = useState('flagged'), [error, setError] = useState('');
  const download = async () => {
    try {
      const { data } = await api.get('/report', { params: { from, to, type }, responseType: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(data); a.download = 'fraud-report.csv'; a.click();
    } catch (e) { setError(errorText(e)); }
  };
  return <><PageHeader title="Reports" text="Download results as a CSV file. Dates are in UTC." />
    <div className="card max-w-sm space-y-4">
      <label className="block text-sm">From<input className="input mt-1" type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label className="block text-sm">To<input className="input mt-1" type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
      <label className="block text-sm">Include<select className="input mt-1" value={type} onChange={e => setType(e.target.value)}><option value="flagged">Fraudulent only</option><option value="all">All transactions</option></select></label>
      {error && <Alert>{error}</Alert>}
      <button className="btn" onClick={download}>Download CSV</button>
    </div></>;
}

export function Users() {
  const [list, setList] = useState<{ id: number; email: string; role: string }[]>([]);
  const [email, setEmail] = useState(''), [password, setPw] = useState(''), [role, setRole] = useState('analyst'), [error, setError] = useState('');
  const load = () => api.get('/users').then(r => setList(r.data)).catch(e => setError(errorText(e)));
  useEffect(() => { load(); }, []);
  const act = async (f: () => Promise<unknown>) => { setError(''); try { await f(); await load(); } catch (e) { setError(errorText(e)); } };
  const add = () => { const bad = check(email, password); if (bad) return setError(bad);
    act(async () => { await api.post('/users', { email, password, role }); setEmail(''); setPw(''); }); };
  return <><PageHeader title="Users" text="Add or remove people who can use the system." />
    <div className="card grid gap-3 md:grid-cols-4">
      <input className="input" aria-label="Email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
      <input className="input" aria-label="Password" placeholder="Password" type="password" value={password} onChange={e => setPw(e.target.value)} />
      <select className="input" aria-label="Role" value={role} onChange={e => setRole(e.target.value)}><option value="analyst">Analyst</option><option value="admin">Admin</option></select>
      <button className="btn justify-center" onClick={add}>Add user</button>
    </div>
    {error && <Alert>{error}</Alert>}
    <ul className="card divide-y divide-line">{list.map(u => <li key={u.id} className="flex justify-between gap-3 py-2 text-sm">
      <span>{u.email} ({u.role})</span>{u.email !== session()?.email && <button className="text-high" onClick={() => act(() => api.delete(`/users/${u.id}`))}>Remove</button>}</li>)}</ul></>;
}

export function CaseReview({ id }: { id: number }) {
  const [saved, setSaved] = useState<{ verdict?: string; reviewed_by?: string }>({});
  const [note, setNote] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [features, setFeatures] = useState<{ name: string; impact: number }[]>([]);
  const load = () => api.get(`/transactions/${id}/review`).then(r => { setSaved(r.data); setNote(r.data.note ?? ''); }).catch(e => setError(errorText(e)));
  useEffect(() => { load(); }, [id]);
  const review = async (verdict: string) => { setError(''); try { await api.post(`/transactions/${id}/review`, { verdict, note }); await load(); } catch (e) { setError(errorText(e)); } };
  const explain = async () => { setBusy(true); setError(''); try { setFeatures((await api.get(`/transactions/${id}/explain`)).data.features); } catch (e) { setError(errorText(e)); } setBusy(false); };
  return <div className="grid gap-4 md:grid-cols-2">
    <div className="card space-y-3"><h2 className="font-semibold">Case review</h2>
      <p className="text-sm text-slate-600">{saved.verdict ? `${saved.verdict}, reviewed by ${saved.reviewed_by}` : 'Not reviewed yet'}</p>
      <textarea className="input" aria-label="Note" placeholder="Note" maxLength={500} value={note} onChange={e => setNote(e.target.value)} />
      <div className="flex gap-2"><button className="btn" onClick={() => review('Confirmed fraud')}>Confirmed fraud</button><button className="btn-ghost" onClick={() => review('False alarm')}>False alarm</button></div>
    </div>
    <div className="card space-y-3"><h2 className="font-semibold">Why this result?</h2>
      <button className="btn-ghost" disabled={busy} onClick={explain}>{busy ? 'Working…' : 'Explain result'}</button>
      {features.map(f => <p key={f.name} className="flex justify-between text-sm"><span>{f.name}</span>
        <span className={f.impact > 0 ? 'text-high' : 'text-safe'}>{f.impact > 0 ? 'raises' : 'lowers'} risk by {(Math.abs(f.impact) * 100).toFixed(1)} points</span></p>)}
    </div>
    {error && <Alert>{error}</Alert>}
  </div>;
}
