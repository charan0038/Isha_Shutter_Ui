import React, { useEffect, useState } from 'react';
import { Edit2, Plus, Trash2, Upload, X } from 'lucide-react';
import api, { getApiError, resolveApiAssetUrl } from '../api/client';
import { invalidateCache, swrFetch } from '../api/cache';
import type { BankAccount, CompanyProfile } from '../types';
import { useAuth } from '../context/AuthContext';
import { INDIAN_STATE_CODES } from '../utils/format';
import { ResponsiveSelect } from '../components/ResponsiveSelect';
import { showErrorAlert, showSuccessAlert } from '../utils/alert';

export const CompanyPage: React.FC = () => {
  const { hasPrivilege } = useAuth();
  const canEdit = hasPrivilege('COMPANY', 'edit');
  const canAdd = hasPrivilege('COMPANY', 'add');
  const canDelete = hasPrivilege('COMPANY', 'delete');

  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [form, setForm] = useState({
    companyName: '',
    tagline: '',
    gstin: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: 'Tamil Nadu',
    stateCode: '33',
    pincode: '',
    phone: '',
    email: '',
    website: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  // Bank Modal
  const [bankModal, setBankModal] = useState(false);
  const [editBankId, setEditBankId] = useState<number | null>(null);
  const [bankForm, setBankForm] = useState({
    bankName: '',
    accountName: '',
    accountNumber: '',
    ifscCode: '',
    branch: '',
    isDefault: true,
    isActive: true,
  });

  const applyProfile = (data: CompanyProfile) => {
    setProfile(data);
    setForm({
      companyName: data.companyName || '',
      tagline: data.tagline || '',
      gstin: data.gstin || '',
      addressLine1: data.addressLine1 || '',
      addressLine2: data.addressLine2 || '',
      city: data.city || '',
      state: data.state || '',
      stateCode: data.stateCode || '',
      pincode: data.pincode || '',
      phone: data.phone || '',
      email: data.email || '',
      website: data.website || '',
    });
  };

  const load = async () => {
    await swrFetch(
      'company',
      async () => (await api.get<CompanyProfile>('/company')).data,
      applyProfile
    );
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSaving(true);
    try {
      await api.put('/company', {
        ...form,
        gstin: form.gstin.trim() || null,
      });
      invalidateCache('company');
      setMsg('Company profile updated successfully.');
      await load();
      void showSuccessAlert('Saved!', 'Company profile updated successfully.');
    } catch (error) {
      const message = getApiError(error, 'Failed to update company profile');
      setErr(message);
      void showErrorAlert('Save Failed', message);
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (kind: 'logo' | 'signature', file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      await api.post(`/company/upload/${kind}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      invalidateCache('company');
      await load();
      void showSuccessAlert('Uploaded!', `${kind === 'logo' ? 'Company logo' : 'Signature'} updated successfully.`);
    } catch (error) {
      void showErrorAlert('Upload Failed', getApiError(error, `Failed to upload ${kind}`));
    }
  };

  const openEditBank = (b: BankAccount) => {
    setEditBankId(b.bankAccountId);
    setBankForm({
      bankName: b.bankName,
      accountName: b.accountName,
      accountNumber: b.accountNumber,
      ifscCode: b.ifscCode,
      branch: b.branch || '',
      isDefault: b.isDefault,
      isActive: b.isActive,
    });
    setBankModal(true);
  };

  const saveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editBankId) await api.put(`/company/banks/${editBankId}`, bankForm);
      else await api.post('/company/banks', bankForm);
      invalidateCache('company');
      setBankModal(false);
      await load();
      void showSuccessAlert('Saved!', editBankId ? 'Bank account updated successfully.' : 'Bank account added successfully.');
    } catch (error) {
      void showErrorAlert('Save Failed', getApiError(error, 'Failed to save bank account'));
    }
  };

  const deleteBank = async (id: number) => {
    if (!confirm('Delete this bank account?')) return;
    await api.delete(`/company/banks/${id}`);
    invalidateCache('company');
    await load();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Company Profile & Bank Accounts</h1>
        <p className="text-sm text-slate-500">Printed on every Quotation & Invoice</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4"
        >
          <h2 className="font-bold text-slate-900 text-base">Company Details</h2>
          {msg && <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">{msg}</div>}
          {err && <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-sm">{err}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
              <input
                required
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN</label>
              <input
                maxLength={15}
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tagline</label>
            <input
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address Line 1</label>
              <input
                value={form.addressLine1}
                onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address Line 2</label>
              <input
                value={form.addressLine2}
                onChange={(e) => setForm({ ...form, addressLine2: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-slate-700 mb-1">State & Code</label>
              <ResponsiveSelect
                value={form.stateCode}
                onChange={(val) => {
                  const found = INDIAN_STATE_CODES.find((s) => s.code === val);
                  setForm({ ...form, stateCode: val, state: found ? found.name : form.state });
                }}
                options={INDIAN_STATE_CODES.map((s) => ({
                  value: s.code,
                  label: `${s.code} - ${s.name}`,
                }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pincode</label>
              <input
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Website</label>
              <input
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {canEdit && (
            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
              >
                {saving ? 'Saving...' : 'Save Company Profile'}
              </button>
            </div>
          )}
        </form>

        {/* Logo & Signature Uploads */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-6">
          <div>
            <h3 className="font-bold text-slate-900 text-sm mb-2">Company Logo</h3>
            <div className="border border-dashed border-slate-300 rounded-lg p-4 text-center bg-slate-50">
              {profile?.logoPath ? (
                <img src={resolveApiAssetUrl(profile.logoPath)} alt="Logo" className="h-20 mx-auto object-contain mb-3" />
              ) : (
                <div className="text-xs text-slate-400 py-6">No logo uploaded</div>
              )}
              {canEdit && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-100">
                  <Upload className="w-3.5 h-3.5" /> Upload Logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleUpload('logo', e.target.files[0])}
                  />
                </label>
              )}
            </div>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 text-sm mb-2">Authorised Signature</h3>
            <div className="border border-dashed border-slate-300 rounded-lg p-4 text-center bg-slate-50">
              {profile?.signaturePath ? (
                <img src={resolveApiAssetUrl(profile.signaturePath)} alt="Signature" className="h-16 mx-auto object-contain mb-3" />
              ) : (
                <div className="text-xs text-slate-400 py-6">No signature uploaded</div>
              )}
              {canEdit && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-100">
                  <Upload className="w-3.5 h-3.5" /> Upload Signature
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleUpload('signature', e.target.files[0])}
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bank Accounts */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800">Bank Accounts</h2>
          {canAdd && (
            <button
              onClick={() => {
                setEditBankId(null);
                setBankForm({
                  bankName: '',
                  accountName: profile?.companyName || 'Isha Shutter',
                  accountNumber: '',
                  ifscCode: '',
                  branch: '',
                  isDefault: true,
                  isActive: true,
                });
                setBankModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900"
            >
              <Plus className="w-4 h-4" /> Add Bank Account
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {profile?.bankAccounts.map((b) => (
            <div key={b.bankAccountId} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex justify-between">
              <div className="space-y-1 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{b.bankName}</span>
                  {b.isDefault && (
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                      DEFAULT
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-600">Account Name: <strong>{b.accountName}</strong></div>
                <div className="text-xs text-slate-600 font-mono">A/C No: <strong>{b.accountNumber}</strong></div>
                <div className="text-xs text-slate-600 font-mono">IFSC: <strong>{b.ifscCode}</strong> {b.branch ? `(${b.branch})` : ''}</div>
              </div>
              <div className="flex items-start gap-1">
                {canEdit && (
                  <button onClick={() => openEditBank(b)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded">
                    <Edit2 className="w-4 h-4" />
                  </button>
                )}
                {canDelete && (
                  <button onClick={() => deleteBank(b.bankAccountId)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bank Modal */}
      {bankModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 overflow-y-auto p-3 sm:p-4">
          <div className="min-h-full flex items-center justify-center">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-4 sm:p-6 my-2">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">{editBankId ? 'Edit Bank Account' : 'Add Bank Account'}</h3>
              <button onClick={() => setBankModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={saveBank} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Name *</label>
                <input required value={bankForm.bankName} onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Account Name *</label>
                <input required value={bankForm.accountName} onChange={(e) => setBankForm({ ...bankForm, accountName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Account Number *</label>
                  <input required value={bankForm.accountNumber} onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">IFSC Code *</label>
                  <input required value={bankForm.ifscCode} onChange={(e) => setBankForm({ ...bankForm, ifscCode: e.target.value.toUpperCase() })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Branch</label>
                <input value={bankForm.branch} onChange={(e) => setBankForm({ ...bankForm, branch: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={bankForm.isDefault} onChange={(e) => setBankForm({ ...bankForm, isDefault: e.target.checked })} />
                Default Account on Prints
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setBankModal(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-sm">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold">Save Bank</button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
