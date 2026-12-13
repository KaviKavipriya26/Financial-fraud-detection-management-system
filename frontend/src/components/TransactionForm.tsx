import { FormEvent, useMemo, useState } from 'react';
import { AlertCircle, ChevronDown, ClipboardPaste, FlaskConical, Loader2, RotateCcw, ScanSearch } from 'lucide-react';
import { Tip } from './ui';
import { FIELDS, SAMPLE, SCREEN_ORDER, toPayload, V_GROUPS, validateField, type Values } from '../lib/transaction';

// Made-up values that the model flags as fraud. Not a real transaction.
const FRAUD_SAMPLE: Values = {
  ...Object.fromEntries(FIELDS.map(n => [n, '0'])),
  Time: '406', Amount: '1', V1: '-2.3', V2: '2', V3: '-5', V4: '4', V7: '-4', V9: '-2.8', V10: '-6',
  V11: '4', V12: '-7', V14: '-9', V16: '-5', V17: '-9', V18: '-3',
};

interface Props {
  busy: boolean;
  checked: boolean;                       // this exact input was already checked
  onEdit: () => void;                     // any change clears the previous result
  onSubmit: (payload: Record<string, number>, isSample: boolean) => void;
}

const sampleHint = (n: string) => (n in SAMPLE ? `e.g. ${SAMPLE[n]}` : '');

function Field({ name, label, tip, help, value, error, big, align, onChange, onBlur }: {
  name: string; label: string; tip?: string; help?: string; value: string; error?: string | null; big?: boolean;
  align?: 'left' | 'right'; onChange: (v: string) => void; onBlur: () => void;
}) {
  const id = `f-${name}`;
  return <div>
    <label htmlFor={id} className={big ? 'text-sm font-medium text-slate-800' : 'text-xs font-medium text-slate-600'}
      title={big ? undefined : `${name}: anonymised PCA component (a number, may be negative)`}>
      {label}{big && <span className="text-high" aria-hidden> *</span>}
    </label>
    {tip && <Tip text={tip} align={align} />}
    <input id={id} className={`input mt-1 ${error ? '!border-high' : ''}`} type="text" inputMode="decimal" autoComplete="off" spellCheck={false}
      placeholder={sampleHint(name)} value={value} aria-required aria-invalid={!!error} aria-describedby={`${id}-msg`}
      onChange={e => onChange(e.target.value)} onBlur={onBlur} />
    <p id={`${id}-msg`} className={`mt-1 flex items-start gap-1 text-xs ${error ? 'text-high' : 'text-slate-500'}`}>
      {error ? <><AlertCircle size={13} className="mt-px shrink-0" />{error}</> : help}
    </p>
  </div>;
}

