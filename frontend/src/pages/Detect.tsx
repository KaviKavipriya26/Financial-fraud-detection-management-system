import { useEffect, useRef, useState } from 'react';
import { FileUp, Loader2, ScanSearch, TextCursorInput, type LucideIcon } from 'lucide-react';
import { api, errorDetail } from '../services/api';
import { Alert, PageHeader, ResultCard, useToast } from '../components/ui';
import TransactionForm from '../components/TransactionForm';
import Upload from '../components/Upload';
import { FIELDS } from '../lib/transaction';
import type { PredictionResult } from '../types';

type Tab = 'single' | 'upload';
const tabs: [Tab, string, LucideIcon][] = [['single', 'Single transaction', TextCursorInput], ['upload', 'Upload CSV', FileUp]];

function friendly(err: unknown) {
  const { status, code, message } = errorDetail(err);
  if (code === 'ECONNABORTED') return 'The model took too long to respond. Try again in a moment.';
  if (status === undefined) return 'Cannot reach the backend. Check that it is running on port 5000.';
  if (status === 503) return `The model could not make a prediction. ${message ?? ''} Check that backend/ml/fraud_model.pkl exists and the Python packages are installed.`.trim();
  return message ?? 'Something unexpected went wrong. Please try again.';
}

export default function Detect() {
  const [tab, setTab] = useState<Tab>('single');
  const [result, setResult] = useState<PredictionResult>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inflight = useRef(false);           // blocks double submits, so one click never saves two rows
  const panel = useRef<HTMLDivElement>(null);
  const toast = useToast();

  useEffect(() => { if (busy || result || error) panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [busy, result, error]);

  const edit = () => { setResult(undefined); setError(''); };

  const run = async (body: Record<string, number>, isSample: boolean) => {
    if (inflight.current) return;
    inflight.current = true;
    setBusy(true); setError(''); setResult(undefined);
    try {
      // Same endpoint and same trained model for every check. Sample data is scored but not stored.
      const { data } = await api.post<Omit<PredictionResult, 'saved'>>(`/transactions/predict${isSample ? '?save=false' : ''}`, body);
      const r: PredictionResult = { ...data, id: data.id ?? null, saved: data.id != null };
      setResult(r);
      toast(r.prediction === 'Fraudulent' ? 'Potential fraud transaction detected' : 'Transaction looks genuine', r.prediction === 'Fraudulent' ? 'error' : 'ok');
    } catch (err) {
      const msg = friendly(err);
      setError(msg); toast('Prediction failed', 'error');
    }
    inflight.current = false;
    setBusy(false);
  };

  return <>
    <PageHeader title="Fraud detection" text="Check one transaction or a whole file. Real checks are saved to History." />
    <div role="tablist" aria-label="Input method" className="inline-flex rounded-lg border border-line bg-white p-1">
      {tabs.map(([id, label, Icon]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
        className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${tab === id ? 'bg-ink-950 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
        <Icon size={16} />{label}</button>)}
    </div>

    {/* Both tabs stay mounted so typed values and upload results survive switching tabs */}
    <div className={tab === 'single' ? 'grid items-start gap-4 lg:grid-cols-3' : 'hidden'}>
      <div className="lg:col-span-2"><TransactionForm busy={busy} checked={!!result} onEdit={edit} onSubmit={run} /></div>
      <div ref={panel} className="lg:sticky lg:top-8" aria-live="polite">
        {busy ? <div className="card space-y-4 text-center" aria-busy="true">
            <Loader2 size={28} className="mx-auto animate-spin text-brand" />
            <p className="font-medium text-ink-950">Running the model…</p>
            <p className="text-sm text-slate-500">The first check can take a few seconds while the model loads.</p>
            <div className="skeleton mx-auto h-24 w-48" />
          </div>
        : error ? <div className="space-y-3"><Alert>{error}</Alert><p className="px-1 text-sm text-slate-500">Nothing was saved. Fix the problem and press Check transaction again.</p></div>
        : result ? <ResultCard r={result} />
        : <div className="card border-dashed text-center text-sm text-slate-500"><ScanSearch className="mx-auto mb-2 text-slate-400" size={28} />
            The prediction appears here after you check a transaction. All {FIELDS.length} values are sent to the trained model.</div>}
      </div>
    </div>
    <div className={tab === 'upload' ? '' : 'hidden'}><Upload names={FIELDS} /></div>
  </>;
}
