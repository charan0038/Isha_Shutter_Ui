import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Loader2, Maximize2, Minimize2, Printer, X } from 'lucide-react';
import type { CompanyProfile, InvoiceDetail, QuotationDetail, TermsTemplate } from '../types';
import { A4_WIDTH_PX, DocumentSheet } from './DocumentSheet';
import { downloadElementAsPdf } from '../utils/pdf';
import { showErrorAlert } from '../utils/alert';

interface Props {
  type: 'QUOTATION' | 'INVOICE';
  document: QuotationDetail | InvoiceDetail;
  company: CompanyProfile | null;
  terms: TermsTemplate | null;
  onClose: () => void;
  onAfterPrint?: () => void;
}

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
  const docNo = isInvoice ? inv?.invoiceNo || 'Invoice' : quot?.quotNo || 'Quotation';

  const viewportRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const pdfSheetRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(1123);
  const [zoomFull, setZoomFull] = useState(false);
  const [downloading, setDownloading] = useState(false);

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

  const handleDownloadPdf = async () => {
    const target = pdfSheetRef.current || sheetRef.current;
    if (!target || downloading) return;
    setDownloading(true);
    try {
      onAfterPrint?.();
      await downloadElementAsPdf(target, docNo);
    } catch {
      void showErrorAlert('Download Failed', 'Unable to generate PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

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
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs sm:text-sm font-semibold"
            >
              {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {downloading ? 'PDF...' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs sm:text-sm font-semibold"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
            <button
              type="button"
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
            <DocumentSheet
              ref={sheetRef}
              type={type}
              document={doc}
              company={company}
              terms={terms}
              scale={activeScale}
            />
          </div>
        </div>
      </div>
      {/* Unscaled offscreen sheet so mobile PDF downloads always match desktop A4 layout */}
      <div
        aria-hidden="true"
        className="fixed -left-[10000px] top-0 pointer-events-none opacity-0 no-print"
      >
        <DocumentSheet
          ref={pdfSheetRef}
          type={type}
          document={doc}
          company={company}
          terms={terms}
        />
      </div>
    </div>,
    window.document.body
  );
};
