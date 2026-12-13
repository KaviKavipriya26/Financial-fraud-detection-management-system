import { ChangeEvent, DragEvent, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { FileUp, Loader2, Square } from 'lucide-react';
import { api, errorText } from '../services/api';
import { Alert, Table, useToast } from './ui';
import type { Transaction } from '../types';

const LIMIT = 100;
const cells = (line: string) => line.split(',').map(c => c.replace(/"/g, '').trim());

export default function Upload({ names }: { names: string[] }) {
  const [rows, setRows] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const toast = useToast();

  useEffect(() => () => controller.current?.abort(), []);

  const stop = () => controller.current?.abort();

  const run = async (file: File) => {
    const ctrl = new AbortController();
    controller.current = ctrl;
    setRows([]); setTotal(0); setError(''); setBusy(true);
    const done: Transaction[] = [];
    let rowCount = 0;
    try {
      // Read only the start of the file, so a large dataset does not freeze the page
      const lines = (await file.slice(0, 500000).text()).split(/\r?\n/).filter(l => l.trim());
      if (ctrl.signal.aborted) return;
      const header = cells(lines[0] ?? '');
      const hasHeader = header.includes('Amount');
      const data = lines.slice(hasHeader ? 1 : 0, (hasHeader ? 1 : 0) + LIMIT);
      if (!data.length) throw new Error('The file has no data rows.');
      rowCount = data.length;
      setTotal(rowCount);
      for (const [i, line] of data.entries()) {
        if (ctrl.signal.aborted) break;
        const parts = cells(line);
        const body = Object.fromEntries(names.map((n, j) => {
          const value = parts[hasHeader ? header.indexOf(n) : j];
          if (!value || !Number.isFinite(Number(value))) throw new Error(`Row ${i + 1}: ${n} is missing or not a number.`);
          return [n, Number(value)];
        }));
        done.push((await api.post<Transaction>('/transactions/predict', body, { signal: ctrl.signal })).data);
        setRows([...done]);
      }
      if (ctrl.signal.aborted) {
        toast(`Stopped after checking ${done.length} of ${rowCount} rows`, 'ok');
      } else {
        const f = done.filter(r => r.prediction === 'Fraudulent').length;
        toast(`${done.length} rows checked, ${f} flagged as fraudulent`, f ? 'error' : 'ok');
      }
    } catch (err) {
      if (ctrl.signal.aborted || axios.isCancel(err)) {
        toast(`Stopped after checking ${done.length} of ${rowCount} rows`, 'ok');
      } else {
        setError(err instanceof Error && !('response' in err) ? err.message : errorText(err));
      }
    } finally {
      if (controller.current === ctrl) controller.current = null;
      setBusy(false);
    }
  };

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target, file = input.files?.[0];
    if (file) run(file).finally(() => { input.value = ''; });
  };
  const drop = (e: DragEvent) => {
    e.preventDefault(); setDrag(false);
    const file = e.dataTransfer.files?.[0];
    if (file && !busy) run(file);
  };

  const frauds = rows.filter(r => r.prediction === 'Fraudulent').length;
  return <div className="space-y-4">
    <label className="block cursor-pointer">
      <input className="peer sr-only" type="file" accept=".csv" disabled={busy} onChange={pick} />
      <div onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={drop}
        className={`flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand ${drag ? 'border-brand bg-brand-soft' : 'border-slate-300 bg-white hover:border-brand'} ${busy ? 'opacity-60' : ''}`}>
        <div className="mb-3 rounded-full bg-brand-soft p-3 text-brand">{busy ? <Loader2 size={24} className="animate-spin" /> : <FileUp size={24} />}</div>
        <p className="font-semibold text-ink-950">{busy ? 'Checking transactions…' : 'Drop a CSV file here, or click to choose one'}</p>
        <p className="mt-1 text-sm text-slate-500">Columns: Time, V1–V28, Amount. The first {LIMIT} rows are checked.</p>
      </div>
    </label>

    {busy && <div className="card">
      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
        <span>Checking row {Math.min(rows.length + 1, total)} of {total}</span>
        <div className="flex items-center gap-3">
          <span className="text-slate-500">{rows.length} done</span>
          <button type="button" onClick={stop} className="btn-ghost px-2.5 py-1 text-xs text-high hover:border-high/40 hover:bg-high-soft">
            <Square size={12} className="fill-current" />Stop
          </button>
        </div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={rows.length}>
        <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${total ? (rows.length / total) * 100 : 0}%` }} />
      </div>
    </div>}
    {error && <Alert>{error}</Alert>}
    {rows.length > 0 && <>
      <div className="grid grid-cols-3 gap-3">
        <div className="card"><p className="text-sm text-slate-500">Checked</p><p className="font-display text-2xl font-bold">{rows.length}</p></div>
        <div className="card"><p className="text-sm text-slate-500">Flagged fraudulent</p><p className={`font-display text-2xl font-bold ${frauds ? 'text-high' : 'text-safe'}`}>{frauds}</p></div>
        <div className="card"><p className="text-sm text-slate-500">Genuine</p><p className="font-display text-2xl font-bold text-safe">{rows.length - frauds}</p></div>
      </div>
      <Table rows={[...rows].reverse()} />
    </>}
  </div>;
}
