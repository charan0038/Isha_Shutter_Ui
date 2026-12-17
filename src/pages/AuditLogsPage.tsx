import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import api from '../api/client';
import { readCache, swrFetch } from '../api/cache';
import type { AuditLog } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { TelescopeLoader } from '../components/TelescopeLoader';

const ACTIONS = ['ALL', 'LOGIN', 'CREATE', 'UPDATE', 'DELETE', 'PRINT'];

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>(() => readCache<AuditLog[]>('audit:ALL:') ?? []);
  const [action, setAction] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(() => !readCache<AuditLog[]>('audit:ALL:'));

  const load = async (act = action, q = search) => {
    const cacheKey = `audit:${act}:${q}`;
    const cached = readCache<AuditLog[]>(cacheKey);
    if (cached) {
      setLogs(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    try {
      await swrFetch<AuditLog[]>(
        cacheKey,
        async () => {
          const { data } = await api.get<AuditLog[]>('/security/audit-logs', {
            params: { action: act, search: q || undefined, take: 200 },
          });
          return data;
        },
        (data) => {
          setLogs(data);
          setLoading(false);
        }
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Audit Logs</h1>
        <p className="text-sm text-slate-500">Track login, create, update, delete & print events</p>
      </div>

      <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {ACTIONS.map((a) => (
            <button
              key={a}
              onClick={() => {
                setAction(a);
                load(a, search);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                action === a
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {a}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(action, search);
          }}
          className="flex gap-2 w-full md:w-auto"
        >
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search table or details..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
            />
          </div>
          <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-slate-800 text-white text-sm font-medium shrink-0">
            Filter
          </button>
        </form>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <TelescopeLoader size="sm" label="Loading audit logs..." />
          </div>
        ) : logs.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            No audit records found.
          </div>
        ) : (
          logs.map((l) => (
            <div key={l.auditId} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-slate-900">{l.userName || '-'}</span>
                <StatusBadge value={l.action} />
              </div>
              <div className="text-xs text-slate-700">{l.details || '-'}</div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                <span className="font-mono">
                  {l.tableName || '-'}
                  {l.recordId ? ` #${l.recordId}` : ''}
                </span>
                <span>{new Date(l.createdAt).toLocaleString('en-IN')}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
            <tr>
              <th className="px-4 py-3 text-left">Timestamp</th>
              <th className="px-4 py-3 text-left">User</th>
              <th className="px-4 py-3 text-center">Action</th>
              <th className="px-4 py-3 text-left">Table / Record</th>
              <th className="px-4 py-3 text-left">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8">
                  <TelescopeLoader size="md" label="Loading audit logs..." />
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No audit records found.
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.auditId} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap font-mono text-xs">
                    {new Date(l.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">{l.userName || '-'}</td>
                  <td className="px-4 py-2.5 text-center">
                    <StatusBadge value={l.action} />
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-700">
                    {l.tableName || '-'}
                    {l.recordId ? ` #${l.recordId}` : ''}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{l.details || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
