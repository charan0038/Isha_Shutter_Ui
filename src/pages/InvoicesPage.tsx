import React, { useEffect, useState } from 'react';
import {
  Ban,
  Download,
  Edit2,
  IndianRupee,
  Loader2,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import api, { getApiError } from '../api/client';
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

const PAYMENT_FILTERS = ['ALL', 'UNPAID', 'PARTIAL', 'PAID'];

export const InvoicesPage: React.FC = () => {
  const { hasPrivilege } = useAuth();
  const canAdd = hasPrivilege('INVOICES', 'add');
  const canEdit = hasPrivilege('INVOICES', 'edit');
  const canDelete = hasPrivilege('INVOICES', 'delete');
  const canPrint = hasPrivilege('INVOICES', 'print');

  const [invoices, setInvoices] = useState<InvoiceList[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [masterItems, setMasterItems] = useState<Item[]>([]);
  const [company, setCompany] = useState<CompanyProfile | null>(null);
  const [terms, setTerms] = useState<TermsTemplate | null>(null);

  const [search, setSearch] = useState('');
  const [payFilter, setPayFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [invoiceNo, setInvoiceNo] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(addDaysISO(15));
  const [customerId, setCustomerId] = useState<number | ''>('');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<EditableLineItem[]>([]);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  // Payment Modal
  const [payInv, setPayInv] = useState<InvoiceDetail | null>(null);
  const [payDate, setPayDate] = useState(todayISO());
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('UPI');
  const [payType, setPayType] = useState('ADVANCE');
  const [payRef, setPayRef] = useState('');
  const [payRemarks, setPayRemarks] = useState('');
  const [payErr, setPayErr] = useState('');
  const [paySaving, setPaySaving] = useState(false);

  // Print & PDF Modal
  const [printDoc, setPrintDoc] = useState<InvoiceDetail | null>(null);
  const [pdfDoc, setPdfDoc] = useState<InvoiceDetail | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const loadList = async (s = search, pf = payFilter) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<InvoiceList[]>('/invoices', {
        params: { search: s || undefined, paymentStatus: pf },
      });
      setInvoices(data);
    } catch (err) {
      setError(getApiError(err, 'Failed to load invoices'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
    Promise.all([
      api.get<Customer[]>('/customers/lookup'),
      api.get<Item[]>('/items/lookup'),
      api.get<CompanyProfile>('/company'),
      api.get<TermsTemplate | null>('/terms-templates/default/INVOICE'),
    ])
      .then(([cRes, iRes, compRes, tRes]) => {
        setCustomers(cRes.data);
        setMasterItems(iRes.data);
        setCompany(compRes.data);
        setTerms(tRes.data);
      })
      .catch(() => {});
  }, []);

  const openNew = async () => {
    setEditingId(null);
    setInvoiceDate(todayISO());
    setDueDate(addDaysISO(15));
    setCustomerId(customers[0]?.customerId ?? '');
    setDiscountAmount(0);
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
    try {
      const { data } = await api.get<{ nextNumber: string }>('/document-sequences/next/INVOICE');
      setInvoiceNo(data.nextNumber);
    } catch {
      setInvoiceNo('');
    }
    setModalOpen(true);
  };

  const openEdit = async (id: number) => {
    try {
      const { data } = await api.get<InvoiceDetail>(`/invoices/${id}`);
      setEditingId(data.invoiceId);
      setInvoiceNo(data.invoiceNo);
      setInvoiceDate(data.invoiceDate);
      setDueDate(data.dueDate || '');
      setCustomerId(data.customerId);
      setDiscountAmount(data.discountAmount);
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
        discountAmount,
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
      setModalOpen(false);
      await loadList();
      void showSuccessAlert('Saved!', editingId ? 'Invoice updated successfully.' : 'Invoice created successfully.');
    } catch (err) {
      setFormErr(getApiError(err, 'Failed to save invoice'));
    } finally {
      setSaving(false);
    }
  };

  const openPayments = async (id: number) => {
    try {
      const { data } = await api.get<InvoiceDetail>(`/invoices/${id}`);
      setPayInv(data);
      setPayDate(todayISO());
      const defaultAmt =
        data.paidAmount === 0
          ? Math.round(data.totalAmount * 0.8 * 100) / 100
          : data.balanceAmount;
      setPayAmount(defaultAmt > 0 ? String(defaultAmt) : '');
      setPayType(data.paidAmount === 0 ? 'ADVANCE' : 'BALANCE');
      setPayMode('UPI');
      setPayRef('');
      setPayRemarks('');
      setPayErr('');
    } catch (err) {
      alert(getApiError(err, 'Failed to load invoice payments'));
    }
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInv) return;
    setPayErr('');
    setPaySaving(true);
    try {
      const { data } = await api.post<InvoiceDetail>(`/invoices/${payInv.invoiceId}/payments`, {
        paymentDate: payDate,
        amount: Number(payAmount),
        paymentMode: payMode,
        referenceNo: payRef || null,
        paymentType: payType,
        remarks: payRemarks || null,
      });
      setPayInv(data);
      setPayAmount(data.balanceAmount > 0 ? String(data.balanceAmount) : '');
      setPayType('BALANCE');
      setPayRef('');
      setPayRemarks('');
      await loadList();
      void showSuccessAlert('Payment Recorded!', 'Payment entry saved successfully.');
    } catch (err) {
      setPayErr(getApiError(err, 'Failed to record payment'));
    } finally {
      setPaySaving(false);
    }
  };

  const handleDeletePayment = async (paymentId: number) => {
    if (!payInv || !confirm('Remove this payment entry?')) return;
    try {
      const { data } = await api.delete<InvoiceDetail>(
        `/invoices/${payInv.invoiceId}/payments/${paymentId}`
      );
      setPayInv(data);
      await loadList();
    } catch (err) {
      alert(getApiError(err, 'Failed to delete payment'));
    }
  };

  const handleCancel = async (inv: InvoiceList) => {
    if (!confirm(`Cancel invoice ${inv.invoiceNo}?`)) return;
    try {
      await api.patch(`/invoices/${inv.invoiceId}/cancel`);
      await loadList();
    } catch (err) {
      alert(getApiError(err, 'Failed to cancel invoice'));
    }
  };

  const handleDelete = async (inv: InvoiceList) => {
    if (!confirm(`Delete invoice ${inv.invoiceNo}?`)) return;
    try {
      await api.delete(`/invoices/${inv.invoiceId}`);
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
      await api.post(`/invoices/${id}/log-print`);
      const { data } = await api.get<InvoiceDetail>(`/invoices/${id}`);
      setPdfDoc(data);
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
          <h1 className="text-2xl font-bold text-slate-900">Invoices & Payments</h1>
          <p className="text-sm text-slate-500">GST invoicing with 80% advance & 20% balance payment tracking</p>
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
          {PAYMENT_FILTERS.map((pf) => (
            <button
              key={pf}
              onClick={() => {
                setPayFilter(pf);
                loadList(search, pf);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                payFilter === pf
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {pf}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadList(search, payFilter);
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
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            Loading...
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
                {inv.status === 'CANCELLED' ? (
                  <StatusBadge value="CANCELLED" />
                ) : (
                  <StatusBadge value={inv.paymentStatus} />
                )}
              </div>

              <div>
                <div className="font-semibold text-sm text-slate-900">{inv.customerName}</div>
                <div className="text-xs text-slate-500">{inv.customerPhone}</div>
              </div>

              <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-lg p-2.5 text-center text-xs">
                <div>
                  <div className="text-slate-500">Total</div>
                  <div className="font-bold text-slate-900">{formatINR(inv.totalAmount)}</div>
                </div>
                <div>
                  <div className="text-emerald-700">Paid</div>
                  <div className="font-bold text-emerald-700">{formatINR(inv.paidAmount)}</div>
                </div>
                <div>
                  <div className="text-rose-700">Balance</div>
                  <div className="font-bold text-rose-700">{formatINR(inv.balanceAmount)}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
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
                {inv.status === 'ACTIVE' && (
                  <button
                    onClick={() => openPayments(inv.invoiceId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700"
                  >
                    <IndianRupee className="w-3.5 h-3.5" /> Pay
                  </button>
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
                {canDelete && inv.paidAmount === 0 && (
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
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Paid</th>
              <th className="px-4 py-3 text-right">Balance</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            ) : invoices.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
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
                  <td className="px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                    {formatINR(inv.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-700 whitespace-nowrap">
                    {formatINR(inv.paidAmount)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-rose-700 whitespace-nowrap">
                    {formatINR(inv.balanceAmount)}
                  </td>
                  <td className="px-4 py-3 text-center space-y-1">
                    {inv.status === 'CANCELLED' ? (
                      <StatusBadge value="CANCELLED" />
                    ) : (
                      <StatusBadge value={inv.paymentStatus} />
                    )}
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
                    {inv.status === 'ACTIVE' && (
                      <button
                        onClick={() => openPayments(inv.invoiceId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        title="Payments"
                      >
                        <IndianRupee className="w-3.5 h-3.5" /> Pay
                      </button>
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
                    {canDelete && inv.paidAmount === 0 && (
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
                    placeholder="-- Select Customer --"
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
                discountAmount={discountAmount}
                onDiscountChange={setDiscountAmount}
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

      {/* Payments Modal */}
      {payInv && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 overflow-y-auto overflow-x-hidden p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl mx-auto my-2 sm:my-8 p-3.5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Payments — {payInv.invoiceNo}
                </h3>
                <p className="text-xs text-slate-500">{payInv.customer.customerName}</p>
              </div>
              <button onClick={() => setPayInv(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 sm:p-3 flex flex-col justify-between min-w-0">
                <div className="text-[10px] sm:text-[11px] font-semibold text-slate-500 uppercase">Invoice Total</div>
                <div className="text-sm sm:text-base font-bold text-slate-900 mt-1 truncate">{formatINR(payInv.totalAmount)}</div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 sm:p-3 flex flex-col justify-between min-w-0">
                <div className="text-[10px] sm:text-[11px] font-semibold text-emerald-700 uppercase">Paid</div>
                <div className="text-sm sm:text-base font-bold text-emerald-800 mt-1 truncate">{formatINR(payInv.paidAmount)}</div>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-lg p-2.5 sm:p-3 flex flex-col justify-between min-w-0">
                <div className="text-[10px] sm:text-[11px] font-semibold text-rose-700 uppercase">Balance Due</div>
                <div className="text-sm sm:text-base font-bold text-rose-800 mt-1 truncate">{formatINR(payInv.balanceAmount)}</div>
              </div>
            </div>

            {/* Record Payment Form */}
            {canEdit && payInv.balanceAmount > 0 && (
              <form onSubmit={handleAddPayment} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-800">Record Payment</h4>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPayType('ADVANCE');
                        setPayAmount(String(Math.round(payInv.totalAmount * 0.8 * 100) / 100));
                      }}
                      className="px-2.5 py-1 text-xs font-semibold rounded bg-sky-100 text-sky-800 hover:bg-sky-200"
                    >
                      80% Advance
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPayType(payInv.paidAmount === 0 ? 'FULL' : 'BALANCE');
                        setPayAmount(String(payInv.balanceAmount));
                      }}
                      className="px-2.5 py-1 text-xs font-semibold rounded bg-teal-100 text-teal-800 hover:bg-teal-200"
                    >
                      {payInv.paidAmount === 0 ? 'Full Payment' : 'Full Balance'}
                    </button>
                  </div>
                </div>

                {payErr && <div className="p-2.5 rounded bg-rose-50 text-rose-700 text-xs">{payErr}</div>}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
                    <input
                      type="date"
                      required
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Amount *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={payInv.balanceAmount}
                      required
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Type *</label>
                    <ResponsiveSelect
                      required
                      value={payType}
                      onChange={(val) => {
                        setPayType(val);
                        if (val === 'FULL' || val === 'BALANCE') {
                          setPayAmount(String(payInv.balanceAmount));
                        } else if (val === 'ADVANCE') {
                          setPayAmount(
                            String(Math.min(payInv.balanceAmount, Math.round(payInv.totalAmount * 0.8 * 100) / 100))
                          );
                        }
                      }}
                      className="px-2.5 py-1.5"
                      options={[
                        { value: 'ADVANCE', label: 'ADVANCE' },
                        { value: 'BALANCE', label: 'BALANCE' },
                        { value: 'FULL', label: 'FULL PAYMENT' },
                      ]}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mode *</label>
                    <ResponsiveSelect
                      required
                      value={payMode}
                      onChange={(val) => setPayMode(val)}
                      className="px-2.5 py-1.5"
                      options={[
                        { value: 'UPI', label: 'UPI' },
                        { value: 'CASH', label: 'CASH' },
                        { value: 'BANK', label: 'BANK' },
                        { value: 'CHEQUE', label: 'CHEQUE' },
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Reference / UTR / Cheque No</label>
                    <input
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="Txn / Cheque number"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
                    <input
                      value={payRemarks}
                      onChange={(e) => setPayRemarks(e.target.value)}
                      placeholder="Optional note"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={paySaving}
                    className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {paySaving ? 'Recording...' : 'Add Payment'}
                  </button>
                </div>
              </form>
            )}

            {/* Payment History */}
            <div>
              <h4 className="text-sm font-bold text-slate-800 mb-2">Payment History</h4>
              {payInv.payments.length === 0 ? (
                <div className="text-sm text-slate-500 text-center py-4 border border-dashed border-slate-200 rounded-lg">
                  No payments recorded yet.
                </div>
              ) : (
                <>
                  {/* Mobile Cards */}
                  <div className="sm:hidden space-y-2.5">
                    {payInv.payments.map((p) => (
                      <div
                        key={p.paymentId}
                        className="border border-slate-200 rounded-lg p-3 bg-white flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-500">
                            {formatDate(p.paymentDate)}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-emerald-700">
                              {formatINR(p.amount)}
                            </span>
                            {canEdit && (
                              <button
                                onClick={() => handleDeletePayment(p.paymentId)}
                                className="p-1 text-rose-500 hover:text-rose-700"
                                title="Remove payment"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5">
                            <StatusBadge value={p.paymentType} />
                            <span className="font-semibold text-slate-700">{p.paymentMode}</span>
                          </div>
                          {(p.referenceNo || p.remarks) && (
                            <span className="text-slate-500 truncate max-w-full">
                              {p.referenceNo || '-'}
                              {p.remarks ? ` (${p.remarks})` : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden sm:block border border-slate-200 rounded-lg overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase">
                        <tr>
                          <th className="px-3 py-2 text-left">Date</th>
                          <th className="px-3 py-2 text-left">Type / Mode</th>
                          <th className="px-3 py-2 text-left">Ref / Remarks</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                          {canEdit && <th className="px-3 py-2 w-10" />}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {payInv.payments.map((p) => (
                          <tr key={p.paymentId}>
                            <td className="px-3 py-2 whitespace-nowrap">{formatDate(p.paymentDate)}</td>
                            <td className="px-3 py-2 space-x-1">
                              <StatusBadge value={p.paymentType} />
                              <span className="font-semibold text-slate-700">{p.paymentMode}</span>
                            </td>
                            <td className="px-3 py-2 text-slate-600">
                              {p.referenceNo || '-'}
                              {p.remarks ? ` (${p.remarks})` : ''}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-emerald-700 whitespace-nowrap">
                              {formatINR(p.amount)}
                            </td>
                            {canEdit && (
                              <td className="px-3 py-2 text-right">
                                <button
                                  onClick={() => handleDeletePayment(p.paymentId)}
                                  className="p-1 text-rose-500 hover:text-rose-700"
                                  title="Remove payment"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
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
