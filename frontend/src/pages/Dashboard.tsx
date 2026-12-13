import { Link } from 'react-router-dom';
import { ChevronRight, ScanSearch, ShieldCheck } from 'lucide-react';
import { ReviewSummary } from './Extra';
import { useApi } from '../services/api';
import { Bars, EmptyState, Lines, money, PageHeader, RiskBar, Split, State, StatCards, Table, date } from '../components/ui';
import type { Analytics, Page, Stats, Transaction } from '../types';

export default function Dashboard() {
  const d = useApi<Stats & { recent: Transaction[] }>('/dashboard');
  const a = useApi<Analytics>('/analytics');
  const flagged = useApi<Page>('/transactions?status=Fraudulent');
  if (!d.data || !a.data) return <><PageHeader title="Dashboard" /><State error={d.error ?? a.error} /></>;
  return <>
    <PageHeader title="Dashboard" text="Overview of every transaction checked so far.">
      <Link className="btn" to="/detect"><ScanSearch size={18} />Check a transaction</Link>
    </PageHeader>
    <StatCards s={d.data} />
    <ReviewSummary />
    {d.data.total === 0
      ? <EmptyState icon={ScanSearch} title="No transactions checked yet" text="Upload a CSV or enter one transaction. Charts and alerts appear after your first check."
          action={<Link className="btn" to="/detect">Start checking</Link>} />
      : <>
        <div className="grid gap-4 lg:grid-cols-3">
          <Lines className="lg:col-span-2" title="Fraud detection trend (daily)" data={a.data.daily} keys={['fraud']} />
          <div className="card">
            <h2 className="mb-3 text-base font-semibold">Flagged for review</h2>
            {!flagged.data ? <div className="skeleton h-48" />
              : flagged.data.rows.length === 0
                ? <div className="flex flex-col items-center py-10 text-center text-sm text-slate-500"><ShieldCheck className="mb-2 text-safe" size={28} />No fraud flagged so far.</div>
                : <ul className="divide-y divide-line">{flagged.data.rows.slice(0, 5).map(t =>
                    <li key={t.id}><Link to={`/history/${t.id}`} className="flex items-center justify-between gap-2 rounded-md py-2.5 hover:bg-slate-50">
                      <div><p className="text-sm font-semibold text-ink-950">#{t.id} · {money(t.amount)}</p><p className="text-xs text-slate-500">{date(t.created_at)}</p></div>
                      <div className="flex items-center gap-1"><RiskBar t={t} /><ChevronRight size={16} className="text-slate-400" /></div>
                    </Link></li>)}</ul>}
            {flagged.data && flagged.data.total > 5 && <Link to="/history" className="mt-3 inline-block text-sm font-medium text-brand hover:underline">See all {flagged.data.total} flagged</Link>}
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Split s={a.data} />
          <Bars title="Transaction amount analysis" data={a.data.amounts} />
          <Bars title="Monthly transactions" data={a.data.monthly} />
        </div>
      </>}
    <h2 className="text-lg font-semibold">Recent transactions</h2>
    <Table rows={d.data.recent} />
  </>;
}
