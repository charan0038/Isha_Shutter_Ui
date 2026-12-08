import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  FileSpreadsheet,
  IndianRupee,
  Package,
  Plus,
  Receipt,
  TrendingUp,
  Users,
} from 'lucide-react';
import api, { getApiError } from '../api/client';
import { readCache, swrFetch } from '../api/cache';
import type { DashboardSummary } from '../types';
import { formatDate, formatINR } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

/** Smoothly animates a numeric KPI from 0 to target value */
function useCountUp(target: number, durationMs = 750): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    let frameId = 0;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(target * eased);
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      }
    };
    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [target, durationMs]);

  return value;
}

export const DashboardPage: React.FC = () => {
  const { user, hasPrivilege } = useAuth();
  const initialCached = readCache<DashboardSummary>('dashboard');
  const [data, setData] = useState<DashboardSummary | null>(initialCached);
  const [loading, setLoading] = useState(!initialCached);
  const [error, setError] = useState('');
  const [activeMonthIdx, setActiveMonthIdx] = useState<number | null>(
    initialCached && initialCached.monthlyRevenue.length > 0
      ? initialCached.monthlyRevenue.length - 1
      : null
  );

  useEffect(() => {
    let active = true;
    swrFetch(
      'dashboard',
      async () => (await api.get<DashboardSummary>('/dashboard')).data,
      (resData) => {
        if (!active) return;
        setData(resData);
        setLoading(false);
        if (resData.monthlyRevenue.length > 0) {
          setActiveMonthIdx((prev) => prev ?? resData.monthlyRevenue.length - 1);
        }
      }
    ).catch((err) => {
      if (!active) return;
      if (!readCache<DashboardSummary>('dashboard')) {
        setError(getApiError(err, 'Unable to load dashboard'));
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const sixMonthInvoicedValue = (data?.monthlyRevenue ?? []).reduce((s, m) => s + m.invoiced, 0);
  const animInvoiced = useCountUp(data?.totalInvoicedThisMonth ?? 0);
  const animSixMonthInvoiced = useCountUp(sixMonthInvoicedValue);
  const animOpenQuots = useCountUp(data?.openQuotationsCount ?? 0, 550);
  const animCustomers = useCountUp(data?.totalCustomersCount ?? 0, 550);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-2xl bg-slate-200" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-xl bg-slate-200" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-72 rounded-xl bg-slate-200" />
          <div className="lg:col-span-4 h-72 rounded-xl bg-slate-200" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm flex items-center gap-2">
        <AlertCircle className="w-4 h-4" />
        {error || 'No dashboard data available.'}
      </div>
    );
  }

  const hasQuotedSeries = data.monthlyRevenue.some((m) => (m.quoted ?? 0) > 0);
  const maxMonthly = Math.max(
    1,
    ...data.monthlyRevenue.map((m) => Math.max(m.invoiced, m.quoted ?? 0))
  );
  const sixMonthQuotedValue = data.monthlyRevenue.reduce((s, m) => s + (m.quoted ?? 0), 0);

  const selectedMonth =
    activeMonthIdx !== null
      ? data.monthlyRevenue[activeMonthIdx]
      : data.monthlyRevenue[data.monthlyRevenue.length - 1];

  const canAddQuotation = hasPrivilege('QUOTATIONS', 'add');
  const canAddInvoice = hasPrivilege('INVOICES', 'add');

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 p-5 sm:p-6 text-white shadow-lg animate-fade-in-up">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-amber-400/15 blur-2xl animate-float-orb"
        />
        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-[11px] font-semibold">
              <TrendingUp className="w-3.5 h-3.5" /> Live Billing Overview
            </div>
            <h1 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight">
              {greeting}, {user?.fullName || 'Team'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              Isha Shutters •{' '}
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex flex-wrap gap-2">
            {canAddQuotation && (
              <Link
                to="/quotations"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs sm:text-sm font-semibold transition-all active:scale-[0.98]"
              >
                <Plus className="w-4 h-4 text-amber-400" /> Quotation
              </Link>
            )}
            {canAddInvoice && (
              <Link
                to="/invoices"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold shadow-md transition-all active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" /> New Invoice
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* KPI Cards aligned with active screens: Invoices, Quotations, Customers, 6M Billing */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Invoices */}
        <div
          style={{ animationDelay: '60ms' }}
          className="group bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 animate-fade-in-up"
        >
          <div className="flex items-center justify-between">
            <span className="text-slate-500 text-xs font-semibold uppercase tracking-wide">
              Month Invoiced
            </span>
            <span className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatINR(animInvoiced)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>{data.activeInvoicesCount} active invoices</span>
            <Link to="/invoices" className="text-blue-600 font-semibold hover:underline">
              Invoices →
            </Link>
          </div>
        </div>

        {/* Card 2: Open Quotations */}
        <div
          style={{ animationDelay: '130ms' }}
          className="group bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 animate-fade-in-up"
        >
          <div className="flex items-center justify-between">
            <span className="text-slate-500 text-xs font-semibold uppercase tracking-wide">
              Open Quotations
            </span>
            <span className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <FileSpreadsheet className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-extrabold text-slate-900 tabular-nums">
            {Math.round(animOpenQuots)}{' '}
            <span className="text-sm font-medium text-slate-500">open</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>
              {data.totalQuotedThisMonth && data.totalQuotedThisMonth > 0
                ? `${formatINR(data.totalQuotedThisMonth)} quoted this month`
                : 'Draft, Sent & Approved'}
            </span>
            <Link to="/quotations" className="text-amber-700 font-semibold hover:underline">
              Quotations →
            </Link>
          </div>
        </div>

        {/* Card 3: Customers */}
        <div
          style={{ animationDelay: '200ms' }}
          className="group bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 animate-fade-in-up"
        >
          <div className="flex items-center justify-between">
            <span className="text-slate-500 text-xs font-semibold uppercase tracking-wide">
              Active Customers
            </span>
            <span className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-extrabold text-slate-900 tabular-nums">
            {Math.round(animCustomers)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>Registered billing accounts</span>
            <Link to="/customers" className="text-indigo-600 font-semibold hover:underline">
              Clients →
            </Link>
          </div>
        </div>

        {/* Card 4: 6-Month Invoiced / Catalog */}
        <div
          style={{ animationDelay: '270ms' }}
          className="group bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 animate-fade-in-up"
        >
          <div className="flex items-center justify-between">
            <span className="text-slate-500 text-xs font-semibold uppercase tracking-wide">
              6-Month Invoiced
            </span>
            <span className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Receipt className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatINR(animSixMonthInvoiced)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>
              {typeof data.totalItemsCount === 'number' && data.totalItemsCount > 0
                ? `${data.totalItemsCount} catalog items`
                : 'Last 6 months billing'}
            </span>
            <Link to="/items" className="text-emerald-700 font-semibold hover:underline">
              Items →
            </Link>
          </div>
        </div>
      </div>

      {/* 6-Month Billing Chart + Quick Screen Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          style={{ animationDelay: '220ms' }}
          className="lg:col-span-8 bg-white p-4 sm:p-6 rounded-xl border border-slate-200 shadow-sm animate-fade-in-up"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-bold text-sm sm:text-base text-slate-900">
                {hasQuotedSeries
                  ? 'Last 6 Months — Invoiced vs Quoted'
                  : 'Last 6 Months — Monthly Invoiced'}
              </h2>
              <p className="text-xs text-slate-500">Hover or tap any month to inspect exact figures</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-3 h-3 rounded-sm bg-blue-600 inline-block" /> Invoiced
              </span>
              {hasQuotedSeries && (
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="w-3 h-3 rounded-sm bg-amber-500 inline-block" /> Quoted
                </span>
              )}
            </div>
          </div>

          {selectedMonth && (
            <div className="mb-4 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800">{selectedMonth.month}</span>
              <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                <span className="text-slate-600">
                  Invoiced: <strong className="text-blue-700">{formatINR(selectedMonth.invoiced)}</strong>
                </span>
                {hasQuotedSeries && (
                  <span className="text-slate-600">
                    Quoted: <strong className="text-amber-700">{formatINR(selectedMonth.quoted ?? 0)}</strong>
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="relative grid grid-cols-6 gap-1.5 sm:gap-4 items-end h-44 sm:h-48 pt-4 border-b border-slate-200">
            {data.monthlyRevenue.map((m, idx) => {
              const isSelected = activeMonthIdx === idx;
              const invPct = m.invoiced > 0 ? Math.max(8, (m.invoiced / maxMonthly) * 100) : 3;
              const quotVal = m.quoted ?? 0;
              const quotPct = quotVal > 0 ? Math.max(8, (quotVal / maxMonthly) * 100) : 3;
              return (
                <button
                  key={m.month}
                  type="button"
                  onMouseEnter={() => setActiveMonthIdx(idx)}
                  onClick={() => setActiveMonthIdx(idx)}
                  className={`flex flex-col items-center h-full justify-end gap-1.5 min-w-0 rounded-t-lg px-1 py-1 transition-colors ${
                    isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 h-32 sm:h-36">
                    <div
                      style={{
                        height: `${invPct}%`,
                        animationDelay: `${idx * 80}ms`,
                      }}
                      className={`${
                        hasQuotedSeries ? 'w-3 sm:w-6' : 'w-6 sm:w-9'
                      } bg-gradient-to-t from-blue-700 to-blue-500 rounded-t-md animate-bar-grow shadow-sm`}
                    />
                    {hasQuotedSeries && (
                      <div
                        style={{
                          height: `${quotPct}%`,
                          animationDelay: `${idx * 80 + 60}ms`,
                        }}
                        className="w-3 sm:w-6 bg-gradient-to-t from-amber-600 to-amber-400 rounded-t-md animate-bar-grow shadow-sm"
                      />
                    )}
                  </div>
                  <span
                    className={`text-[10px] sm:text-xs font-semibold truncate w-full text-center ${
                      isSelected ? 'text-blue-700' : 'text-slate-600'
                    }`}
                  >
                    {m.month.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspace Summary & Quick Navigation */}
        <div
          style={{ animationDelay: '300ms' }}
          className="lg:col-span-4 bg-white p-5 sm:p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between gap-4 animate-fade-in-up"
        >
          <div>
            <h2 className="font-bold text-sm sm:text-base text-slate-900">Workspace Summary</h2>
            <p className="text-xs text-slate-500">6-month billing totals & quick access</p>
          </div>

          <div className="space-y-2.5 text-xs bg-slate-50 rounded-xl p-4 border border-slate-100">
            <div className="flex justify-between">
              <span className="text-slate-600">6M Invoiced</span>
              <span className="font-bold text-blue-700">{formatINR(sixMonthInvoicedValue)}</span>
            </div>
            {hasQuotedSeries && (
              <div className="flex justify-between">
                <span className="text-slate-600">6M Quoted</span>
                <span className="font-bold text-amber-700">{formatINR(sixMonthQuotedValue)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-600">Active Invoices</span>
              <span className="font-bold text-slate-900">{data.activeInvoicesCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Open Quotations</span>
              <span className="font-bold text-slate-900">{data.openQuotationsCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Active Customers</span>
              <span className="font-bold text-slate-900">{data.totalCustomersCount}</span>
            </div>
            {typeof data.totalItemsCount === 'number' && data.totalItemsCount > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-600">Active Items</span>
                <span className="font-bold text-slate-900">{data.totalItemsCount}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <Link
              to="/quotations"
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 text-amber-600 shrink-0" /> Quotations
            </Link>
            <Link
              to="/invoices"
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 transition-colors"
            >
              <Receipt className="w-4 h-4 text-blue-600 shrink-0" /> Invoices
            </Link>
            <Link
              to="/customers"
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 transition-colors"
            >
              <Users className="w-4 h-4 text-indigo-600 shrink-0" /> Customers
            </Link>
            <Link
              to="/items"
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 transition-colors"
            >
              <Package className="w-4 h-4 text-emerald-600 shrink-0" /> Items
            </Link>
            <Link
              to="/company"
              className="col-span-2 flex items-center justify-between px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Building2 className="w-4 h-4 text-slate-600 shrink-0" /> Company & Bank Profile
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Invoices & Recent Quotations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div
          style={{ animationDelay: '340ms' }}
          className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden animate-fade-in-up"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Recent Invoices</h2>
            <Link
              to="/invoices"
              className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentInvoices.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">No invoices yet.</div>
            ) : (
              data.recentInvoices.map((inv) => (
                <div
                  key={inv.invoiceId}
                  className="px-5 py-3.5 hover:bg-slate-50/90 transition-colors flex items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900">
                      {inv.invoiceNo}{' '}
                      {inv.quotNo && (
                        <span className="text-[11px] font-medium text-indigo-600 ml-1">
                          From {inv.quotNo}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {inv.customerName} • {formatDate(inv.invoiceDate)} • {inv.itemCount} items
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-slate-900">{formatINR(inv.totalAmount)}</div>
                    <StatusBadge value={inv.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div
          style={{ animationDelay: '400ms' }}
          className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden animate-fade-in-up"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Recent Quotations</h2>
            <Link
              to="/quotations"
              className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentQuotations.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">No quotations yet.</div>
            ) : (
              data.recentQuotations.map((q) => (
                <div
                  key={q.quotationId}
                  className="px-5 py-3.5 hover:bg-slate-50/90 transition-colors flex items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900">{q.quotNo}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {q.customerName} • {formatDate(q.quotDate)} • {q.itemCount} items
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-slate-900">{formatINR(q.totalAmount)}</div>
                    <StatusBadge value={q.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
