import React, { useEffect, useState } from 'react';
import { Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { invalidateCache, readCache, swrFetch } from '../api/cache';
import type { Item, Unit } from '../types';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../utils/format';
import { showSuccessAlert } from '../utils/alert';
import { ResponsiveSelect } from '../components/ResponsiveSelect';
import { NumericInput } from '../components/NumericInput';
import { TelescopeLoader } from '../components/TelescopeLoader';

export const ItemsPage: React.FC = () => {
  const { hasPrivilege } = useAuth();
  const canAdd = hasPrivilege('ITEMS', 'add');
  const canEdit = hasPrivilege('ITEMS', 'edit');
  const canDelete = hasPrivilege('ITEMS', 'delete');

  const [tab, setTab] = useState<'items' | 'units'>('items');
  const [items, setItems] = useState<Item[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Item Modal
  const [itemModal, setItemModal] = useState(false);
  const [editItemId, setEditItemId] = useState<number | null>(null);
  const [itemForm, setItemForm] = useState({
    itemCode: '',
    itemName: '',
    description: '',
    hsnCode: '7308',
    unitId: 0,
    defaultRate: 0,
    gstPercent: 18,
    isAreaBased: true,
    isActive: true,
  });
  const [itemErr, setItemErr] = useState('');

  // Unit Modal
  const [unitModal, setUnitModal] = useState(false);
  const [editUnitId, setEditUnitId] = useState<number | null>(null);
  const [unitName, setUnitName] = useState('');
  const [unitErr, setUnitErr] = useState('');

  const loadAll = async (q = search) => {
    const itemsKey = `items:${q}`;
    const hasCached = readCache<Item[]>(itemsKey) !== null && readCache<Unit[]>('units') !== null;
    if (!hasCached) setLoading(true);
    try {
      await Promise.all([
        swrFetch(
          itemsKey,
          async () => (await api.get<Item[]>('/items', { params: { search: q || undefined } })).data,
          (data) => {
            setItems(data);
            setLoading(false);
          }
        ),
        swrFetch('units', async () => (await api.get<Unit[]>('/units')).data, setUnits),
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openNewItem = () => {
    setEditItemId(null);
    setItemForm({
      itemCode: `SH-${String(items.length + 1).padStart(3, '0')}`,
      itemName: '',
      description: '',
      hsnCode: '7308',
      unitId: units[0]?.unitId ?? 0,
      defaultRate: 0,
      gstPercent: 18,
      isAreaBased: true,
      isActive: true,
    });
    setItemErr('');
    setItemModal(true);
  };

  const openEditItem = (it: Item) => {
    setEditItemId(it.itemId);
    setItemForm({
      itemCode: it.itemCode,
      itemName: it.itemName,
      description: it.description || '',
      hsnCode: it.hsnCode || '',
      unitId: it.unitId,
      defaultRate: it.defaultRate,
      gstPercent: it.gstPercent,
      isAreaBased: it.isAreaBased,
      isActive: it.isActive,
    });
    setItemErr('');
    setItemModal(true);
  };

  const saveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setItemErr('');
    try {
      if (editItemId) {
        await api.put(`/items/${editItemId}`, itemForm);
      } else {
        await api.post('/items', itemForm);
      }
      invalidateCache('items:');
      setItemModal(false);
      await loadAll();
      void showSuccessAlert('Saved!', editItemId ? 'Item updated successfully.' : 'Item added successfully.');
    } catch (err) {
      setItemErr(getApiError(err, 'Failed to save item'));
    }
  };

  const deleteItem = async (it: Item) => {
    if (!confirm(`Delete item "${it.itemName}"?`)) return;
    try {
      await api.delete(`/items/${it.itemId}`);
      invalidateCache('items:');
      await loadAll();
    } catch (err) {
      alert(getApiError(err, 'Delete failed'));
    }
  };

  const saveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnitErr('');
    try {
      if (editUnitId) {
        await api.put(`/units/${editUnitId}`, { unitName });
      } else {
        await api.post('/units', { unitName });
      }
      invalidateCache('units', 'items:');
      setUnitModal(false);
      await loadAll();
      void showSuccessAlert('Saved!', editUnitId ? 'Unit updated successfully.' : 'Unit added successfully.');
    } catch (err) {
      setUnitErr(getApiError(err, 'Failed to save unit'));
    }
  };

  const deleteUnit = async (u: Unit) => {
    if (!confirm(`Delete unit "${u.unitName}"?`)) return;
    try {
      await api.delete(`/units/${u.unitId}`);
      invalidateCache('units', 'items:');
      await loadAll();
    } catch (err) {
      alert(getApiError(err, 'Delete failed'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Items & Units Master</h1>
          <p className="text-sm text-slate-500">Shutter materials, services, HSN codes, GST% & Sq.Ft pricing flags</p>
        </div>
        {canAdd && (
          <button
            onClick={
              tab === 'items'
                ? openNewItem
                : () => {
                    setEditUnitId(null);
                    setUnitName('');
                    setUnitErr('');
                    setUnitModal(true);
                  }
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> {tab === 'items' ? 'Add Item' : 'Add Unit'}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-200 p-1 w-fit">
          <button
            onClick={() => setTab('items')}
            className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-colors ${
              tab === 'items' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Items ({items.length})
          </button>
          <button
            onClick={() => setTab('units')}
            className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-colors ${
              tab === 'units' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Units ({units.length})
          </button>
        </div>

        {tab === 'items' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadAll(search);
            }}
            className="flex gap-2 w-full sm:w-auto"
          >
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item code / name / HSN..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
              />
            </div>
            <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-slate-800 text-white text-sm font-medium shrink-0">
              Search
            </button>
          </form>
        )}
      </div>

      {tab === 'items' ? (
        <>
          {/* Mobile Items Cards */}
          <div className="md:hidden space-y-3">
            {loading ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6">
                <TelescopeLoader size="sm" label="Loading items..." />
              </div>
            ) : items.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                No items found.
              </div>
            ) : (
              items.map((it) => (
                <div key={it.itemId} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-semibold text-slate-500">{it.itemCode}</span>
                      <div className="font-bold text-slate-900">{it.itemName}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                        it.isAreaBased ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {it.isAreaBased ? 'Area (Sq.Ft)' : 'Per Qty'}
                    </span>
                  </div>
                  {it.description && <p className="text-xs text-slate-500">{it.description}</p>}
                  <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-lg p-2 text-center text-xs">
                    <div>
                      <div className="text-slate-500">Rate</div>
                      <div className="font-bold text-slate-900">{formatINR(it.defaultRate)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Unit / HSN</div>
                      <div className="font-semibold text-slate-800">{it.unitName} / {it.hsnCode || '-'}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">GST</div>
                      <div className="font-semibold text-slate-800">{it.gstPercent}%</div>
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    {canEdit && (
                      <button
                        onClick={() => openEditItem(it)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 text-blue-700"
                      >
                        <Edit2 className="w-3.5 h-3.5" /> Edit
                      </button>
                    )}
                    {canDelete && (
                      <button
                        onClick={() => deleteItem(it)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-50 text-rose-700 ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Items Table */}
          <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Code</th>
                <th className="px-4 py-3 text-left">Item Name</th>
                <th className="px-4 py-3 text-center">HSN</th>
                <th className="px-4 py-3 text-center">Unit</th>
                <th className="px-4 py-3 text-right">Rate</th>
                <th className="px-4 py-3 text-right">GST %</th>
                <th className="px-4 py-3 text-center">Pricing</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8">
                    <TelescopeLoader size="md" label="Loading items..." />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No items found.
                  </td>
                </tr>
              ) : (
                items.map((it) => (
                  <tr key={it.itemId} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">{it.itemCode}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{it.itemName}</div>
                      {it.description && <div className="text-xs text-slate-500 truncate max-w-md">{it.description}</div>}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-xs">{it.hsnCode || '-'}</td>
                    <td className="px-4 py-3 text-center text-slate-700">{it.unitName}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatINR(it.defaultRate)}</td>
                    <td className="px-4 py-3 text-right">{it.gstPercent}%</td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          it.isAreaBased ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {it.isAreaBased ? 'Area (Sq.Ft)' : 'Per Qty'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {canEdit && (
                        <button onClick={() => openEditItem(it)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md">
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button onClick={() => deleteItem(it)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md ml-1">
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
        </>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm max-w-lg overflow-hidden">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Unit Name</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {units.map((u) => (
                <tr key={u.unitId} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{u.unitName}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {canEdit && (
                      <button
                        onClick={() => {
                          setEditUnitId(u.unitId);
                          setUnitName(u.unitName);
                          setUnitErr('');
                          setUnitModal(true);
                        }}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {canDelete && (
                      <button onClick={() => deleteUnit(u)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md ml-1">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Item Modal */}
      {itemModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 overflow-y-auto p-3 sm:p-4">
          <div className="min-h-full flex items-center justify-center">
            <div className="bg-white rounded-xl shadow-xl max-w-xl w-full p-4 sm:p-6 my-2">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-slate-900">{editItemId ? 'Edit Item' : 'Add Item'}</h3>
              <button onClick={() => setItemModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveItem} className="space-y-4">
              {itemErr && <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-sm">{itemErr}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Item Code *</label>
                  <input
                    required
                    value={itemForm.itemCode}
                    onChange={(e) => setItemForm({ ...itemForm, itemCode: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Item Name *</label>
                  <input
                    required
                    value={itemForm.itemName}
                    onChange={(e) => setItemForm({ ...itemForm, itemName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <input
                  value={itemForm.description}
                  onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">HSN Code</label>
                  <input
                    value={itemForm.hsnCode}
                    onChange={(e) => setItemForm({ ...itemForm, hsnCode: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit *</label>
                  <ResponsiveSelect
                    required
                    value={itemForm.unitId ? String(itemForm.unitId) : ''}
                    onChange={(val) => setItemForm({ ...itemForm, unitId: Number(val) })}
                    options={units.map((u) => ({
                      value: String(u.unitId),
                      label: u.unitName,
                    }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Default Rate *</label>
                  <NumericInput
                    step="0.01"
                    min="0"
                    required
                    emptyOnZero={false}
                    value={itemForm.defaultRate}
                    onChange={(val) => setItemForm({ ...itemForm, defaultRate: val })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">GST %</label>
                  <NumericInput
                    step="0.01"
                    min="0"
                    max="28"
                    required
                    emptyOnZero={false}
                    value={itemForm.gstPercent}
                    onChange={(val) => setItemForm({ ...itemForm, gstPercent: val })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={itemForm.isAreaBased}
                    onChange={(e) => setItemForm({ ...itemForm, isAreaBased: e.target.checked })}
                  />
                  Area-Based Pricing (Size × Sq.Ft)
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={itemForm.isActive}
                    onChange={(e) => setItemForm({ ...itemForm, isActive: e.target.checked })}
                  />
                  Active
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setItemModal(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-sm">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold">
                  Save Item
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}

      {/* Unit Modal */}
      {unitModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 overflow-y-auto p-3 sm:p-4">
          <div className="min-h-full flex items-center justify-center">
            <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-4 sm:p-6 my-2">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-slate-900">{editUnitId ? 'Edit Unit' : 'Add Unit'}</h3>
              <button onClick={() => setUnitModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveUnit} className="space-y-4">
              {unitErr && <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs">{unitErr}</div>}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Unit Name *</label>
                <input
                  required
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  placeholder="e.g., Sq.Ft, Nos, Set, Kg"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setUnitModal(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-sm">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold">
                  Save
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