export default function TransactionForm({ busy, checked, onEdit, onSubmit }: Props) {
  const [values, setValues] = useState<Values>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [attempted, setAttempted] = useState(false);
  const [sample, setSample] = useState(false);
  const [open, setOpen] = useState([false, false, false, false]);
  const [pasteOpen, setPasteOpen] = useState(true);
  const [pasted, setPasted] = useState('');
  const [pasteMsg, setPasteMsg] = useState<{ ok: boolean; text: string }>();

  const [advanced, setAdvanced] = useState(false);
  const [csv, setCsv] = useState<string[]>([]);

  const errors = useMemo(() => Object.fromEntries(FIELDS.map(n => [n, validateField(n, values[n])])) as Record<string, string | null>, [values]);
  const shown = (n: string) => (attempted || touched[n] ? errors[n] : null);
  const filled = (names: string[]) => names.filter(n => (values[n] ?? '').trim() !== '').length;

  const setField = (n: string, v: string) => { setValues(s => ({ ...s, [n]: v })); setSample(false); onEdit(); };
  const blur = (n: string) => setTouched(s => ({ ...s, [n]: true }));

  const loadSample = (data: Values) => {
    setValues({ ...data }); setSample(true); setTouched({}); setAttempted(false);
    setPasted(''); setPasteMsg(undefined); onEdit();
  };
  const reset = () => {
    setValues({}); setSample(false); setTouched({}); setAttempted(false); setOpen([false, false, false, false]);
    setPasted(''); setPasteMsg(undefined); onEdit();
  };

  // A dataset row is Time, V1..V28, Amount, with an optional Class column that is ignored
  const paste = (text: string) => {
    setPasted(text);
    if (!text.trim()) { setPasteMsg(undefined); return; }
    const parts = text.trim().split(/[,\t]/).map(p => p.replace(/"/g, '').trim());
    if (parts.length !== 30 && parts.length !== 31) {
      setPasteMsg({ ok: false, text: `Found ${parts.length} values. Paste one row with 30 values (31 if it ends with Class).` });
      return;
    }
    setValues(Object.fromEntries(FIELDS.map((n, i) => [n, parts[i]])));
    setTouched(Object.fromEntries(FIELDS.map(n => [n, true])));
    setSample(false); onEdit();
    setPasteMsg({ ok: true, text: parts.length === 31 ? 'Row loaded. The Class value was ignored.' : 'Row loaded.' });
  };

  // Lists the first 100 data rows of a CSV in the order Time, V1..V28, Amount, Class
  const pickFile = async (file?: File) => {
    if (!file) return;
    const lines = (await file.slice(0, 500000).text()).split(/\r?\n/).filter(l => l.trim());
    setCsv(lines.filter(l => !l.includes('Amount')).slice(0, 100));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy || checked) return;
    setAttempted(true);
    const bad = SCREEN_ORDER.filter(n => errors[n]);
    if (bad.length) {
      if (bad.some(n => n.startsWith('V'))) setAdvanced(true);
      setOpen(o => o.map((x, i) => x || V_GROUPS[i].some(n => bad.includes(n))));
      requestAnimationFrame(() => document.getElementById(`f-${bad[0]}`)?.focus());
      return;
    }
    onSubmit(toPayload(values), sample);
  };

  const allOpen = open.every(Boolean);
  return <form onSubmit={submit} noValidate className={`card space-y-5 ${sample ? 'border-mid/50' : ''}`} aria-label="Transaction details">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold">Transaction details
          {sample && <span className="inline-flex items-center gap-1 rounded-full bg-mid-soft px-2.5 py-0.5 text-xs font-semibold text-mid"><FlaskConical size={13} />Sample data</span>}
        </h2>
        <p className="text-sm text-slate-500">All 30 values are required by the model. Fields marked <span className="text-high">*</span> are the transaction itself.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" onClick={() => loadSample(SAMPLE)} disabled={busy}><FlaskConical size={16} />Genuine sample</button>
        <button type="button" className="btn-ghost" onClick={() => loadSample(FRAUD_SAMPLE)} disabled={busy}><FlaskConical size={16} />Fraud sample</button>
        <button type="button" className="btn-ghost" onClick={reset} disabled={busy}><RotateCcw size={16} />Reset form</button>
      </div>
    </div>

    {sample && <p className="rounded-lg bg-mid-soft px-3 py-2 text-sm text-mid">
      These are illustrative sample values, not a real transaction. The model still scores them, but the result is not saved to History. Edit any value to turn this into real data.
    </p>}

    <div className="grid gap-4 sm:grid-cols-2">
      <Field name="Amount" label="Transaction amount" big value={values.Amount ?? ''} error={shown('Amount')}
        tip="The value of the transaction, in the same currency as the data the model was trained on."
        help="A number of 0 or more, for example 149.62." onChange={v => setField('Amount', v)} onBlur={() => blur('Amount')} />
      <Field name="Time" label="Transaction time (seconds)" big align="right" value={values.Time ?? ''} error={shown('Time')}
        tip="Seconds elapsed between this transaction and the first transaction in the dataset. It is not a clock time."
        help="Seconds since the first transaction, 0 or more." onChange={v => setField('Time', v)} onBlur={() => blur('Time')} />
    </div>

    <div className="rounded-lg border border-line">
      <button type="button" className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-medium" aria-expanded={pasteOpen} onClick={() => setPasteOpen(!pasteOpen)}>
        <span className="flex items-center gap-2"><ClipboardPaste size={16} className="text-brand" />Have a dataset row? Paste it to fill every field</span>
        <ChevronDown size={16} className={pasteOpen ? 'rotate-180' : ''} />
      </button>
      {pasteOpen && <div className="space-y-2 border-t border-line p-4">
        <textarea className="input h-24" aria-label="Dataset row" placeholder="Time, V1 … V28, Amount (a trailing Class value is ignored)" value={pasted} onChange={e => paste(e.target.value)} />
        {pasteMsg && <p className={`text-xs ${pasteMsg.ok ? 'text-safe' : 'text-high'}`}>{pasteMsg.text}</p>}
        <button className="btn" disabled={busy || checked || !pasteMsg?.ok}><ScanSearch size={18} />Detect pasted row</button>
      </div>}
    </div>

    <label className="block text-sm font-medium">Or choose a row from a CSV file
      <input className="input mt-1" type="file" accept=".csv" onChange={e => pickFile(e.target.files?.[0])} />
    </label>
    {csv.length > 0 && <select className="input" aria-label="CSV row" defaultValue="" onChange={e => paste(csv[Number(e.target.value)])}>
      <option value="" disabled>Choose a row</option>
      {csv.map((line, i) => <option key={i} value={i}>Row {i + 1}, amount {line.replace(/"/g, '').split(',')[29]}</option>)}
    </select>}

    <button type="button" className="text-sm font-medium text-brand hover:underline" aria-expanded={advanced} onClick={() => setAdvanced(!advanced)}>
      {advanced ? 'Hide' : 'Show'} advanced fields (V1–V28)
    </button>

    <section hidden={!advanced} aria-labelledby="pca-title" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="pca-title" className="text-base font-semibold">PCA features V1–V28
          <Tip text="Anonymised components produced by PCA from the original card data. They have no business meaning, so copy them exactly from your dataset." /></h3>
        <button type="button" className="text-sm font-medium text-brand hover:underline" onClick={() => setOpen(open.map(() => !allOpen))}>{allOpen ? 'Collapse all' : 'Expand all'}</button>
      </div>
      {V_GROUPS.map((names, i) => {
        const bad = names.filter(n => shown(n)).length;
        const done = filled(names);
        return <div key={i} className={`rounded-lg border ${bad ? 'border-high/50' : 'border-line'}`}>
          <button type="button" className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left" aria-expanded={open[i]} aria-controls={`group-${i}`}
            onClick={() => setOpen(o => o.map((x, j) => (j === i ? !x : x)))}>
            <span className="text-sm font-medium">{names[0]} to {names[names.length - 1]}</span>
            <span className="flex items-center gap-3 text-xs">
              {bad > 0 ? <span className="flex items-center gap-1 font-medium text-high"><AlertCircle size={14} />{bad} to fix</span>
                : <span className={done === names.length ? 'font-medium text-safe' : 'text-slate-500'}>{done} of {names.length} filled</span>}
              <ChevronDown size={16} className={open[i] ? 'rotate-180' : ''} />
            </span>
          </button>
          {open[i] && <div id={`group-${i}`} className="grid grid-cols-2 gap-3 border-t border-line p-4 sm:grid-cols-3 lg:grid-cols-4">
            {names.map(n => <Field key={n} name={n} label={n} value={values[n] ?? ''} error={shown(n)} onChange={v => setField(n, v)} onBlur={() => blur(n)} />)}
          </div>}
        </div>;
      })}
    </section>

    <div className="flex flex-wrap items-center gap-3">
      <button className="btn" disabled={busy || checked}>
        {busy ? <Loader2 size={18} className="animate-spin" /> : <ScanSearch size={18} />}{busy ? 'Running model…' : 'Check transaction'}
      </button>
      {checked && !busy && <p className="text-sm text-slate-500">Already checked. Change a value to run it again.</p>}
    </div>
  </form>;
}