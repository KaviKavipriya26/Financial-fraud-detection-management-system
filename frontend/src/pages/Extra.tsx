import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { api, errorText, useApi } from '../services/api';
import { Alert, EmptyState, PageHeader, State, Table } from '../components/ui';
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
  const { data } = useApi<{ needed: boolean }>('/auth/setup');
  const [email, setEmail] = useState(''), [password, setPw] = useState(''), [error, setError] = useState('');
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad = check(email, password);
    if (bad) return setError(bad);
    try {
      const r = await api.post(data?.needed ? '/auth/setup' : '/auth/login', { email, password });
      localStorage.setItem('session', JSON.stringify(r.data)); location.assign('/');
    } catch (err) { setError(errorText(err)); }
  };
  return <div className="flex min-h-screen items-center justify-center bg-ink-950 p-4">
    <form onSubmit={go} noValidate className="card w-full max-w-sm space-y-4">
      <h1 className="text-2xl font-bold">{data?.needed ? 'Create admin account' : 'Log in to FraudGuard'}</h1>
      <label className="block text-sm">Email<input className="input mt-1" type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label className="block text-sm">Password<input className="input mt-1" type="password" value={password} onChange={e => setPw(e.target.value)} /></label>
      {error && <Alert>{error}</Alert>}
      <button className="btn w-full justify-center">{data?.needed ? 'Create account' : 'Log in'}</button>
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
  const pdf = async () => {
    setError('');
    try {
      const { data } = await api.get<Record<string, string | number | null>[]>('/report', { params: { from, to, type, format: 'json' } });
      const doc = new jsPDF({ orientation: 'landscape' });
      doc.text('FraudGuard report', 14, 15);
      doc.setFontSize(10);
      doc.text(`${data.length} transactions. From ${from || 'start'} to ${to || 'today'} (UTC). Created ${new Date().toLocaleString()}`, 14, 22);
      autoTable(doc, {
        startY: 27, styles: { fontSize: 8 },
        head: [['ID', 'Checked (UTC)', 'Amount', 'Result', 'Fraud %', 'Checked by', 'Verdict', 'Note', 'Reviewed by']],
        body: data.map(r => [r.id, r.created_at, r.amount, r.prediction, r.fraud_probability === null ? 'N/A' : (Number(r.fraud_probability) * 100).toFixed(1), r.checked_by, r.verdict, r.note, r.reviewed_by].map(v => String(v ?? ''))),
      });
      doc.save('fraud-report.pdf');
    } catch (e) { setError(errorText(e)); }
  };
  return <><PageHeader title="Reports" text="Download results as a PDF or CSV file. Dates are in UTC." />
    <div className="card max-w-sm space-y-4">
      <label className="block text-sm">From<input className="input mt-1" type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label className="block text-sm">To<input className="input mt-1" type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
      <label className="block text-sm">Include<select className="input mt-1" value={type} onChange={e => setType(e.target.value)}><option value="flagged">Fraudulent only</option><option value="all">All transactions</option></select></label>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2"><button className="btn" onClick={pdf}>Download PDF</button><button className="btn-ghost" onClick={download}>Download CSV</button></div>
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
    <ul className="card divide-y divide-line">{list.map(u => <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
      <span>{u.email} ({u.role})</span>{u.email !== session()?.email && <button className="text-high" onClick={() => act(() => api.delete(`/users/${u.id}`))}>Remove</button>}{u.email !== session()?.email && <Reset id={u.id} />}</li>)}</ul></>;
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

function Reset({ id }: { id: number }) {
  const [password, setPw] = useState(''), [msg, setMsg] = useState('');
  const save = async () => {
    try { await api.post(`/users/${id}/password`, { password }); setPw(''); setMsg('Password reset'); }
    catch (e) { setMsg(errorText(e)); }
  };
  return <div className="flex w-full flex-wrap items-center gap-2">
    <input className="input max-w-xs" type="password" autoComplete="new-password" aria-label="New password" placeholder="New password" value={password} onChange={e => setPw(e.target.value)} />
    <button className="btn-ghost" onClick={save}>Reset password</button><span role="status">{msg}</span></div>;
}

function PasswordInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false);
  return <label className="block text-sm">{label}<div className="relative mt-1">
    <input className="input pr-10" type={show ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} />
    <button type="button" onClick={() => setShow(s => !s)} aria-label={`${show ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-pressed={show}
      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600">
      {show ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  </div></label>;
}

export function Account() {
  const [current, setCurrent] = useState(''), [password, setPw] = useState(''), [again, setAgain] = useState(''), [msg, setMsg] = useState('');
  const save = async () => {
    if (password !== again) return setMsg('The new passwords do not match');
    try { await api.post('/auth/password', { current, password }); setCurrent(''); setPw(''); setAgain(''); setMsg('Password changed'); }
    catch (e) { setMsg(errorText(e)); }
  };
  const fields: [string, string, (v: string) => void][] = [['Current password', current, setCurrent], ['New password', password, setPw], ['Type new password again', again, setAgain]];
  return <><PageHeader title="Change password" text="Use 8 or more characters with a letter and a number." />
    <div className="card max-w-sm space-y-4">
      {fields.map(([label, value, set]) => <PasswordInput key={label} label={label} value={value} onChange={set} />)}
      <p role="status" className="text-sm">{msg}</p>
      <button className="btn" onClick={save}>Change password</button>
    </div></>;
}

export function Activity() {
  const [page, setPage] = useState(1);
  const { data, error } = useApi<{ rows: { id: number; email: string; action: string; at: string }[]; page: number; pages: number; total: number }>(`/activity?page=${page}`, true);
  return <><PageHeader title="Activity log" text="Recorded actions, newest first." />
    {!data ? <State error={error} /> : <>
      {!data.rows.length
        ? <EmptyState title="No activity yet" text="Actions such as logins, checks, and reviews will appear here." />
        : <ul className="card divide-y divide-line">{data.rows.map(a => <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
            <span>{a.email}: {a.action}</span><span className="text-slate-500">{new Date(a.at).toLocaleString()}</span></li>)}</ul>}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
        <span>Page {data.page} of {data.pages} · {data.total} records</span>
        <div className="flex gap-2">
          <button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} />Previous</button>
          <button className="btn-ghost" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next<ChevronRight size={16} /></button>
        </div>
      </div>
    </>}</>;
}

export function ReviewSummary() {
  const { data, error } = useApi<{ pending: number; confirmed: number; falseAlarm: number }>('/review-summary');
  if (!data) return error ? <Alert>{error}</Alert> : null;
  const done = data.confirmed + data.falseAlarm;
  return <div className="card"><h2 className="mb-2 font-semibold">Case reviews</h2>
    <p className="text-sm">Pending: {data.pending}. Confirmed fraud: {data.confirmed}. False alarm: {data.falseAlarm}.</p>
    {done > 0 && <p className="mt-1 text-sm text-slate-500">{Math.round(data.confirmed / done * 100)}% of reviewed warnings were real fraud.</p>}
  </div>;
}
