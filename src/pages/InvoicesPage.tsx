import React, { useEffect, useState } from 'react';
import {
  Ban,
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
  InvoiceDetail,
  InvoiceList,
  Item,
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

const STATUS_FILTERS = ['ALL', 'ACTIVE', 'CANCELLED'];

export const InvoicesPage: React.FC = () => {
  const { hasPrivilege } = useAuth();
  const canAdd = hasPrivilege('INVOICES', 'add');
  const canEdit = hasPrivilege('INVOICES', 'edit');
  const canDelete = hasPrivilege('INVOICES', 'delete');
  const canPrint = hasPrivilege('INVOICES', 'print');

  const [invoices, setInvoices] = useState<InvoiceList[]>([]);
  const [customers, setCustomers] = useState<Customer[]>(() => readCache<Customer[]>('customers:lookup') ?? []);
  const [customersLoading, setCustomersLoading] = useState(
    () => (readCache<Customer[]>('customers:lookup') ?? []).length === 0
  );
  const [masterItems, setMasterItems] = useState<Item[]>(() => readCache<Item[]>('items:lookup') ?? []);
  const [company, setCompany] = useState<CompanyProfile | null>(() => readCache<CompanyProfile>('company'));
  const [terms, setTerms] = useState<TermsTemplate | null>(() => readCache<TermsTemplate | null>('terms:INVOICE'));

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [invoiceNo, setInvoiceNo] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(addDaysISO(15));
  const [customerId, setCustomerId] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<EditableLineItem[]>([]);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  // Print & PDF Modal
  const [printDoc, setPrintDoc] = useState<InvoiceDetail | null>(null);
  const [pdfDoc, setPdfDoc] = useState<InvoiceDetail | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const loadList = async (s = search, st = statusFilter) => {
    const key = `invoices:${st}:${s}`;
    const hasCached = readCache<InvoiceList[]>(key) !== null;
    if (!hasCached) setLoading(true);
    setError('');
    try {
      await swrFetch(
        key,
        async () =>
          (
            await api.get<InvoiceList[]>('/invoices', {
              params: { search: s || undefined, status: st },
            })
          ).data,
        (data) => {
          setInvoices(data);
          setLoading(false);
        }
      );
    } catch (err) {
      if (!hasCached) setError(getApiError(err, 'Failed to load invoices'));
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
      'terms:INVOICE',
      async () => (await api.get<TermsTemplate | null>('/terms-templates/default/INVOICE')).data,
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
    setInvoiceDate(todayISO());
    setDueDate(addDaysISO(15));
    setCustomerId(customers[0]?.customerId ?? '');
    if (customers.length === 0) {
      void loadCustomersLookup();
    }
    setNotes('');
    setItems([
      {
        sNo: 1,
        itemId: null,
        material: '',
        hsnCode: '',
        size: '',
        sq: null,
        qty: 1,
        rate: 0,
        gstPercent: 18,
      },
    ]);
    setFormErr('');
    setInvoiceNo('');
    setModalOpen(true);
    api
      .get<{ nextNumber: string }>('/document-sequences/next/INVOICE')
      .then(({ data }) => {
        setInvoiceNo((prev) => prev || data.nextNumber);
      })
      .catch(() => {});
  };

  const openEdit = async (id: number) => {
    try {
      const { data } = await api.get<InvoiceDetail>(`/invoices/${id}`);
      setEditingId(data.invoiceId);
      setInvoiceNo(data.invoiceNo);
      setInvoiceDate(data.invoiceDate);
      setDueDate(data.dueDate || '');
      setCustomerId(data.customerId);
      setNotes(data.notes || '');
      setItems(
        data.items.map((i) => ({
          sNo: i.sNo,
          itemId: i.itemId,
          material: i.material,
          hsnCode: i.hsnCode || '',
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
      alert(getApiError(err, 'Failed to load invoice'));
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
        invoiceNo: editingId ? invoiceNo : null,
        invoiceDate,
        dueDate: dueDate || null,
        quotationId: null,
        customerId: Number(customerId),
        discountAmount: 0,
        notes: notes || null,
        items: items.map((i, idx) => ({
          sNo: idx + 1,
          itemId: i.itemId || null,
          material: i.material,
          hsnCode: i.hsnCode || null,
          size: i.size || null,
          sq: i.sq && i.sq > 0 ? i.sq : null,
          qty: i.qty,
          rate: i.rate,
          gstPercent: i.gstPercent,
        })),
      };
      if (editingId) {
        await api.put(`/invoices/${editingId}`, payload);
      } else {
        await api.post('/invoices', payload);
      }
      invalidateCache('invoices:', 'dashboard');
      setModalOpen(false);
      await loadList();
      void showSuccessAlert('Saved!', editingId ? 'Invoice updated successfully.' : 'Invoice created successfully.');
    } catch (err) {
      setFormErr(getApiError(err, 'Failed to save invoice'));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (inv: InvoiceList) => {
    if (!confirm(`Cancel invoice ${inv.invoiceNo}?`)) return;
    try {
      await api.patch(`/invoices/${inv.invoiceId}/cancel`);
      invalidateCache('invoices:', 'dashboard');
      await loadList();
    } catch (err) {
      alert(getApiError(err, 'Failed to cancel invoice'));
    }
  };

  const handleDelete = async (inv: InvoiceList) => {
    if (!confirm(`Delete invoice ${inv.invoiceNo}?`)) return;
    try {
      await api.delete(`/invoices/${inv.invoiceId}`);
      invalidateCache('invoices:', 'dashboard');
      await loadList();
    } catch (err) {
      alert(getApiError(err, 'Failed to delete invoice'));
    }
  };

  const handleOpenPrint = async (id: number) => {
    try {
      const { data } = await api.get<InvoiceDetail>(`/invoices/${id}`);
      setPrintDoc(data);
    } catch (err) {
      alert(getApiError(err, 'Failed to load invoice for print'));
    }
  };

  const handleDownloadPdf = async (id: number) => {
    if (downloadingId !== null) return;
    setDownloadingId(id);
    try {
      const [detailRes] = await Promise.all([
        api.get<InvoiceDetail>(`/invoices/${id}`),
        api.post(`/invoices/${id}/log-print`),
      ]);
      setPdfDoc(detailRes.data);
    } catch (err) {
      setDownloadingId(null);
      void showErrorAlert('Download Failed', getApiError(err, 'Failed to download invoice PDF'));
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
          <h1 className="text-2xl font-bold text-slate-900">Invoices</h1>
          <p className="text-sm text-slate-500">Create, manage, print & download GST invoices</p>
        </div>
        {canAdd && (
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> New Invoice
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
              placeholder="Search invoice no / customer..."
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
            <TelescopeLoader size="sm" label="Loading invoices..." />
          </div>
        ) : invoices.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            No invoices found.
          </div>
        ) : (
          invoices.map((inv) => (
            <div key={inv.invoiceId} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">{inv.invoiceNo}</div>
                  <div className="text-xs text-slate-500">
                    {formatDate(inv.invoiceDate)}
                    {inv.quotNo ? ` • From ${inv.quotNo}` : ''}
                  </div>
                </div>
                <StatusBadge value={inv.status} />
              </div>

              <div className="flex items-center justify-between text-sm">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{inv.customerName}</div>
                  <div className="text-xs text-slate-500">{inv.customerPhone} • {inv.itemCount} items</div>
                </div>
                <div className="text-base font-bold text-slate-900 shrink-0">{formatINR(inv.totalAmount)}</div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                {canPrint && (
                  <>
                    <button
                      onClick={() => handleOpenPrint(inv.invoiceId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print
                    </button>
                    <button
                      disabled={downloadingId === inv.invoiceId}
                      onClick={() => handleDownloadPdf(inv.invoiceId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 disabled:opacity-60"
                    >
                      {downloadingId === inv.invoiceId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      PDF
                    </button>
                  </>
                )}
                {canEdit && inv.status === 'ACTIVE' && (
                  <button
                    onClick={() => openEdit(inv.invoiceId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 text-blue-700"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit
                  </button>
                )}
                {canEdit && inv.status === 'ACTIVE' && inv.paidAmount === 0 && (
                  <button
                    onClick={() => handleCancel(inv)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-50 text-amber-700"
                  >
                    <Ban className="w-3.5 h-3.5" /> Cancel
                  </button>
                )}
                {canDelete && (
                  <button
                    onClick={() => handleDelete(inv)}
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
              <th className="px-4 py-3 text-left">Invoice No</th>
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
                  <TelescopeLoader size="md" label="Loading invoices..." />
                </td>
              </tr>
            ) : invoices.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No invoices found.
                </td>
              </tr>
            ) : (
              invoices.map((inv) => (
                <tr key={inv.invoiceId} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">{inv.invoiceNo}</div>
                    {inv.quotNo && (
                      <div className="text-[11px] text-indigo-600 font-medium">From {inv.quotNo}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                    {formatDate(inv.invoiceDate)}
                    {inv.dueDate && (
                      <div className="text-[11px] text-slate-400">Due: {formatDate(inv.dueDate)}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{inv.customerName}</div>
                    <div className="text-xs text-slate-500">{inv.customerPhone}</div>
                  </td>
                  <td className="px-4 py-3 text-center text-slate-600">{inv.itemCount}</td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                    {formatINR(inv.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <StatusBadge value={inv.status} />
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                    {canPrint && (
                      <>
                        <button
                          onClick={() => handleOpenPrint(inv.invoiceId)}
                          className="p-1.5 text-slate-700 hover:bg-slate-100 rounded-md"
                          title="Print / Preview"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          disabled={downloadingId === inv.invoiceId}
                          onClick={() => handleDownloadPdf(inv.invoiceId)}
                          className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md disabled:opacity-50"
                          title="Download PDF"
                        >
                          {downloadingId === inv.invoiceId ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                        </button>
                      </>
                    )}
                    {canEdit && inv.status === 'ACTIVE' && (
                      <button
                        onClick={() => openEdit(inv.invoiceId)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md"
                        title="Edit"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {canEdit && inv.status === 'ACTIVE' && inv.paidAmount === 0 && (
                      <button
                        onClick={() => handleCancel(inv)}
                        className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-md"
                        title="Cancel Invoice"
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        onClick={() => handleDelete(inv)}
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

      {/* Create / Edit Invoice Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 overflow-y-auto overflow-x-hidden p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl mx-auto my-2 sm:my-6 p-3.5 sm:p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-200">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {editingId ? `Edit Invoice — ${invoiceNo}` : 'Create Invoice'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600 shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-5">
              {formErr && <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-sm">{formErr}</div>}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice No</label>
                  <input
                    value={invoiceNo}
                    readOnly
                    disabled
                    placeholder="Auto (INV-...)"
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice Date *</label>
                  <input
                    type="date"
                    required
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <LineItemsEditor
                items={items}
                onChange={setItems}
                masterItems={masterItems}
                showHsn={true}
                showDiscount={false}
                isInterState={isInterState}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Delivery note, PO reference, site notes..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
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
                  {saving ? 'Saving...' : 'Save Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print Modal */}
      {printDoc && (
        <PrintDocumentModal
          type="INVOICE"
          document={printDoc}
          company={company}
          terms={terms}
          onClose={() => setPrintDoc(null)}
          onAfterPrint={() => {
            api.post(`/invoices/${printDoc.invoiceId}/log-print`).catch(() => {});
          }}
        />
      )}

      <HiddenPdfSheet
        type="INVOICE"
        document={pdfDoc}
        company={company}
        terms={terms}
        onDone={() => {
          setPdfDoc(null);
          setDownloadingId(null);
        }}
        onError={() => {
          void showErrorAlert('Download Failed', 'Unable to generate invoice PDF.');
        }}
      />
    </div>
  );
};
