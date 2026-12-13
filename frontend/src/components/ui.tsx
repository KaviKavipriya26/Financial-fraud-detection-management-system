import { createContext, useCallback, useContext, useState, type ReactElement, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, AlertCircle, CheckCircle2, ChevronRight, FlaskConical, Inbox, Info, Percent, ShieldAlert, ShieldCheck, type LucideIcon } from 'lucide-react';
import { riskOf, score, TONE } from '../lib/risk';
import type { Group, PredictionResult, Stats, Transaction } from '../types';

type Scored = Pick<Transaction, 'prediction' | 'fraud_probability'>;

/* ---------- formatting ---------- */
// Very small or very large probabilities are not rounded to 0% or 100%, which would suggest absolute certainty
export const percent = (p: number | null) =>
  p === null ? 'N/A' : p > 0 && p < 0.0001 ? '<0.01%' : p < 1 && p > 0.9999 ? '>99.99%' : `${(p * 100).toFixed(2)}%`;
export const money = (n: number) => Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// SQLite stores UTC without a timezone marker, so mark it as UTC before showing local time
export const date = (s: string) =>
  new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s.replace(' ', 'T') + 'Z').toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/* ---------- toasts ---------- */
type ToastKind = 'ok' | 'error';
const ToastContext = createContext<(msg: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; kind: ToastKind }[]>([]);
  const push = useCallback((msg: string, kind: ToastKind = 'ok') => {
    const id = Date.now() + Math.random();
    setItems(s => [...s, { id, msg, kind }]);
    setTimeout(() => setItems(s => s.filter(x => x.id !== id)), 4500);
  }, []);
  return <ToastContext.Provider value={push}>
    {children}
    <div aria-live="polite" className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2">
      {items.map(t => <div key={t.id} className={`flex items-start gap-2 rounded-lg border bg-white px-4 py-3 text-sm shadow-lg ${t.kind === 'error' ? 'border-high/40' : 'border-safe/40'}`}>
        {t.kind === 'error' ? <ShieldAlert size={18} className="mt-0.5 shrink-0 text-high" /> : <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-safe" />}
        <span>{t.msg}</span>
      </div>)}
    </div>
  </ToastContext.Provider>;
}

/* ---------- layout pieces ---------- */
export const PageHeader = ({ title, text, children }: { title: string; text?: string; children?: ReactNode }) =>
  <div className="flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className="text-2xl font-bold">{title}</h1>
      {text && <p className="mt-1 text-sm text-slate-500">{text}</p>}
    </div>
    {children}
  </div>;

