import { BarChart3 } from 'lucide-react';
import { useApi } from '../services/api';
import { Bars, EmptyState, Lines, PageHeader, Split, State, StatCards } from '../components/ui';
import type { Analytics } from '../types';

// Metrics between 0 and 1 (accuracy, recall…) are shown as percentages
const show = (v: number) => (v >= 0 && v <= 1 ? `${(v * 100).toFixed(2)}%` : String(v));

export default function AnalyticsPage() {
  const { data, error } = useApi<Analytics>('/analytics');
  if (!data) return <><PageHeader title="Analytics" /><State error={error} /></>;
  return <>
    <PageHeader title="Analytics" text="How the model has performed on the transactions you checked." />
    <StatCards s={data} />
    {data.total === 0
      ? <EmptyState icon={BarChart3} title="No data to chart yet" text="Charts appear after your first check." />
      : <div className="grid gap-4 lg:grid-cols-2">
          <Split s={data} />
          <Bars title="Results by amount range" data={data.amounts} />
          <Lines className="lg:col-span-2" title="Monthly total amount" data={data.monthly} keys={['amount']} />
        </div>}
    <section>
      <h2 className="mb-3 text-lg font-semibold">Model evaluation metrics</h2>
      {data.metrics
        ? <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Object.entries(data.metrics).map(([k, v]) =>
            <div key={k} className="card">
              <p className="text-sm text-slate-500">{k}</p>
              <p className="font-display text-2xl font-bold text-ink-950">{show(v)}</p>
              {v >= 0 && v <= 1 && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-brand" style={{ width: `${v * 100}%` }} /></div>}
            </div>)}</div>
        : <EmptyState title="Metrics not available" text="Add backend/ml/metrics.json with your Colab test results (Accuracy, Precision, Recall, F1)." />}
    </section>
  </>;
}
