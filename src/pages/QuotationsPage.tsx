import React, { useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  Download,
  Edit2,
  Loader2,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import api, { getApiError } from '../api/client';
import { invalidateCache, readCache, swrFetch } from '../api/cache';
import type {
  CompanyProfile,
  Customer,
  Item,
  QuotationDetail,
  QuotationList,
  TermsTemplate,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { addDaysISO, formatDate, formatINR, todayISO } from '../utils/format';
import { showErrorAlert, showSuccessAlert } from '../utils/alert';
import { StatusBadge } from '../components/StatusBadge';
import { EditableLineItem, LineItemsEditor } from '../components/LineItemsEditor';
import { PrintDocumentModal } from '../components/PrintDocumentModal';
import { HiddenPdfSheet } from '../components/DocumentSheet';
import { ResponsiveSelect } from '../components/ResponsiveSelect';
import { TelescopeLoader } from '../components/TelescopeLoader';

const STATUS_FILTERS = ['ALL', 'DRAFT', 'SENT', 'APPROVED', 'REJECTED', 'INVOICED'];

export const QuotationsPage: React.FC = () => {
  const { hasPrivilege, isAdmin } = useAuth();
  const canAdd = hasPrivilege('QUOTATIONS', 'add');
  const canEdit = hasPrivilege('QUOTATIONS', 'edit');
  const canDelete = hasPrivilege('QUOTATIONS', 'delete');
  const canPrint = hasPrivilege('QUOTATIONS', 'print');
  const canCreateInvoice = hasPrivilege('INVOICES', 'add');

  const [quotations, setQuotations] = useState<QuotationList[]>([]);
  const [customers, setCustomers] = useState<Customer[]>(() => readCache<Customer[]>('customers:lookup') ?? []);
  const [customersLoading, setCustomersLoading] = useState(
    () => (readCache<Customer[]>('customers:lookup') ?? []).length === 0
  );
  const [masterItems, setMasterItems] = useState<Item[]>(() => readCache<Item[]>('items:lookup') ?? []);
  const [company, setCompany] = useState<CompanyProfile | null>(() => readCache<CompanyProfile>('company'));
  const [terms, setTerms] = useState<TermsTemplate | null>(() => readCache<TermsTemplate | null>('terms:QUOTATION'));

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Form modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [quotNo, setQuotNo] = useState('');
  const [quotDate, setQuotDate] = useState(todayISO());
  const [validUntil, setValidUntil] = useState(addDaysISO(15));
  const [customerId, setCustomerId] = useState<number | ''>('');
  const [status, setStatus] = useState('DRAFT');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<EditableLineItem[]>([]);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  // Print & PDF modal
  const [printDoc, setPrintDoc] = useState<QuotationDetail | null>(null);
  const [pdfDoc, setPdfDoc] = useState<QuotationDetail | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const loadList = async (s = search, st = statusFilter) => {
    const key = `quotations:${st}:${s}`;
    const hasCached = readCache<QuotationList[]>(key) !== null;
    if (!hasCached) setLoading(true);
    setError('');
    try {
      await swrFetch(
        key,
        async () =>
          (
            await api.get<QuotationList[]>('/quotations', {
              params: { search: s || undefined, status: st },
            })
          ).data,
        (data) => {
          setQuotations(data);
          setLoading(false);
        }
      );
    } catch (err) {
      if (!hasCached) setError(getApiError(err, 'Failed to load quotations'));
      setLoading(false);
    }
  };

  const loadCustomersLookup = (maxAgeMs?: number) => {
    if (customers.length === 0) setCustomersLoading(true);
    return swrFetch(
      'customers:lookup',
      async () => (await api.get<Customer[]>('/customers/lookup')).data,
      (data) => {
        setCustomers(data);
        setCustomersLoading(false);
      },
      maxAgeMs
    ).catch(() => {
      setCustomersLoading(false);
    });
  };

  useEffect(() => {
    loadList();
    void loadCustomersLookup(30_000);
    swrFetch('items:lookup', async () => (await api.get<Item[]>('/items/lookup')).data, setMasterItems, 30_000).catch(() => {});
    swrFetch('company', async () => (await api.get<CompanyProfile>('/company')).data, setCompany, 30_000).catch(() => {});
    swrFetch(
      'terms:QUOTATION',
      async () => (await api.get<TermsTemplate | null>('/terms-templates/default/QUOTATION')).data,
      setTerms,
      30_000
    ).catch(() => {});
  }, []);

  useEffect(() => {
    if (modalOpen && !editingId && customerId === '' && customers.length > 0) {
      setCustomerId(customers[0].customerId);
    }
  }, [modalOpen, editingId, customerId, customers]);

  const openNew = () => {
    setEditingId(null);
    setQuotDate(todayISO());
    setValidUntil(addDaysISO(15));
    setCustomerId(customers[0]?.customerId ?? '');
    if (customers.length === 0) {
      void loadCustomersLookup();
    }
    setStatus('DRAFT');
    setDiscountAmount(0);
    setNotes('');
    setItems([
      {
        sNo: 1,
        itemId: null,
        material: '',
        size: '',
        sq: null,
        qty: 1,
        rate: 0,
        gstPercent: 18,
      },
    ]);
    setFormErr('');
    setQuotNo('');
    setModalOpen(true);
    api
      .get<{ nextNumber: string }>('/document-sequences/next/QUOTATION')
      .then(({ data }) => {
        setQuotNo((prev) => prev || data.nextNumber);
      })
      .catch(() => {});
  };

  const openEdit = async (id: number) => {
    try {
      const { data } = await api.get<QuotationDetail>(`/quotations/${id}`);
      setEditingId(data.quotationId);
      setQuotNo(data.quotNo);
      setQuotDate(data.quotDate);
      setValidUntil(data.validUntil || '');
      setCustomerId(data.customerId);
      setStatus(data.status);
      setDiscountAmount(data.discountAmount);
      setNotes(data.notes || '');
      setItems(
        data.items.map((i) => ({
          sNo: i.sNo,
          itemId: i.itemId,
          material: i.material,
          size: i.size || '',
          sq: i.sq ?? null,
          qty: i.qty,
          rate: i.rate,
          gstPercent: i.gstPercent,
        }))
      );
      setFormErr('');
      setModalOpen(true);
    } catch (err) {
      alert(getApiError(err, 'Failed to load quotation'));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) {
      setFormErr('Please select a customer.');
      return;
    }
    setFormErr('');
    setSaving(true);
    try {
      const payload = {
        quotNo: editingId ? quotNo : null,
        quotDate,
        validUntil: validUntil || null,
        customerId: Number(customerId),
        discountAmount,
        notes: notes || null,
        status,
        items: items.map((i, idx) => ({
          sNo: idx + 1,
          itemId: i.itemId || null,
          material: i.material,
          size: i.size || null,
          sq: i.sq && i.sq > 0 ? i.sq : null,
          qty: i.qty,
          rate: i.rate,
          gstPercent: i.gstPercent,
        })),
      };
      if (editingId) {
        await api.put(`/quotations/${editingId}`, payload);
      } else {
        await api.post('/quotations', payload);
      }
      invalidateCache('quotations:', 'dashboard');
      setModalOpen(false);
      await loadList();
      void showSuccessAlert('Saved!', editingId ? 'Quotation updated successfully.' : 'Quotation created successfully.');
    } catch (err) {
      setFormErr(getApiError(err, 'Failed to save quotation'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: number, nextStatus: string) => {
    try {
      await api.patch(`/quotations/${id}/status`, { status: nextStatus });
      invalidateCache('quotations:', 'dashboard');
      await loadList();
    } catch (err) {
      alert(getApiError(err, 'Failed to update status'));
    }
  };

  const handleConvertToInvoice = async (q: QuotationList) => {
    if (!confirm(`Convert quotation ${q.quotNo} into an Invoice?`)) return;
    try {
      const { data } = await api.post(`/quotations/${q.quotationId}/convert-to-invoice`, {});
      invalidateCache('quotations:', 'invoices:', 'dashboard');
      await loadList();
      void showSuccessAlert('Invoice Created!', `Created Invoice ${data.invoiceNo} successfully.`);
    } catch (err) {
      alert(getApiError(err, 'Failed to convert to invoice'));
    }
  };

  const handleDelete = async (q: QuotationList) => {
    if (!confirm(`Delete quotation ${q.quotNo}?`)) return;
    try {
      await api.delete(`/quotations/${q.quotationId}`);
      invalidateCache('quotations:', 'dashboard');
      await loadList();
    } catch (err) {
      alert(getApiError(err, 'Failed to delete quotation'));
    }
  };

  const handleOpenPrint = async (id: number) => {
    try {
      const { data } = await api.get<QuotationDetail>(`/quotations/${id}`);
      setPrintDoc(data);
    } catch (err) {
      alert(getApiError(err, 'Failed to load quotation for print'));
    }
  };

  const handleDownloadPdf = async (id: number) => {
    if (downloadingId !== null) return;
    setDownloadingId(id);
    try {
      const [detailRes] = await Promise.all([
        api.get<QuotationDetail>(`/quotations/${id}`),
        api.post(`/quotations/${id}/log-print`),
      ]);
      setPdfDoc(detailRes.data);
    } catch (err) {
      setDownloadingId(null);
      void showErrorAlert('Download Failed', getApiError(err, 'Failed to download quotation PDF'));
    }
  };

  const selectedCustomer = customers.find((c) => c.customerId === Number(customerId));
  const isInterState = Boolean(
    company?.stateCode &&
      selectedCustomer?.stateCode &&
      company.stateCode.trim() !== selectedCustomer.stateCode.trim()
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Rate Quotations</h1>
          <p className="text-sm text-slate-500">Create estimates, manage approvals & convert to invoices</p>
        </div>
        {canAdd && (
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> New Quotation
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              onClick={() => {
                setStatusFilter(st);
                loadList(search, st);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                statusFilter === st
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadList(search, statusFilter);
          }}
          className="flex gap-2 w-full md:w-auto"
        >
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search quot no / customer..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 text-white text-sm font-medium hover:bg-slate-900 shrink-0"
          >
            Search
          </button>
        </form>
      </div>

      {error && <div className="p-3 bg-rose-50 text-rose-700 rounded-lg text-sm">{error}</div>}

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <TelescopeLoader size="sm" label="Loading quotations..." />
          </div>
        ) : quotations.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            No quotations found.
          </div>
        ) : (
          quotations.map((q) => (
            <div key={q.quotationId} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">{q.quotNo}</div>
                  <div className="text-xs text-slate-500">
                    {formatDate(q.quotDate)}
                    {q.validUntil ? ` • Valid ${formatDate(q.validUntil)}` : ''}
                  </div>
                </div>
                <StatusBadge value={q.status} />
              </div>

              <div className="flex items-center justify-between text-sm">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{q.customerName}</div>
                  <div className="text-xs text-slate-500">{q.customerPhone} • {q.itemCount} items</div>
                </div>
                <div className="text-base font-bold text-slate-900 shrink-0">{formatINR(q.totalAmount)}</div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                {canPrint && (
                  <>
                    <button
                      onClick={() => handleOpenPrint(q.quotationId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print
                    </button>
                    <button
                      disabled={downloadingId === q.quotationId}
                      onClick={() => handleDownloadPdf(q.quotationId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 disabled:opacity-60"
                    >
                      {downloadingId === q.quotationId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      PDF
                    </button>
                  </>
                )}
                {canEdit && q.status !== 'INVOICED' && (
                  <button
                    onClick={() => openEdit(q.quotationId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 text-blue-700"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit
                  </button>
                )}
                {canEdit && q.status === 'DRAFT' && (
                  <button
                    onClick={() => handleStatusChange(q.quotationId, 'APPROVED')}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700"
                  >
                    Approve
                  </button>
                )}
                {canCreateInvoice && q.status !== 'INVOICED' && q.status !== 'REJECTED' && (
                  <button
                    onClick={() => handleConvertToInvoice(q)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 text-indigo-700"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" /> Invoice
                  </button>
                )}
                {canDelete && (isAdmin || q.status !== 'INVOICED') && (
                  <button
                    onClick={() => handleDelete(q)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-50 text-rose-700 ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
            <tr>
              <th className="px-4 py-3 text-left">Quot No</th>
              <th className="px-4 py-3 text-left">Date</th>
              <th className="px-4 py-3 text-left">Customer</th>
              <th className="px-4 py-3 text-center">Items</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8">
                  <TelescopeLoader size="md" label="Loading quotations..." />
                </td>
              </tr>
            ) : quotations.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No quotations found.
                </td>
              </tr>
            ) : (
              quotations.map((q) => (
                <tr key={q.quotationId} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-slate-900">{q.quotNo}</td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                    {formatDate(q.quotDate)}
                    {q.validUntil && (
                      <div className="text-[11px] text-slate-400">Valid: {formatDate(q.validUntil)}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{q.customerName}</div>
                    <div className="text-xs text-slate-500">{q.customerPhone}</div>
                  </td>
                  <td className="px-4 py-3 text-center text-slate-600">{q.itemCount}</td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                    {formatINR(q.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <StatusBadge value={q.status} />
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                    {canPrint && (
                      <>
                        <button
                          onClick={() => handleOpenPrint(q.quotationId)}
                          className="p-1.5 text-slate-700 hover:bg-slate-100 rounded-md"
                          title="Print / Preview"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          disabled={downloadingId === q.quotationId}
                          onClick={() => handleDownloadPdf(q.quotationId)}
                          className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md disabled:opacity-50"
                          title="Download PDF"
                        >
                          {downloadingId === q.quotationId ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                        </button>
                      </>
                    )}
                    {canEdit && q.status !== 'INVOICED' && (
                      <button
                        onClick={() => openEdit(q.quotationId)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md"
                        title="Edit"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {canEdit && q.status === 'DRAFT' && (
                      <button
                        onClick={() => handleStatusChange(q.quotationId, 'APPROVED')}
                        className="px-2 py-1 text-xs font-semibold rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      >
                        Approve
                      </button>
                    )}
                    {canCreateInvoice && q.status !== 'INVOICED' && q.status !== 'REJECTED' && (
                      <button
                        onClick={() => handleConvertToInvoice(q)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                        title="Convert to Invoice"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" /> Invoice
                      </button>
                    )}
                    {canDelete && (isAdmin || q.status !== 'INVOICED') && (
                      <button
                        onClick={() => handleDelete(q)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 overflow-y-auto overflow-x-hidden p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl mx-auto my-2 sm:my-6 p-3.5 sm:p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-200">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {editingId ? `Edit Quotation — ${quotNo}` : 'Create Rate Quotation'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600 shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-5">
              {formErr && <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-sm">{formErr}</div>}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quotation No</label>
                  <input
                    value={quotNo}
                    readOnly
                    disabled
                    placeholder="Auto (EST-...)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-slate-100 text-slate-600 font-semibold cursor-not-allowed"
                  />
                </div>
                <div className="min-w-0 lg:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Customer *</label>
                  <ResponsiveSelect
                    required
                    value={customerId === '' ? '' : String(customerId)}
                    onChange={(val) => setCustomerId(val ? Number(val) : '')}
                    placeholder={customersLoading && customers.length === 0 ? 'Loading customers...' : '-- Select Customer --'}
                    options={customers.map((c) => ({
                      value: String(c.customerId),
                      label: `${c.customerName} (${c.phone})`,
                    }))}
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quot Date *</label>
                  <input
                    type="date"
                    required
                    value={quotDate}
                    onChange={(e) => setQuotDate(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Valid Until</label>
                  <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <LineItemsEditor
                items={items}
                onChange={setItems}
                masterItems={masterItems}
                showHsn={false}
                discountAmount={discountAmount}
                onDiscountChange={setDiscountAmount}
                isInterState={isInterState}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="min-w-0 sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Site location, shutter specifications, delivery remarks..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <ResponsiveSelect
                    required
                    value={status}
                    onChange={(val) => setStatus(val)}
                    options={[
                      { value: 'DRAFT', label: 'DRAFT' },
                      { value: 'SENT', label: 'SENT' },
                      { value: 'APPROVED', label: 'APPROVED' },
                      { value: 'REJECTED', label: 'REJECTED' },
                    ]}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Quotation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print Modal */}
      {printDoc && (
        <PrintDocumentModal
          type="QUOTATION"
          document={printDoc}
          company={company}
          terms={terms}
          onClose={() => setPrintDoc(null)}
          onAfterPrint={() => {
            api.post(`/quotations/${printDoc.quotationId}/log-print`).catch(() => {});
          }}
        />
      )}

      <HiddenPdfSheet
        type="QUOTATION"
        document={pdfDoc}
        company={company}
        terms={terms}
        onDone={() => {
          setPdfDoc(null);
          setDownloadingId(null);
        }}
        onError={() => {
          void showErrorAlert('Download Failed', 'Unable to generate quotation PDF.');
        }}
      />
    </div>
  );
};
