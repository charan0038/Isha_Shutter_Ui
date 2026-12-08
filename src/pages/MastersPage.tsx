import React, { useEffect, useState } from 'react';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { invalidateCache, swrFetch } from '../api/cache';
import type { DocumentSequence, TermsTemplate } from '../types';
import { useAuth } from '../context/AuthContext';
import { ResponsiveSelect } from '../components/ResponsiveSelect';
import { NumericInput } from '../components/NumericInput';
import { showErrorAlert, showSuccessAlert } from '../utils/alert';

export const MastersPage: React.FC = () => {
  const { hasPrivilege } = useAuth();
  const canAdd = hasPrivilege('MASTERS_SETTINGS', 'add');
  const canEdit = hasPrivilege('MASTERS_SETTINGS', 'edit');
  const canDelete = hasPrivilege('MASTERS_SETTINGS', 'delete');

  const [terms, setTerms] = useState<TermsTemplate[]>([]);
  const [sequences, setSequences] = useState<DocumentSequence[]>([]);

  // Terms Modal
  const [termModal, setTermModal] = useState(false);
  const [editTermId, setEditTermId] = useState<number | null>(null);
  const [termForm, setTermForm] = useState({
    title: '',
    docType: 'QUOTATION' as 'QUOTATION' | 'INVOICE',
    termsText: '',
    isDefault: true,
    isActive: true,
  });

  // Sequence Modal
  const [seqModal, setSeqModal] = useState(false);
  const [editSeqId, setEditSeqId] = useState<number | null>(null);
  const [seqForm, setSeqForm] = useState({
    docType: 'QUOTATION',
    prefix: 'EST-',
    finYear: '2026-27',
    lastNumber: 0,
  });

  const load = async () => {
    await Promise.all([
      swrFetch('terms:all', async () => (await api.get<TermsTemplate[]>('/terms-templates')).data, setTerms),
      swrFetch('sequences:all', async () => (await api.get<DocumentSequence[]>('/document-sequences')).data, setSequences),
    ]);
  };

  useEffect(() => {
    load();
  }, []);

  const saveTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editTermId) await api.put(`/terms-templates/${editTermId}`, termForm);
      else await api.post('/terms-templates', termForm);
      invalidateCache('terms:');
      setTermModal(false);
      await load();
      void showSuccessAlert('Saved!', editTermId ? 'Terms template updated.' : 'Terms template added.');
    } catch (err) {
      void showErrorAlert('Save Failed', getApiError(err, 'Failed to save terms template'));
    }
  };

  const deleteTerm = async (id: number) => {
    if (!confirm('Delete this terms template?')) return;
    await api.delete(`/terms-templates/${id}`);
    invalidateCache('terms:');
    await load();
  };

  const saveSeq = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editSeqId) await api.put(`/document-sequences/${editSeqId}`, seqForm);
      else await api.post('/document-sequences', seqForm);
      invalidateCache('sequences:');
      setSeqModal(false);
      await load();
      void showSuccessAlert('Saved!', editSeqId ? 'Document sequence updated.' : 'Document sequence added.');
    } catch (err) {
      void showErrorAlert('Save Failed', getApiError(err, 'Failed to save sequence'));
    }
  };

  const deleteSeq = async (id: number) => {
    if (!confirm('Delete this document sequence?')) return;
    await api.delete(`/document-sequences/${id}`);
    invalidateCache('sequences:');
    await load();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Terms & Document Numbering</h1>
        <p className="text-sm text-slate-500">Manage printable Terms & Conditions and financial-year auto-numbering</p>
      </div>

      {/* Terms Templates */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800">Terms & Conditions Templates</h2>
          {canAdd && (
            <button
              onClick={() => {
                setEditTermId(null);
                setTermForm({ title: '', docType: 'QUOTATION', termsText: '', isDefault: true, isActive: true });
                setTermModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" /> Add Terms
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {terms.map((t) => (
            <div key={t.termsId} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold mr-2">
                    {t.docType}
                  </span>
                  {t.isDefault && (
                    <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                      DEFAULT
                    </span>
                  )}
                  <h3 className="font-bold text-slate-900 mt-1">{t.title}</h3>
                </div>
                <div className="flex gap-1">
                  {canEdit && (
                    <button
                      onClick={() => {
                        setEditTermId(t.termsId);
                        setTermForm({
                          title: t.title,
                          docType: t.docType,
                          termsText: t.termsText,
                          isDefault: t.isDefault,
                          isActive: t.isActive,
                        });
                        setTermModal(true);
                      }}
                      className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  )}
                  {canDelete && (
                    <button onClick={() => deleteTerm(t.termsId)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <pre className="text-xs text-slate-600 whitespace-pre-wrap font-sans bg-slate-50 p-3 rounded-lg border border-slate-100">
                {t.termsText}
              </pre>
            </div>
          ))}
        </div>
      </section>

      {/* Document Sequences */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800">Document Sequences</h2>
          {canAdd && (
            <button
              onClick={() => {
                setEditSeqId(null);
                setSeqForm({ docType: 'QUOTATION', prefix: 'EST-', finYear: '2026-27', lastNumber: 0 });
                setSeqModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900"
            >
              <Plus className="w-4 h-4" /> Add Sequence
            </button>
          )}
        </div>
        {/* Mobile Sequence Cards */}
        <div className="md:hidden space-y-3">
          {sequences.map((s) => (
            <div key={s.sequenceId} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{s.docType}</span>
                <span className="text-xs text-slate-500">FY {s.finYear}</span>
              </div>
              <div className="flex items-center justify-between text-xs bg-slate-50 p-2.5 rounded-lg">
                <span>Prefix: <strong className="font-mono">{s.prefix}</strong></span>
                <span>Last: <strong>{s.lastNumber}</strong></span>
                <span className="text-blue-700 font-bold font-mono">Next: {s.prefix}{s.lastNumber + 1}</span>
              </div>
              <div className="flex gap-2 pt-1">
                {canEdit && (
                  <button
                    onClick={() => {
                      setEditSeqId(s.sequenceId);
                      setSeqForm({
                        docType: s.docType,
                        prefix: s.prefix,
                        finYear: s.finYear,
                        lastNumber: s.lastNumber,
                      });
                      setSeqModal(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 text-blue-700"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit
                  </button>
                )}
                {canDelete && (
                  <button
                    onClick={() => deleteSeq(s.sequenceId)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-50 text-rose-700 ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Sequence Table */}
        <div className="hidden md:block bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Doc Type</th>
                <th className="px-4 py-3 text-left">Fin Year</th>
                <th className="px-4 py-3 text-left">Prefix</th>
                <th className="px-4 py-3 text-right">Last Number</th>
                <th className="px-4 py-3 text-left">Next Generated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sequences.map((s) => (
                <tr key={s.sequenceId}>
                  <td className="px-4 py-3 font-bold text-slate-900">{s.docType}</td>
                  <td className="px-4 py-3 text-slate-600">{s.finYear}</td>
                  <td className="px-4 py-3 font-mono">{s.prefix}</td>
                  <td className="px-4 py-3 text-right font-semibold">{s.lastNumber}</td>
                  <td className="px-4 py-3 font-mono text-blue-700 font-semibold">
                    {s.prefix}
                    {s.lastNumber + 1}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canEdit && (
                      <button
                        onClick={() => {
                          setEditSeqId(s.sequenceId);
                          setSeqForm({
                            docType: s.docType,
                            prefix: s.prefix,
                            finYear: s.finYear,
                            lastNumber: s.lastNumber,
                          });
                          setSeqModal(true);
                        }}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {canDelete && (
                      <button onClick={() => deleteSeq(s.sequenceId)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded ml-1">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Terms Modal */}
      {termModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 overflow-y-auto p-3 sm:p-4">
          <div className="min-h-full flex items-center justify-center">
            <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-4 sm:p-6 my-2">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">{editTermId ? 'Edit Terms' : 'Add Terms'}</h3>
              <button onClick={() => setTermModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={saveTerm} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
                  <input
                    required
                    value={termForm.title}
                    onChange={(e) => setTermForm({ ...termForm, title: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Document Type *</label>
                  <ResponsiveSelect
                    required
                    value={termForm.docType}
                    onChange={(val) => setTermForm({ ...termForm, docType: val as 'QUOTATION' | 'INVOICE' })}
                    options={[
                      { value: 'QUOTATION', label: 'QUOTATION' },
                      { value: 'INVOICE', label: 'INVOICE' },
                    ]}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Terms Text *</label>
                <textarea
                  rows={5}
                  required
                  value={termForm.termsText}
                  onChange={(e) => setTermForm({ ...termForm, termsText: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={termForm.isDefault}
                    onChange={(e) => setTermForm({ ...termForm, isDefault: e.target.checked })}
                  />
                  Default for print
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={termForm.isActive}
                    onChange={(e) => setTermForm({ ...termForm, isActive: e.target.checked })}
                  />
                  Active
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setTermModal(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-sm">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold">Save</button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}

      {/* Sequence Modal */}
      {seqModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 overflow-y-auto p-3 sm:p-4">
          <div className="min-h-full flex items-center justify-center">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-4 sm:p-6 my-2">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">{editSeqId ? 'Edit Sequence' : 'Add Sequence'}</h3>
              <button onClick={() => setSeqModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={saveSeq} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Doc Type</label>
                  <ResponsiveSelect
                    required
                    value={seqForm.docType}
                    onChange={(val) => setSeqForm({ ...seqForm, docType: val })}
                    options={[
                      { value: 'QUOTATION', label: 'QUOTATION' },
                      { value: 'INVOICE', label: 'INVOICE' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Financial Year</label>
                  <input
                    required
                    value={seqForm.finYear}
                    onChange={(e) => setSeqForm({ ...seqForm, finYear: e.target.value })}
                    placeholder="2026-27"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Prefix</label>
                  <input
                    required
                    value={seqForm.prefix}
                    onChange={(e) => setSeqForm({ ...seqForm, prefix: e.target.value })}
                    placeholder="EST-"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Last Number</label>
                  <NumericInput
                    min="0"
                    required
                    emptyOnZero={false}
                    value={seqForm.lastNumber}
                    onChange={(val) => setSeqForm({ ...seqForm, lastNumber: val })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setSeqModal(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-sm">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold">Save</button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