export const EmptyState = ({ icon: Icon = Inbox, title, text, action }: { icon?: LucideIcon; title: string; text?: string; action?: ReactNode }) =>
  <div className="card flex flex-col items-center py-10 text-center">
    <div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-500"><Icon size={22} /></div>
    <p className="font-semibold text-slate-800">{title}</p>
    {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>;

// Loading skeleton, or an error message when `error` is given
export const State = ({ error }: { error?: string }) => error
  ? <div role="alert" className="card flex items-start gap-3 border-high/30 bg-high-soft/60">
      <AlertCircle size={20} className="mt-0.5 shrink-0 text-high" />
      <div><p className="font-semibold text-high">Something went wrong</p><p className="text-sm text-slate-700">{error}</p></div>
    </div>
  : <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-24 !rounded-xl" />)}</div>
      <div className="skeleton h-64 !rounded-xl" />
    </div>;

export const Alert = ({ children }: { children: ReactNode }) =>
  <div role="alert" className="flex items-start gap-2 rounded-lg border border-high/30 bg-high-soft px-3 py-2.5 text-sm text-high">
    <AlertCircle size={18} className="mt-0.5 shrink-0" /><span>{children}</span>
  </div>;

/* ---------- risk display ---------- */
export const Badge = ({ value }: { value: string }) => value === 'Fraudulent'
  ? <span className="inline-flex items-center gap-1 rounded-full bg-high-soft px-2.5 py-1 text-xs font-semibold text-high"><ShieldAlert size={14} />Fraudulent</span>
  : <span className="inline-flex items-center gap-1 rounded-full bg-safe-soft px-2.5 py-1 text-xs font-semibold text-safe"><ShieldCheck size={14} />Genuine</span>;

export const RiskBar = ({ t }: { t: Scored }) => {
  const level = riskOf(t);
  return <div className="flex items-center gap-2">
    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full ${TONE[level].bar}`} style={{ width: `${Math.max(score(t) * 100, 2)}%` }} /></div>
    <span className="w-14 text-xs text-slate-600">{percent(t.fraud_probability)}</span>
    <span className={`text-xs font-semibold ${TONE[level].text}`}>{level}</span>
  </div>;
};

// Semi-circle dial: green / amber / red zones with a needle at the fraud probability
export function Gauge({ t }: { t: Scored }) {
  const level = riskOf(t);
  const p = score(t);
  const cx = 110, cy = 108, r = 88;
  const pt = (v: number, rad = r) => { const a = Math.PI * (1 - v); return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)]; };
  const arc = (a: number, b: number) => { const [x1, y1] = pt(a), [x2, y2] = pt(b); return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
  const [nx, ny] = pt(p, 68);
  return <div className="mx-auto w-56">
    <svg viewBox="0 0 220 124" role="img" aria-label={`Fraud risk ${level}, probability ${percent(t.fraud_probability)}`}>
      <path d={arc(0, 0.295)} stroke={TONE.Low.hex} strokeWidth={14} fill="none" opacity={level === 'Low' ? 1 : 0.35} />
      <path d={arc(0.305, 0.695)} stroke={TONE.Medium.hex} strokeWidth={14} fill="none" opacity={level === 'Medium' ? 1 : 0.35} />
      <path d={arc(0.705, 1)} stroke={TONE.High.hex} strokeWidth={14} fill="none" opacity={level === 'High' ? 1 : 0.35} />
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#0C1524" strokeWidth={3} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={6} fill="#0C1524" />
    </svg>
    <p className="-mt-1 text-center font-display text-3xl font-bold text-ink-950">{percent(t.fraud_probability)}</p>
    <p className={`text-center text-sm font-semibold ${TONE[level].text}`}>{level} risk</p>
  </div>;
}

// Small "i" button that shows an explanation on hover, keyboard focus or tap
export const Tip = ({ text, align = 'left' }: { text: string; align?: 'left' | 'right' }) =>
  <span className="group relative ml-1 inline-flex align-middle">
    <button type="button" aria-label={text} className="rounded-full text-slate-400 transition-colors hover:text-brand focus-visible:text-brand"><Info size={14} /></button>
    <span role="tooltip" className={`pointer-events-none invisible absolute bottom-full z-20 mb-2 w-60 max-w-[75vw] rounded-lg bg-ink-950 px-3 py-2 text-left text-xs font-normal leading-snug text-white opacity-0 shadow-lg transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 ${align === 'right' ? 'right-0' : 'left-0'}`}>{text}</span>
  </span>;

// Prediction result for one transaction. Probabilities are shown only when the model returned one.
export const ResultCard = ({ r }: { r: PredictionResult }) => {
  const fraud = r.prediction === 'Fraudulent';
  const p = r.fraud_probability;
  const facts: [string, string][] = [
    ['Transaction amount', money(r.amount)],
    ['Status', fraud ? 'Potential fraud' : 'Genuine'],
    ['Transaction ID', r.id === null ? 'Not saved (sample data)' : `#${r.id}`],
    ['Predicted on', date(r.created_at)],
  ];
  return <div role="status" className={`card space-y-5 border-2 ${fraud ? 'border-high/50' : 'border-safe/50'}`}>
    <div className={`-m-5 mb-0 flex items-center gap-3 rounded-t-xl px-5 py-4 ${fraud ? 'bg-high-soft text-high' : 'bg-safe-soft text-safe'}`}>
      {fraud ? <ShieldAlert size={28} /> : <ShieldCheck size={28} />}
      <div>
        <p className="font-display text-lg font-bold leading-tight">{fraud ? 'Potential Fraud Transaction' : 'Genuine Transaction'}</p>
        <p className="text-xs">Predicted by the trained model</p>
      </div>
    </div>
    {r.id === null && <p className="flex items-center gap-2 rounded-lg bg-mid-soft px-3 py-2 text-xs font-medium text-mid"><FlaskConical size={14} />Sample data. This result was not saved to History.</p>}
    {p !== null ? <>
      <Gauge t={r} />
      <div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-200" aria-hidden>
          <div className="bg-safe" style={{ width: `${(1 - p) * 100}%` }} /><div className="bg-high" style={{ width: `${p * 100}%` }} />
        </div>
        <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
          <div><dt className="flex items-center text-slate-500"><span className="mr-1.5 h-2 w-2 rounded-full bg-safe" />Genuine probability<Tip text="Calculated as 100% minus the fraud probability. The model gives two probabilities that add up to 100%." /></dt><dd className="font-semibold text-safe">{percent(1 - p)}</dd></div>
          <div><dt className="flex items-center text-slate-500"><span className="mr-1.5 h-2 w-2 rounded-full bg-high" />Fraud probability<Tip text="Probability of the fraud class, taken directly from the model." align="right" /></dt><dd className="font-semibold text-high">{percent(p)}</dd></div>
        </dl>
      </div>
    </> : <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">This model does not provide probability scores, so only the predicted class is shown.</p>}
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-sm">
      {facts.map(([k, v]) => <div key={k}><dt className="text-slate-500">{k}</dt><dd className="font-semibold text-ink-950">{v}</dd></div>)}
    </dl>
    {r.id !== null && <Link className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline" to={`/history/${r.id}`}>View in transaction history<ChevronRight size={16} /></Link>}
  </div>;
};

/* ---------- stats ---------- */
export const StatCards = ({ s }: { s: Stats }) => {
  const items: [string, string | number, LucideIcon, string][] = [
    ['Total transactions', s.total.toLocaleString(), Activity, 'bg-brand-soft text-brand'],
    ['Genuine', s.genuine.toLocaleString(), ShieldCheck, 'bg-safe-soft text-safe'],
    ['Fraudulent', s.fraud.toLocaleString(), ShieldAlert, 'bg-high-soft text-high'],
    ['Fraud rate', `${s.fraudPercentage.toFixed(2)}%`, Percent, 'bg-mid-soft text-mid'],
  ];
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
    {items.map(([label, value, Icon, tone]) =>
      <div className="card flex items-center gap-4" key={label}>
        <div className={`rounded-lg p-2.5 ${tone}`}><Icon size={22} /></div>
        <div><p className="text-sm text-slate-500">{label}</p><p className="font-display text-2xl font-bold text-ink-950">{value}</p></div>
      </div>)}
  </div>;
};

/* ---------- table ---------- */
export const Table = ({ rows }: { rows: Transaction[] }) => !rows.length
  ? <EmptyState title="No transactions found" text="Run a check on the Fraud detection page and the result will appear here."
      action={<Link className="btn" to="/detect">Check a transaction</Link>} />
  : <div className="card overflow-hidden p-0"><div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-left text-sm">
        <thead className="bg-slate-50 text-slate-500"><tr>
          {['ID', 'Amount', 'Result', 'Fraud risk', 'Checked'].map(h => <th scope="col" className="px-4 py-3 font-medium" key={h}>{h}</th>)}
          <th scope="col" className="px-4 py-3"><span className="sr-only">Details</span></th>
        </tr></thead>
        <tbody className="divide-y divide-line">{rows.map(t =>
          <tr key={t.id} className={t.prediction === 'Fraudulent' ? 'bg-high-soft/50' : 'hover:bg-slate-50'}>
            <td className="px-4 py-3 font-medium text-ink-950">#{t.id}</td>
            <td className="px-4 py-3">{money(t.amount)}</td>
            <td className="px-4 py-3"><Badge value={t.prediction} /></td>
            <td className="px-4 py-3"><RiskBar t={t} /></td>
            <td className="px-4 py-3 text-slate-500">{date(t.created_at)}</td>
            <td className="px-4 py-3 text-right"><Link className="inline-flex items-center gap-0.5 font-medium text-brand hover:underline" to={`/history/${t.id}`} aria-label={`View transaction ${t.id}`}>View<ChevronRight size={16} /></Link></td>
          </tr>)}
        </tbody>
      </table>
    </div></div>;

/* ---------- charts ---------- */
const GENUINE = '#0F7B80', FRAUD = '#C9283E';
const axis = { tick: { fontSize: 12, fill: '#64748B' }, axisLine: false, tickLine: false } as const;
const tooltip = { contentStyle: { borderRadius: 8, border: '1px solid #E2E7EE', fontSize: 13 } };

export const Box = ({ title, children, className = '' }: { title: string; children: ReactElement; className?: string }) =>
  <div className={`card ${className}`}><h2 className="mb-3 text-base font-semibold">{title}</h2><ResponsiveContainer width="100%" height={240}>{children}</ResponsiveContainer></div>;

export const Split = ({ s, className }: { s: Stats; className?: string }) => (
  <Box title="Fraud vs genuine" className={className}><PieChart>
    <Pie data={[{ name: 'Genuine', value: s.genuine }, { name: 'Fraudulent', value: s.fraud }]} dataKey="value" innerRadius={58} outerRadius={88} paddingAngle={2} stroke="none">
      <Cell fill={GENUINE} /><Cell fill={FRAUD} />
    </Pie><Tooltip {...tooltip} /><Legend iconType="circle" />
  </PieChart></Box>
);

export const Bars = ({ title, data, className }: { title: string; data: Group[]; className?: string }) => (
  <Box title={title} className={className}><BarChart data={data}>
    <CartesianGrid vertical={false} stroke="#E2E7EE" /><XAxis dataKey="label" {...axis} /><YAxis allowDecimals={false} {...axis} />
    <Tooltip {...tooltip} cursor={{ fill: '#F1F4F8' }} /><Legend iconType="circle" />
    <Bar dataKey="genuine" name="Genuine" fill={GENUINE} radius={[4, 4, 0, 0]} /><Bar dataKey="fraud" name="Fraudulent" fill={FRAUD} radius={[4, 4, 0, 0]} />
  </BarChart></Box>
);

export const Lines = ({ title, data, keys, className }: { title: string; data: Group[]; keys: ('fraud' | 'amount')[]; className?: string }) => (
  <Box title={title} className={className}><LineChart data={data}>
    <CartesianGrid vertical={false} stroke="#E2E7EE" /><XAxis dataKey="label" {...axis} /><YAxis {...axis} />
    <Tooltip {...tooltip} /><Legend iconType="circle" />
    {keys.map(k => <Line key={k} dataKey={k} name={k === 'fraud' ? 'Fraud cases' : 'Total amount'} stroke={k === 'fraud' ? FRAUD : GENUINE} strokeWidth={2.5} dot={{ r: 3 }} />)}
  </LineChart></Box>
);
