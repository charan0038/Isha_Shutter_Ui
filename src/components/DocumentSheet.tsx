import React, { forwardRef, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Globe, Mail } from 'lucide-react';
import type { CompanyProfile, InvoiceDetail, QuotationDetail, TermsTemplate } from '../types';
import { formatDate, formatINR, numberToIndianWords } from '../utils/format';
import { resolveApiAssetUrl } from '../api/client';
import { downloadElementAsPdf } from '../utils/pdf';

export const A4_WIDTH_PX = 794; // 210mm at 96dpi

export interface DocumentSheetProps {
  type: 'QUOTATION' | 'INVOICE';
  document: QuotationDetail | InvoiceDetail;
  company: CompanyProfile | null;
  terms: TermsTemplate | null;
  scale?: number;
}

export const DocumentSheet = forwardRef<HTMLDivElement, DocumentSheetProps>(
  ({ type, document: doc, company, terms, scale = 1 }, ref) => {
    const isInvoice = type === 'INVOICE';
    const inv = isInvoice ? (doc as InvoiceDetail) : null;
    const quot = !isInvoice ? (doc as QuotationDetail) : null;
    const hasGst =
      doc.igstAmount > 0 ||
      doc.cgstAmount > 0 ||
      doc.sgstAmount > 0 ||
      doc.items.some((item) => Number(item.gstPercent) > 0);

    const defaultBank =
      company?.bankAccounts.find((b) => b.isDefault && b.isActive) || company?.bankAccounts[0];

    const customerAddress = [
      doc.customer.addressLine1,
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

    return (
      <div
        ref={ref}
        style={{
          width: `${A4_WIDTH_PX}px`,
          transform: scale === 1 ? 'none' : `scale(${scale})`,
          transformOrigin: 'top left',
        }}
        className="relative overflow-hidden bg-white p-8 shadow-xl border border-slate-200 min-h-[1123px] flex flex-col justify-between print-container text-slate-900"
      >
        {/* Centered Logo Watermark (I icon only) */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
        >
          <img
            src="/logo-icon.jpg"
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.src.endsWith('/logo.jpg')) {
                target.src = '/logo.jpg';
              }
            }}
            alt=""
            className="w-[340px] h-[420px] object-contain opacity-[0.08] translate-y-16"
          />
        </div>

        <div className="relative z-10">
          {/* Header */}
          <div className="flex flex-row items-center justify-between gap-4 pb-4 border-b-2 border-slate-800">
            <img
              src="/logo-icon.jpg"
              onError={(e) => {
                const target = e.currentTarget;
                if (!target.src.endsWith('/logo.jpg')) {
                  target.src = '/logo.jpg';
                }
              }}
              alt="Isha Shutters Logo"
              className="h-28 w-28 object-contain shrink-0 ml-5"
            />
            <div className="flex-1 text-center flex flex-col items-center justify-center px-2">
              <h1 className="text-[25px] leading-tight font-extrabold tracking-tight uppercase">
                {(() => {
                  const fullName = (company?.companyName || 'Isha Shutters').trim();
                  const spaceIdx = fullName.indexOf(' ');
                  if (spaceIdx > 0) {
                    return (
                      <>
                        <span className="text-[#B08831]">{fullName.slice(0, spaceIdx)}</span>{' '}
                        <span className="text-[#2F281E]">{fullName.slice(spaceIdx + 1)}</span>
                      </>
                    );
                  }
                  return <span className="text-[#B08831]">{fullName}</span>;
                })()}
              </h1>
              <p className="text-xs font-bold tracking-wide text-[#B08831] mt-0.5">
                {company?.tagline || 'ALL TYPE OF ROLLING SHUTTERS & FABRICATOR'}
              </p>
              <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto">{companyAddress}</p>
              <div className="text-xs mt-1.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 leading-none">
                {company?.website?.trim() && (
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#B08831] leading-none whitespace-nowrap">
                    <span
                      data-pdf-contact-icon="true"
                      className="inline-flex items-center justify-center shrink-0"
                    >
                      <Globe className="w-3 h-3 shrink-0" strokeWidth={2.25} />
                    </span>
                    <span>{company.website.trim()}</span>
                  </span>
                )}
                {company?.email?.trim() && (
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#B08831] leading-none whitespace-nowrap">
                    <span
                      data-pdf-contact-icon="true"
                      className="inline-flex items-center justify-center shrink-0"
                    >
                      <Mail className="w-3 h-3 shrink-0" strokeWidth={2.25} />
                    </span>
                    <span>{company.email.trim()}</span>
                  </span>
                )}
                {company?.gstin?.trim() && (
                  <span className="font-semibold text-[#2F281E] leading-none whitespace-nowrap">
                    <span className="font-bold text-[#B08831]">GSTIN:</span> {company.gstin.trim()}
                  </span>
                )}
              </div>
            </div>

            <div className="text-right shrink-0">
              {company?.phone?.trim() && (
                <div className="text-sm font-extrabold tracking-wide">
                  <span className="text-[#B08831]">Ph:</span>{' '}
                  <span className="text-[#2F281E]">{company.phone.trim()}</span>
                </div>
              )}
              <div className="mt-2 text-lg font-bold text-slate-900">
                {isInvoice ? inv?.invoiceNo : quot?.quotNo}
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                Date:{' '}
                <span className="font-semibold text-slate-900">
                  {formatDate(isInvoice ? inv?.invoiceDate : quot?.quotDate)}
                </span>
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
                  Valid Until:{' '}
                  <span className="font-semibold text-slate-900">{formatDate(quot.validUntil)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Customer Block */}
          <div
            className={`mt-4 grid gap-4 bg-slate-50/75 border border-slate-200 rounded-lg p-3.5 text-xs ${
              isInvoice ? 'grid-cols-1' : 'grid-cols-2'
            }`}
          >
            <div>
              <div className="font-bold text-slate-500 uppercase tracking-wider text-[11px] mb-1">
                Bill To
              </div>
              <div className="font-bold text-sm text-slate-900">{doc.customer.customerName}</div>
              {customerAddress && (
                <div className="text-slate-700 mt-0.5 whitespace-pre-line">
                  <span className="font-bold text-[#B08831]">Billing Address:</span>{' '}
                  {customerAddress}
                </div>
              )}
              {doc.customer.addressLine2?.trim() && (
                <div className="text-slate-700 mt-0.5 whitespace-pre-line">
                  <span className="font-bold text-[#B08831]">Delivery Address:</span>{' '}
                  {doc.customer.addressLine2.trim()}
                </div>
              )}
              <div className="text-slate-700 mt-1">
                <span className="font-bold text-[#B08831]">Phone:</span> {doc.customer.phone}
                {doc.customer.altPhone ? ` / ${doc.customer.altPhone}` : ''}
              </div>
              {doc.customer.gstin?.trim() && (
                <div className="text-slate-700 mt-0.5">
                  <span className="font-bold text-[#B08831]">GSTIN:</span>{' '}
                  {doc.customer.gstin.trim()}{' '}
                  {doc.customer.stateCode?.trim() ? `(State Code: ${doc.customer.stateCode.trim()})` : ''}
                </div>
              )}
            </div>
            {!isInvoice && (
              <div className="text-right flex flex-col justify-between">
                <div>
                  <div className="font-bold text-slate-500 uppercase tracking-wider text-[11px]">
                    Quotation Status
                  </div>
                  <div className="font-bold text-sm mt-0.5">{quot?.status}</div>
                  <div className="text-slate-600 mt-1">Payment: 80% Advance, 20% Balance</div>
                </div>
              </div>
            )}
          </div>

          {/* Items Table */}
          <div className="mt-4">
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-[#B08831] text-white font-bold">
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
                <div className="font-bold text-[#B08831] uppercase text-[10px]">Amount in Words</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {numberToIndianWords(doc.totalAmount)}
                </div>
              </div>

              {terms && (
                <div className="border border-slate-200 rounded-lg p-3">
                  <div className="font-bold text-[#B08831] uppercase text-[10px] mb-1">
                    Terms & Conditions
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-slate-600 leading-relaxed">
                    {terms.termsText}
                  </pre>
                </div>
              )}

              {doc.notes && (
                <div className="text-slate-700">
                  <span className="font-bold text-[#B08831]">Notes: </span>
                  {doc.notes}
                </div>
              )}
            </div>

            <div className="col-span-5 border border-slate-300 rounded-lg p-3 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-600">Sub Total</span>
                <span className="font-semibold">{formatINR(doc.subTotal)}</span>
              </div>
              {!isInvoice && doc.discountAmount > 0 && (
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
              <div className="pt-2 border-t border-slate-300 flex justify-between text-sm font-extrabold text-[#B08831]">
                <span>Grand Total</span>
                <span>{formatINR(doc.totalAmount)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bank Details & Signature pinned at bottom of A4 */}
        <div className="relative z-10 mt-8 pt-4 border-t border-slate-300 grid grid-cols-12 gap-4 items-end text-xs">
          <div className="col-span-8">
            {defaultBank && (
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/75">
                <div className="font-bold text-[#B08831] uppercase text-[10px] mb-1">Bank Details</div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-slate-700">
                  <span>
                    Bank: <strong className="text-[#B08831]">{defaultBank.bankName}</strong>
                  </span>
                  <span>
                    A/c Name: <strong className="text-[#B08831]">{defaultBank.accountName}</strong>
                  </span>
                  <span>
                    A/c No: <strong className="text-[#B08831]">{defaultBank.accountNumber}</strong>
                  </span>
                  <span>
                    IFSC: <strong className="text-[#B08831]">{defaultBank.ifscCode}</strong>
                  </span>
                  {defaultBank.branch && <span className="col-span-2">Branch: {defaultBank.branch}</span>}
                </div>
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
    );
  }
);

DocumentSheet.displayName = 'DocumentSheet';

export const HiddenPdfSheet: React.FC<{
  type: 'QUOTATION' | 'INVOICE';
  document: QuotationDetail | InvoiceDetail | null;
  company: CompanyProfile | null;
  terms: TermsTemplate | null;
  onDone: () => void;
  onError?: (err: unknown) => void;
}> = ({ type, document: doc, company, terms, onDone, onError }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!doc) return;
    let cancelled = false;

    const run = async () => {
      try {
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (cancelled || !ref.current) return;
        const fileName =
          type === 'INVOICE' ? (doc as InvoiceDetail).invoiceNo : (doc as QuotationDetail).quotNo;
        await downloadElementAsPdf(ref.current, fileName);
      } catch (err) {
        if (!cancelled) onError?.(err);
      } finally {
        if (!cancelled) onDone();
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [doc, type]);

  if (!doc) return null;

  return createPortal(
    <div
      aria-hidden="true"
      className="fixed -left-[10000px] top-0 pointer-events-none opacity-0 no-print"
    >
      <DocumentSheet ref={ref} type={type} document={doc} company={company} terms={terms} />
    </div>,
    window.document.body
  );
};
