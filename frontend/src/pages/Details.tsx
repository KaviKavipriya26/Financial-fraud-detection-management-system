import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { CaseReview } from './Extra';
import { useApi } from '../services/api';
import { ADVICE, riskOf, TONE } from '../lib/risk';
import { Badge, date, Gauge, money, PageHeader, State } from '../components/ui';
import type { Transaction } from '../types';

export default function Details() {
  const { id } = useParams();
  const { data: t, error } = useApi<Transaction>(`/transactions/${id}`);
  const [showV, setShowV] = useState(false);
  const back = <Link to="/history" className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"><ArrowLeft size={16} />Transaction history</Link>;
  if (!t) return <>{back}<State error={error} /></>;
  const level = riskOf(t);
  const facts: [string, string][] = [['Amount', money(t.amount)], ['Time since first transaction', `${t.transaction_time} s`], ['Checked on', date(t.created_at)]];
  return <>
    {back}
    <PageHeader title={`Transaction #${t.id}`}><Badge value={t.prediction} /></PageHeader>
    <div className="grid gap-4 md:grid-cols-5">
      <div className="card flex flex-col justify-center md:col-span-2"><Gauge t={t} /></div>
      <div className="card space-y-4 md:col-span-3">
        <p className={`rounded-lg px-3 py-2 text-sm font-medium ${TONE[level].soft} ${TONE[level].text}`}>{ADVICE[level]}</p>
        <dl className="grid gap-4 sm:grid-cols-3">{facts.map(([k, v]) => <div key={k}><dt className="text-sm text-slate-500">{k}</dt><dd className="font-semibold text-ink-950">{v}</dd></div>)}</dl>
      </div>
    </div>
    <CaseReview key={t.id} id={t.id} />
    <div className="card">
      <button className="flex w-full items-center justify-between text-left font-display font-semibold text-ink-950" aria-expanded={showV} onClick={() => setShowV(!showV)}>
        Model features V1–V28<ChevronDown size={18} className={showV ? 'rotate-180' : ''} />
      </button>
      {showV && <dl className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
        {Array.from({ length: 28 }, (_, i) => <div key={i}><dt className="text-slate-500">V{i + 1}</dt><dd className="break-all">{t[`v${i + 1}`]}</dd></div>)}
      </dl>}
    </div>
  </>;
}
