import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minimize2, Printer, X } from 'lucide-react';
import type { CompanyProfile, InvoiceDetail, QuotationDetail, TermsTemplate } from '../types';
import { formatDate, formatINR, numberToIndianWords } from '../utils/format';
import { resolveApiAssetUrl } from '../api/client';

interface Props {
  type: 'QUOTATION' | 'INVOICE';
  document: QuotationDetail | InvoiceDetail;
  company: CompanyProfile | null;
  terms: TermsTemplate | null;
  onClose: () => void;
  onAfterPrint?: () => void;
}

const A4_WIDTH_PX = 794; // 210mm at 96dpi

export const PrintDocumentModal: React.FC<Props> = ({
  type,
  document: doc,
  company,
  terms,
  onClose,
  onAfterPrint,
}) => {
  const isInvoice = type === 'INVOICE';
  const inv = isInvoice ? (doc as InvoiceDetail) : null;
  const quot = !isInvoice ? (doc as QuotationDetail) : null;
  const hasGst =
    doc.igstAmount > 0 ||
    doc.cgstAmount > 0 ||
    doc.sgstAmount > 0 ||
    doc.items.some((item) => Number(item.gstPercent) > 0);

  const viewportRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(1123);
  const [zoomFull, setZoomFull] = useState(false);

  const defaultBank = company?.bankAccounts.find((b) => b.isDefault && b.isActive) || company?.bankAccounts[0];

  useEffect(() => {
    document.body.classList.add('is-printing-doc');
    return () => {
      document.body.classList.remove('is-printing-doc');
    };
  }, []);

  useEffect(() => {
    const updateScale = () => {
      const vw = viewportRef.current?.clientWidth ?? window.innerWidth - 16;
      const nextScale = vw < A4_WIDTH_PX ? Math.max(0.3, vw / A4_WIDTH_PX) : 1;
      setFitScale(nextScale);
      if (sheetRef.current) {
        setSheetHeight(sheetRef.current.scrollHeight || 1123);
      }
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    if (viewportRef.current) ro.observe(viewportRef.current);
    if (sheetRef.current) ro.observe(sheetRef.current);
    window.addEventListener('resize', updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, [doc, company, terms]);

  const activeScale = zoomFull ? 1 : fitScale;

  const handlePrint = () => {
    onAfterPrint?.();
    setTimeout(() => window.print(), 100);
  };

  const customerAddress = [
    doc.customer.addressLine1,
    doc.customer.addressLine2,
    [doc.customer.city, doc.customer.state, doc.customer.pincode].filter(Boolean).join(', '),
  ]
    .filter(Boolean)
    .join(', ');

  const companyAddress = [
    company?.addressLine1,
    company?.addressLine2,
    [company?.city, company?.state, company?.pincode].filter(Boolean).join(' - '),
  ]
    .filter(Boolean)
    .join(', ');

  return createPortal(
    <div className="fixed inset-0 z-50 bg-slate-900/70 overflow-y-auto p-2 sm:p-6 print-modal-backdrop">
      <div className="max-w-[820px] mx-auto">
        {/* Action Bar */}
        <div className="bg-slate-800 text-white px-3 sm:px-4 py-2.5 rounded-t-xl flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="font-semibold text-xs sm:text-sm truncate">
            {isInvoice ? `Invoice — ${inv?.invoiceNo}` : `Rate Quotation — ${quot?.quotNo}`}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            {fitScale < 0.99 && (
              <button
                type="button"
                onClick={() => setZoomFull((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-medium"
              >
                {zoomFull ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" /> Fit A4
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" /> 100%
                  </>
                )}
              </button>
            )}
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs sm:text-sm font-semibold"
            >
              <Printer className="w-4 h-4" />
              Print / PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-300 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Viewport container that measures available width and centers A4 paper */}
        <div
          ref={viewportRef}
          className={`bg-slate-200/90 rounded-b-xl border border-t-0 border-slate-300 p-0 sm:p-3 print-scale-wrapper ${
            zoomFull ? 'overflow-x-auto' : 'overflow-hidden flex justify-center'
          }`}
        >
          <div
            style={{
              width: `${Math.round(A4_WIDTH_PX * activeScale)}px`,
              height: `${Math.round(sheetHeight * activeScale)}px`,
            }}
            className="print-scale-wrapper relative shrink-0"
          >
            {/* Full A4 Sheet (Fixed 794px width = 210mm A4) */}
            <div
              ref={sheetRef}
              style={{
                width: `${A4_WIDTH_PX}px`,
                transform: `scale(${activeScale})`,
                transformOrigin: 'top left',
              }}
              className="relative overflow-hidden bg-white p-8 shadow-xl border border-slate-200 min-h-[1123px] flex flex-col justify-between print-container text-slate-900"
            >
              {/* Centered Logo Watermark */}
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
              >
                <img
                  src={resolveApiAssetUrl(company?.logoPath) || '/logo.jpg'}
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (!target.src.endsWith('/logo.jpg')) {
                      target.src = '/logo.jpg';
                    }
                  }}
                  alt=""
                  className="w-[430px] h-[430px] object-contain opacity-[0.08] translate-y-16"
                />
              </div>

              <div className="relative z-10">
                {/* Header */}
                <div className="flex flex-row justify-between gap-4 pb-4 border-b-2 border-slate-800">
                  <div className="flex items-start gap-4">
                    <img
                      src={resolveApiAssetUrl(company?.logoPath) || '/logo.jpg'}
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.src.endsWith('/logo.jpg')) {
                          target.src = '/logo.jpg';
                        }
                      }}
                      alt="Isha Shutters Logo"
                      className="h-24 w-24 object-contain border border-slate-200 rounded-lg p-1 bg-white shrink-0"
                    />
                    <div>
                      <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 uppercase">
                        {company?.companyName || 'Isha Shutters'}
                      </h1>
                      {company?.tagline && <p className="text-xs text-slate-600 mt-0.5">{company.tagline}</p>}
                      <p className="text-xs text-slate-600 mt-1 max-w-md">{companyAddress}</p>
                      <div className="text-xs text-slate-700 mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
                        {company?.phone?.trim() && <span>Phone: {company.phone.trim()}</span>}
                        {company?.email?.trim() && <span>Email: {company.email.trim()}</span>}
                        {company?.gstin?.trim() && (
                          <span className="font-semibold">GSTIN: {company.gstin.trim()}</span>
                        )}
                        {company?.stateCode?.trim() && <span>State Code: {company.stateCode.trim()}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="inline-block px-3 py-1 bg-slate-900 text-white text-xs font-bold uppercase tracking-wider rounded">
                      {isInvoice ? 'Invoice' : 'Rate Quotation'}
                    </div>
                    <div className="mt-2 text-lg font-bold text-slate-900">
                      {isInvoice ? inv?.invoiceNo : quot?.quotNo}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Date: <span className="font-semibold text-slate-900">{formatDate(isInvoice ? inv?.invoiceDate : quot?.quotDate)}</span>
                    </div>
                    {isInvoice && inv?.dueDate && (
                      <div className="text-xs text-slate-600">
                        Due Date: <span className="font-semibold text-slate-900">{formatDate(inv.dueDate)}</span>
                      </div>
                    )}
                    {isInvoice && inv?.quotNo && (
                      <div className="text-xs text-slate-600">
                        Ref Quot: <span className="font-semibold text-slate-900">{inv.quotNo}</span>
                      </div>
                    )}
                    {!isInvoice && quot?.validUntil && (
                      <div className="text-xs text-slate-600">
                        Valid Until: <span className="font-semibold text-slate-900">{formatDate(quot.validUntil)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Customer Block */}
                <div className="mt-4 grid grid-cols-2 gap-4 bg-slate-50/75 border border-slate-200 rounded-lg p-3.5 text-xs">
                  <div>
                    <div className="font-bold text-slate-500 uppercase tracking-wider text-[11px] mb-1">
                      Bill To
                    </div>
                    <div className="font-bold text-sm text-slate-900">{doc.customer.customerName}</div>
                    {customerAddress && <div className="text-slate-700 mt-0.5">{customerAddress}</div>}
                    <div className="text-slate-700 mt-1">
                      Phone: {doc.customer.phone}
                      {doc.customer.altPhone ? ` / ${doc.customer.altPhone}` : ''}
                    </div>
                    {doc.customer.gstin?.trim() && (
                      <div className="font-semibold text-slate-900 mt-0.5">
                        GSTIN: {doc.customer.gstin.trim()}{' '}
                        {doc.customer.stateCode?.trim() ? `(State Code: ${doc.customer.stateCode.trim()})` : ''}
                      </div>
                    )}
                  </div>
                  <div className="text-right flex flex-col justify-between">
                    {isInvoice ? (
                      <div>
                        <div className="font-bold text-slate-500 uppercase tracking-wider text-[11px]">
                          Payment Status
                        </div>
                        <div className="font-bold text-sm mt-0.5">{inv?.paymentStatus}</div>
                        {inv && inv.balanceAmount > 0 && (
                          <>
                            <div className="text-slate-600 mt-1">
                              Paid: <span className="font-semibold text-emerald-700">{formatINR(inv.paidAmount)}</span>
                            </div>
                            <div className="text-slate-600">
                              Balance: <span className="font-semibold text-rose-700">{formatINR(inv.balanceAmount)}</span>
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      <div>
                        <div className="font-bold text-slate-500 uppercase tracking-wider text-[11px]">
                          Quotation Status
                        </div>
                        <div className="font-bold text-sm mt-0.5">{quot?.status}</div>
                        <div className="text-slate-600 mt-1">Payment: 80% Advance, 20% Balance</div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Items Table */}
                <div className="mt-4">
                  <table className="w-full border-collapse border border-slate-300 text-xs">
                    <thead>
                      <tr className="bg-slate-100/80 text-slate-800">
                        <th className="border border-slate-300 px-2 py-2 text-center w-10">S.No</th>
                        <th className="border border-slate-300 px-2 py-2 text-left">Material / Description</th>
                        {isInvoice && <th className="border border-slate-300 px-2 py-2 text-center w-16">HSN</th>}
                        <th className="border border-slate-300 px-2 py-2 text-center w-20">Size</th>
                        <th className="border border-slate-300 px-2 py-2 text-right w-16">Sq.Ft</th>
                        <th className="border border-slate-300 px-2 py-2 text-right w-14">Qty</th>
                        <th className="border border-slate-300 px-2 py-2 text-right w-20">Rate</th>
                        {hasGst && <th className="border border-slate-300 px-2 py-2 text-right w-14">GST%</th>}
                        <th className="border border-slate-300 px-2 py-2 text-right w-24">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {doc.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="border border-slate-300 px-2 py-1.5 text-center">{item.sNo}</td>
                          <td className="border border-slate-300 px-2 py-1.5 font-medium">{item.material}</td>
                          {isInvoice && (
                            <td className="border border-slate-300 px-2 py-1.5 text-center">
                              {(item as InvoiceDetail['items'][number]).hsnCode || '-'}
                            </td>
                          )}
                          <td className="border border-slate-300 px-2 py-1.5 text-center">{item.size || '-'}</td>
                          <td className="border border-slate-300 px-2 py-1.5 text-right">
                            {item.sq != null ? Number(item.sq).toFixed(2) : '-'}
                          </td>
                          <td className="border border-slate-300 px-2 py-1.5 text-right">{item.qty}</td>
                          <td className="border border-slate-300 px-2 py-1.5 text-right">
                            {Number(item.rate).toFixed(2)}
                          </td>
                          {hasGst && (
                            <td className="border border-slate-300 px-2 py-1.5 text-right">{item.gstPercent}%</td>
                          )}
                          <td className="border border-slate-300 px-2 py-1.5 text-right font-semibold">
                            {Number(item.amount).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Totals & Amount in Words */}
                <div className="mt-4 grid grid-cols-12 gap-4 items-start">
                  <div className="col-span-7 space-y-3 text-xs">
                    <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/75">
                      <div className="font-bold text-slate-600 uppercase text-[10px]">Amount in Words</div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {numberToIndianWords(doc.totalAmount)}
                      </div>
                    </div>

                    {defaultBank && (
                      <div className="border border-slate-200 rounded-lg p-3">
                        <div className="font-bold text-slate-600 uppercase text-[10px] mb-1">Bank Details</div>
                        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-slate-700">
                          <span>Bank: <strong>{defaultBank.bankName}</strong></span>
                          <span>A/c Name: <strong>{defaultBank.accountName}</strong></span>
                          <span>A/c No: <strong>{defaultBank.accountNumber}</strong></span>
                          <span>IFSC: <strong>{defaultBank.ifscCode}</strong></span>
                          {defaultBank.branch && <span className="col-span-2">Branch: {defaultBank.branch}</span>}
                        </div>
                      </div>
                    )}

                    {doc.notes && (
                      <div className="text-slate-700">
                        <span className="font-bold">Notes: </span>
                        {doc.notes}
                      </div>
                    )}
                  </div>

                  <div className="col-span-5 border border-slate-300 rounded-lg p-3 text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Sub Total</span>
                      <span className="font-semibold">{formatINR(doc.subTotal)}</span>
                    </div>
                    {doc.discountAmount > 0 && (
                      <div className="flex justify-between text-rose-700">
                        <span>Discount</span>
                        <span>- {formatINR(doc.discountAmount)}</span>
                      </div>
                    )}
                    {hasGst &&
                      (doc.igstAmount > 0 ? (
                        <div className="flex justify-between">
                          <span className="text-slate-600">IGST</span>
                          <span className="font-semibold">{formatINR(doc.igstAmount)}</span>
                        </div>
                      ) : (
                        (doc.cgstAmount > 0 || doc.sgstAmount > 0) && (
                          <>
                            <div className="flex justify-between">
                              <span className="text-slate-600">CGST</span>
                              <span className="font-semibold">{formatINR(doc.cgstAmount)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-600">SGST</span>
                              <span className="font-semibold">{formatINR(doc.sgstAmount)}</span>
                            </div>
                          </>
                        )
                      ))}
                    <div className="flex justify-between text-slate-500">
                      <span>Round Off</span>
                      <span>{doc.roundOff >= 0 ? `+${doc.roundOff.toFixed(2)}` : doc.roundOff.toFixed(2)}</span>
                    </div>
                    <div className="pt-2 border-t border-slate-300 flex justify-between text-sm font-bold text-slate-900">
                      <span>Grand Total</span>
                      <span>{formatINR(doc.totalAmount)}</span>
                    </div>
                    {isInvoice && inv && inv.balanceAmount > 0 && (
                      <>
                        <div className="flex justify-between text-emerald-700 pt-1">
                          <span>Paid Amount</span>
                          <span className="font-semibold">{formatINR(inv.paidAmount)}</span>
                        </div>
                        <div className="flex justify-between text-rose-700 font-bold">
                          <span>Balance Due</span>
                          <span>{formatINR(inv.balanceAmount)}</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Terms & Signature pinned at bottom of A4 */}
              <div className="relative z-10 mt-8 pt-4 border-t border-slate-300 grid grid-cols-12 gap-4 items-end text-xs">
                <div className="col-span-8">
                  {terms && (
                    <div>
                      <div className="font-bold text-slate-700 uppercase text-[10px] mb-1">
                        Terms & Conditions
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-slate-600 leading-relaxed">
                        {terms.termsText}
                      </pre>
                    </div>
                  )}
                </div>
                <div className="col-span-4 text-right">
                  <div className="text-[11px] font-semibold text-slate-700 mb-2">
                    For {company?.companyName || 'Isha Shutters'}
                  </div>
                  {company?.signaturePath ? (
                    <img
                      src={resolveApiAssetUrl(company.signaturePath)}
                      alt="Signature"
                      className="h-12 ml-auto object-contain mb-1"
                    />
                  ) : (
                    <div className="h-10" />
                  )}
                  <div className="border-t border-slate-400 inline-block pt-1 px-4 text-[11px] font-semibold text-slate-800">
                    Authorised Signatory
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    window.document.body
  );
};
