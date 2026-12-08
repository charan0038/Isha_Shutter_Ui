import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Item } from '../types';
import { computeLineAmount, formatINR, parseSizeToSqFt } from '../utils/format';
import { ResponsiveSelect } from './ResponsiveSelect';
import { NumericInput } from './NumericInput';

export interface EditableLineItem {
  sNo: number;
  itemId?: number | null;
  material: string;
  hsnCode?: string | null;
  size?: string | null;
  sq?: number | null;
  qty: number;
  rate: number;
  gstPercent: number;
}

interface Props {
  items: EditableLineItem[];
  onChange: (items: EditableLineItem[]) => void;
  masterItems: Item[];
  showHsn?: boolean;
  showDiscount?: boolean;
  discountAmount?: number;
  onDiscountChange?: (val: number) => void;
  isInterState: boolean;
}

export const LineItemsEditor: React.FC<Props> = ({
  items,
  onChange,
  masterItems,
  showHsn = false,
  showDiscount = true,
  discountAmount = 0,
  onDiscountChange,
  isInterState,
}) => {
  const addRow = () => {
    onChange([
      ...items,
      {
        sNo: items.length + 1,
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
  };

  const removeRow = (index: number) => {
    if (items.length <= 1) return;
    const next = items
      .filter((_, i) => i !== index)
      .map((row, idx) => ({ ...row, sNo: idx + 1 }));
    onChange(next);
  };

  const updateRow = (index: number, patch: Partial<EditableLineItem>) => {
    const next = items.map((row, i) => (i === index ? { ...row, ...patch } : row));
    onChange(next);
  };

  const handleSelectMaster = (index: number, itemIdStr: string) => {
    if (!itemIdStr) {
      updateRow(index, { itemId: null });
      return;
    }
    const id = Number(itemIdStr);
    const found = masterItems.find((m) => m.itemId === id);
    if (!found) return;
    updateRow(index, {
      itemId: found.itemId,
      material: found.itemName,
      hsnCode: found.hsnCode || '',
      rate: found.defaultRate,
      gstPercent: found.gstPercent,
      sq: found.isAreaBased ? (items[index].sq ?? 1) : null,
    });
  };

  const handleSizeChange = (index: number, sizeVal: string) => {
    const parsedSq = parseSizeToSqFt(sizeVal);
    updateRow(index, {
      size: sizeVal,
      ...(parsedSq !== null ? { sq: parsedSq } : {}),
    });
  };

  // Compute totals matching backend BillingCalculationService
  const lineBases = items.map((l) => computeLineAmount(l.sq, l.qty, l.rate));
  const subTotal = lineBases.reduce((a, b) => a + b, 0);
  const clampedDiscount = Math.min(Math.max(discountAmount || 0, 0), subTotal);
  const ratio = subTotal > 0 ? (subTotal - clampedDiscount) / subTotal : 1;

  let totalTax = 0;
  items.forEach((line, idx) => {
    const taxable = lineBases[idx] * ratio;
    totalTax += Math.round(taxable * (line.gstPercent / 100) * 100) / 100;
  });

  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  if (isInterState) {
    igst = Math.round(totalTax * 100) / 100;
  } else {
    cgst = Math.round((totalTax / 2) * 100) / 100;
    sgst = Math.round((totalTax - cgst) * 100) / 100;
  }

  const rawTotal = subTotal - clampedDiscount + cgst + sgst + igst;
  const roundedTotal = Math.round(rawTotal);
  const roundOff = Math.round((roundedTotal - rawTotal) * 100) / 100;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold text-slate-800 text-xs sm:text-sm">
          Line Items <span className="font-normal text-slate-500">(Size e.g. 10x8 auto-calculates Sq.Ft)</span>
        </h4>
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Row
        </button>
      </div>

      {/* Mobile Card Editor */}
      <div className="md:hidden space-y-3">
        {items.map((row, idx) => {
          const amount = lineBases[idx];
          return (
            <div key={idx} className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600">Item #{idx + 1}</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-blue-700">{formatINR(amount)}</span>
                  <button
                    type="button"
                    disabled={items.length <= 1}
                    onClick={() => removeRow(idx)}
                    className="p-1 text-rose-500 hover:text-rose-700 disabled:opacity-30"
                    title="Remove row"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Item Master</label>
                <ResponsiveSelect
                  value={row.itemId ?? ''}
                  onChange={(val) => handleSelectMaster(idx, val)}
                  placeholder="-- Custom --"
                  className="px-2.5 py-2 text-xs"
                  options={masterItems.map((m) => ({
                    value: String(m.itemId),
                    label: `${m.itemCode} - ${m.itemName}`,
                  }))}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Material Description *</label>
                <input
                  type="text"
                  required
                  value={row.material}
                  onChange={(e) => updateRow(idx, { material: e.target.value })}
                  placeholder="Material / work description"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {showHsn && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">HSN</label>
                    <input
                      type="text"
                      value={row.hsnCode || ''}
                      onChange={(e) => updateRow(idx, { hsnCode: e.target.value })}
                      placeholder="7308"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Size</label>
                  <input
                    type="text"
                    value={row.size || ''}
                    onChange={(e) => handleSizeChange(idx, e.target.value)}
                    placeholder="10 x 8"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Sq.Ft</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={row.sq ?? ''}
                    onChange={(e) =>
                      updateRow(idx, { sq: e.target.value === '' ? null : Number(e.target.value) })
                    }
                    placeholder="-"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Qty *</label>
                  <NumericInput
                    step="0.01"
                    min="0.01"
                    required
                    emptyOnZero={false}
                    value={row.qty}
                    onChange={(val) => updateRow(idx, { qty: val })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Rate (₹) *</label>
                  <NumericInput
                    step="0.01"
                    min="0"
                    required
                    emptyOnZero={false}
                    value={row.rate}
                    onChange={(val) => updateRow(idx, { rate: val })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">GST %</label>
                  <NumericInput
                    step="0.01"
                    min="0"
                    max="28"
                    emptyOnZero
                    value={row.gstPercent}
                    onChange={(val) => updateRow(idx, { gstPercent: val })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table Editor */}
      <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
            <tr>
              <th className="px-2 py-2.5 text-left w-10">#</th>
              <th className="px-2 py-2.5 text-left min-w-[160px]">Item Master</th>
              <th className="px-2 py-2.5 text-left min-w-[200px]">Material Description *</th>
              {showHsn && <th className="px-2 py-2.5 text-left w-24">HSN</th>}
              <th className="px-2 py-2.5 text-left w-28">Size</th>
              <th className="px-2 py-2.5 text-right w-24">Sq.Ft</th>
              <th className="px-2 py-2.5 text-right w-20">Qty *</th>
              <th className="px-2 py-2.5 text-right w-28">Rate *</th>
              <th className="px-2 py-2.5 text-right w-20">GST %</th>
              <th className="px-2 py-2.5 text-right w-28">Amount</th>
              <th className="px-2 py-2.5 w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {items.map((row, idx) => {
              const amount = lineBases[idx];
              return (
                <tr key={idx} className="hover:bg-slate-50/70">
                  <td className="px-2 py-2 text-slate-500 font-medium">{idx + 1}</td>
                  <td className="px-2 py-2">
                    <select
                      value={row.itemId ?? ''}
                      onChange={(e) => handleSelectMaster(idx, e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                      <option value="">-- Custom --</option>
                      {masterItems.map((m) => (
                        <option key={m.itemId} value={m.itemId}>
                          {m.itemCode} - {m.itemName}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      required
                      value={row.material}
                      onChange={(e) => updateRow(idx, { material: e.target.value })}
                      placeholder="Material / work description"
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </td>
                  {showHsn && (
                    <td className="px-2 py-2">
                      <input
                        type="text"
                        value={row.hsnCode || ''}
                        onChange={(e) => updateRow(idx, { hsnCode: e.target.value })}
                        placeholder="7308"
                        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </td>
                  )}
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      value={row.size || ''}
                      onChange={(e) => handleSizeChange(idx, e.target.value)}
                      placeholder="10 x 8"
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={row.sq ?? ''}
                      onChange={(e) =>
                        updateRow(idx, { sq: e.target.value === '' ? null : Number(e.target.value) })
                      }
                      placeholder="-"
                      className="w-full text-right rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <NumericInput
                      step="0.01"
                      min="0.01"
                      required
                      emptyOnZero={false}
                      value={row.qty}
                      onChange={(val) => updateRow(idx, { qty: val })}
                      className="w-full text-right rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <NumericInput
                      step="0.01"
                      min="0"
                      required
                      emptyOnZero={false}
                      value={row.rate}
                      onChange={(val) => updateRow(idx, { rate: val })}
                      className="w-full text-right rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <NumericInput
                      step="0.01"
                      min="0"
                      max="28"
                      emptyOnZero
                      value={row.gstPercent}
                      onChange={(val) => updateRow(idx, { gstPercent: val })}
                      className="w-full text-right rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2 text-right font-semibold text-slate-800 whitespace-nowrap">
                    {formatINR(amount)}
                  </td>
                  <td className="px-2 py-2 text-center">
                    <button
                      type="button"
                      disabled={items.length <= 1}
                      onClick={() => removeRow(idx)}
                      className="p-1 text-rose-500 hover:text-rose-700 disabled:opacity-30"
                      title="Remove row"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Totals Summary */}
      <div className="flex justify-end">
        <div className="w-full sm:w-80 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Sub Total</span>
            <span className="font-medium text-slate-900">{formatINR(subTotal)}</span>
          </div>
          {showDiscount && (
            <div className="flex justify-between items-center text-slate-600">
              <span>Discount (₹)</span>
              <NumericInput
                step="0.01"
                min="0"
                emptyOnZero
                value={discountAmount}
                onChange={(val) => onDiscountChange?.(val)}
                className="w-28 text-right rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
              />
            </div>
          )}
          {(igst > 0 || cgst > 0 || sgst > 0) &&
            (isInterState ? (
              <div className="flex justify-between text-slate-600">
                <span>IGST (Inter-State)</span>
                <span className="font-medium text-slate-900">{formatINR(igst)}</span>
              </div>
            ) : (
              <>
                <div className="flex justify-between text-slate-600">
                  <span>CGST</span>
                  <span className="font-medium text-slate-900">{formatINR(cgst)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>SGST</span>
                  <span className="font-medium text-slate-900">{formatINR(sgst)}</span>
                </div>
              </>
            ))}
          <div className="flex justify-between text-slate-500 text-xs">
            <span>Round Off</span>
            <span>{roundOff >= 0 ? `+${roundOff.toFixed(2)}` : roundOff.toFixed(2)}</span>
          </div>
          <div className="pt-2 border-t border-slate-300 flex justify-between text-base font-bold text-slate-900">
            <span>Grand Total</span>
            <span className="text-blue-700">{formatINR(roundedTotal)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
