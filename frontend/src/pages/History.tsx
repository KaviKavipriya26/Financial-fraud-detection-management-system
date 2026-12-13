import { useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useApi } from '../services/api';
import { PageHeader, State, Table } from '../components/ui';
import type { Page } from '../types';

const filters = [['', 'All results'], ['Fraudulent', 'Fraudulent'], ['Genuine', 'Genuine']];

export default function History() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, error } = useApi<Page>(`/transactions?${new URLSearchParams({ search, status, page: String(page) })}`, true);
  return <>
    <PageHeader title="Transaction history" text="Every transaction that has been checked, newest first." />
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative w-full max-w-xs">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input className="input pl-9" aria-label="Search by ID or amount" placeholder="Search by ID or amount" value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }} />
      </div>
      <div role="group" aria-label="Filter by result" className="inline-flex rounded-lg border border-line bg-white p-1">
        {filters.map(([v, label]) => <button key={v} aria-pressed={status === v} onClick={() => { setStatus(v); setPage(1); }}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${status === v ? 'bg-ink-950 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{label}</button>)}
      </div>
    </div>
    {!data ? <State error={error} /> : <>
      <Table rows={data.rows} />
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
        <span>Page {data.page} of {data.pages} · {data.total} records</span>
        <div className="flex gap-2">
          <button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} />Previous</button>
          <button className="btn-ghost" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next<ChevronRight size={16} /></button>
        </div>
      </div>
    </>}
  </>;
}
