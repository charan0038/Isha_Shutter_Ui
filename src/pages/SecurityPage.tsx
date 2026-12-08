import React, { useEffect, useState } from 'react';
import { Edit2, Plus, Save, Trash2, X } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { invalidateCache, readCache, swrFetch } from '../api/cache';
import type { Role, RolePrivilegeItem, SecurityUser } from '../types';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/format';
import { showErrorAlert, showSuccessAlert } from '../utils/alert';
import { ResponsiveSelect } from '../components/ResponsiveSelect';

export const SecurityPage: React.FC = () => {
  const { hasPrivilege, refreshUser } = useAuth();
  const canAdd = hasPrivilege('SECURITY', 'add');
  const canEdit = hasPrivilege('SECURITY', 'edit');
  const canDelete = hasPrivilege('SECURITY', 'delete');

  const [tab, setTab] = useState<'users' | 'roles' | 'privileges'>('users');
  const [users, setUsers] = useState<SecurityUser[]>(() => readCache<SecurityUser[]>('security:users') ?? []);
  const [roles, setRoles] = useState<Role[]>(() => readCache<Role[]>('security:roles') ?? []);

  // Privileges Matrix
  const [selectedRoleId, setSelectedRoleId] = useState<number>(() => {
    const cachedRoles = readCache<Role[]>('security:roles');
    return cachedRoles && cachedRoles.length > 0 ? cachedRoles[0].roleId : 0;
  });
  const [privileges, setPrivileges] = useState<RolePrivilegeItem[]>(() => {
    const cachedRoles = readCache<Role[]>('security:roles');
    const firstRoleId = cachedRoles && cachedRoles.length > 0 ? cachedRoles[0].roleId : 0;
    return firstRoleId > 0 ? (readCache<RolePrivilegeItem[]>(`security:privs:${firstRoleId}`) ?? []) : [];
  });
  const [privMsg, setPrivMsg] = useState('');

  // User Modal
  const [userModal, setUserModal] = useState(false);
  const [editUserId, setEditUserId] = useState<number | null>(null);
  const [userForm, setUserForm] = useState({
    fullName: '',
    userName: '',
    email: '',
    mobile: '',
    password: '',
    isActive: true,
    roleIds: [] as number[],
  });
  const [userErr, setUserErr] = useState('');

  // Role Modal
  const [roleModal, setRoleModal] = useState(false);
  const [editRoleId, setEditRoleId] = useState<number | null>(null);
  const [roleForm, setRoleForm] = useState({ roleName: '', description: '', isActive: true });
  const [roleErr, setRoleErr] = useState('');

  const loadAll = async () => {
    await Promise.all([
      swrFetch<SecurityUser[]>(
        'security:users',
        async () => (await api.get<SecurityUser[]>('/security/users')).data,
        setUsers
      ),
      swrFetch<Role[]>(
        'security:roles',
        async () => (await api.get<Role[]>('/security/roles')).data,
        (data) => {
          setRoles(data);
          setSelectedRoleId((prev) => (prev === 0 && data.length > 0 ? data[0].roleId : prev));
        }
      ),
    ]);
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (selectedRoleId > 0) {
      swrFetch<RolePrivilegeItem[]>(
        `security:privs:${selectedRoleId}`,
        async () => (await api.get<RolePrivilegeItem[]>(`/security/privileges/${selectedRoleId}`)).data,
        setPrivileges
      ).catch(() => {});
    }
  }, [selectedRoleId]);

  const saveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserErr('');
    try {
      if (editUserId) {
        await api.put(`/security/users/${editUserId}`, {
          fullName: userForm.fullName,
          email: userForm.email || null,
          mobile: userForm.mobile || null,
          password: userForm.password || null,
          isActive: userForm.isActive,
          roleIds: userForm.roleIds,
        });
      } else {
        await api.post('/security/users', userForm);
      }
      setUserModal(false);
      invalidateCache('security:');
      await loadAll();
      void showSuccessAlert('Saved!', editUserId ? 'User updated successfully.' : 'User created successfully.');
    } catch (err) {
      setUserErr(getApiError(err, 'Failed to save user'));
    }
  };

  const deleteUser = async (u: SecurityUser) => {
    if (!confirm(`Delete user "${u.userName}"?`)) return;
    try {
      await api.delete(`/security/users/${u.userId}`);
      invalidateCache('security:');
      await loadAll();
    } catch (err) {
      alert(getApiError(err, 'Delete failed'));
    }
  };

  const saveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoleErr('');
    try {
      if (editRoleId) await api.put(`/security/roles/${editRoleId}`, roleForm);
      else await api.post('/security/roles', roleForm);
      setRoleModal(false);
      invalidateCache('security:');
      await loadAll();
      void showSuccessAlert('Saved!', editRoleId ? 'Role updated successfully.' : 'Role created successfully.');
    } catch (err) {
      setRoleErr(getApiError(err, 'Failed to save role'));
    }
  };

  const deleteRole = async (r: Role) => {
    if (!confirm(`Delete role "${r.roleName}"?`)) return;
    try {
      await api.delete(`/security/roles/${r.roleId}`);
      invalidateCache('security:');
      await loadAll();
    } catch (err) {
      alert(getApiError(err, 'Delete failed'));
    }
  };

  const togglePrivilege = (
    menuId: number,
    field: 'canView' | 'canAdd' | 'canEdit' | 'canDelete' | 'canPrint'
  ) => {
    setPrivileges((prev) =>
      prev.map((p) => (p.menuId === menuId ? { ...p, [field]: !p[field] } : p))
    );
  };

  const savePrivileges = async () => {
    setPrivMsg('');
    try {
      await api.put(`/security/privileges/${selectedRoleId}`, {
        roleId: selectedRoleId,
        privileges: privileges.map((p) => ({
          menuId: p.menuId,
          canView: p.canView,
          canAdd: p.canAdd,
          canEdit: p.canEdit,
          canDelete: p.canDelete,
          canPrint: p.canPrint,
        })),
      });
      invalidateCache(`security:privs:${selectedRoleId}`);
      setPrivMsg('Role privileges saved successfully.');
      await refreshUser();
      void showSuccessAlert('Saved!', 'Role privileges saved successfully.');
    } catch (err) {
      void showErrorAlert('Save Failed', getApiError(err, 'Failed to save privileges'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Users, Roles & Privileges</h1>
          <p className="text-sm text-slate-500">Manage user accounts, role assignments & screen permissions</p>
        </div>
        {tab === 'users' && canAdd && (
          <button
            onClick={() => {
              setEditUserId(null);
              setUserForm({
                fullName: '',
                userName: '',
                email: '',
                mobile: '',
                password: '',
                isActive: true,
                roleIds: roles[0] ? [roles[0].roleId] : [],
              });
              setUserErr('');
              setUserModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Add User
          </button>
        )}
        {tab === 'roles' && canAdd && (
          <button
            onClick={() => {
              setEditRoleId(null);
              setRoleForm({ roleName: '', description: '', isActive: true });
              setRoleErr('');
              setRoleModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Add Role
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex sm:inline-flex rounded-lg bg-slate-200 p-1 w-full sm:w-auto">
        {(['users', 'roles', 'privileges'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 sm:flex-none px-3 sm:px-4 py-1.5 rounded-md text-xs sm:text-sm font-semibold capitalize transition-colors ${
              tab === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {t === 'privileges' ? 'Privileges' : t}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <>
          <div className="md:hidden space-y-3">
            {users.map((u) => (
              <div key={u.userId} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{u.fullName}</div>
                    <div className="text-xs font-mono text-slate-500">@{u.userName}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {u.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {u.roleNames.map((rn) => (
                    <span key={rn} className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-xs font-semibold">
                      {rn}
                    </span>
                  ))}
                </div>
                <div className="text-xs text-slate-500">
                  {u.mobile || '-'} {u.email ? `• ${u.email}` : ''}
                </div>
                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  {canEdit && (
                    <button
                      onClick={() => {
                        setEditUserId(u.userId);
                        setUserForm({
                          fullName: u.fullName,
                          userName: u.userName,
                          email: u.email || '',
                          mobile: u.mobile || '',
                          password: '',
                          isActive: u.isActive,
                          roleIds: u.roleIds,
                        });
                        setUserErr('');
                        setUserModal(true);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 text-blue-700"
                    >
                      <Edit2 className="w-3.5 h-3.5" /> Edit
                    </button>
                  )}
                  {canDelete && u.userName !== 'admin' && (
                    <button
                      onClick={() => deleteUser(u)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-50 text-rose-700 ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Full Name</th>
                <th className="px-4 py-3 text-left">Username</th>
                <th className="px-4 py-3 text-left">Roles</th>
                <th className="px-4 py-3 text-left">Contact</th>
                <th className="px-4 py-3 text-left">Last Login</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.userId} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{u.fullName}</td>
                  <td className="px-4 py-3 font-mono text-xs">{u.userName}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.roleNames.map((rn) => (
                        <span key={rn} className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-xs font-semibold">
                          {rn}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {u.mobile || '-'} {u.email ? `• ${u.email}` : ''}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never'}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {canEdit && (
                      <button
                        onClick={() => {
                          setEditUserId(u.userId);
                          setUserForm({
                            fullName: u.fullName,
                            userName: u.userName,
                            email: u.email || '',
                            mobile: u.mobile || '',
                            password: '',
                            isActive: u.isActive,
                            roleIds: u.roleIds,
                          });
                          setUserErr('');
                          setUserModal(true);
                        }}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {canDelete && u.userName !== 'admin' && (
                      <button onClick={() => deleteUser(u)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded ml-1">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}

      {tab === 'roles' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto max-w-3xl">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Role Name</th>
                <th className="px-4 py-3 text-left">Description</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {roles.map((r) => (
                <tr key={r.roleId} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-slate-900">{r.roleName}</td>
                  <td className="px-4 py-3 text-slate-600">{r.description || '-'}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${r.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {r.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {canEdit && (
                      <button
                        onClick={() => {
                          setEditRoleId(r.roleId);
                          setRoleForm({ roleName: r.roleName, description: r.description || '', isActive: r.isActive });
                          setRoleErr('');
                          setRoleModal(true);
                        }}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {canDelete && r.roleName !== 'Admin' && (
                      <button onClick={() => deleteRole(r)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded ml-1">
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

      {tab === 'privileges' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0">
              <label className="text-sm font-semibold text-slate-700 shrink-0">Select Role:</label>
              <div className="w-full sm:w-56 min-w-0">
                <ResponsiveSelect
                  value={String(selectedRoleId)}
                  onChange={(val) => {
                    setSelectedRoleId(Number(val));
                    setPrivMsg('');
                  }}
                  className="font-semibold"
                  options={roles.map((r) => ({
                    value: String(r.roleId),
                    label: r.roleName,
                  }))}
                />
              </div>
            </div>
            {canEdit && (
              <button
                onClick={savePrivileges}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
              >
                <Save className="w-4 h-4" /> Save Privileges
              </button>
            )}
          </div>

          {privMsg && <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">{privMsg}</div>}

          {/* Mobile Privilege Cards */}
          <div className="md:hidden space-y-3">
            {privileges.filter((p) => p.menuCode !== 'AUDIT').map((p) => (
              <div key={p.menuId} className="border border-slate-200 rounded-xl p-3.5 space-y-2.5 bg-slate-50/70">
                <div>
                  <div className="font-bold text-sm text-slate-900">{p.menuName}</div>
                  <div className="text-[11px] font-mono text-slate-400">{p.menuCode}</div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {(
                    [
                      ['canView', 'View'],
                      ['canAdd', 'Add'],
                      ['canEdit', 'Edit'],
                      ['canDelete', 'Delete'],
                      ['canPrint', 'Print'],
                    ] as const
                  ).map(([field, label]) => (
                    <label
                      key={field}
                      className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-2"
                    >
                      <input
                        type="checkbox"
                        checked={p[field]}
                        disabled={!canEdit}
                        onChange={() => togglePrivilege(p.menuId, field)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600"
                      />
                      <span className="font-medium text-slate-700">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-lg">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Screen / Menu</th>
                  <th className="px-4 py-3 text-center">View</th>
                  <th className="px-4 py-3 text-center">Add</th>
                  <th className="px-4 py-3 text-center">Edit</th>
                  <th className="px-4 py-3 text-center">Delete</th>
                  <th className="px-4 py-3 text-center">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {privileges.filter((p) => p.menuCode !== 'AUDIT').map((p) => (
                  <tr key={p.menuId} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold text-slate-900">
                      {p.menuName}{' '}
                      <span className="text-[11px] font-mono text-slate-400">({p.menuCode})</span>
                    </td>
                    {(['canView', 'canAdd', 'canEdit', 'canDelete', 'canPrint'] as const).map((field) => (
                      <td key={field} className="px-4 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={p[field]}
                          disabled={!canEdit}
                          onChange={() => togglePrivilege(p.menuId, field)}
                          className="w-4 h-4 rounded border-slate-300 text-blue-600"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User Modal */}
      {userModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 overflow-y-auto p-3 sm:p-4">
          <div className="min-h-full flex items-center justify-center">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-4 sm:p-6 my-2">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">{editUserId ? 'Edit User' : 'Add User'}</h3>
              <button onClick={() => setUserModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={saveUser} className="space-y-3">
              {userErr && <div className="p-2.5 rounded bg-rose-50 text-rose-700 text-xs">{userErr}</div>}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
                <input required value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Username *</label>
                <input required disabled={!!editUserId} value={userForm.userName} onChange={(e) => setUserForm({ ...userForm, userName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile</label>
                  <input value={userForm.mobile} onChange={(e) => setUserForm({ ...userForm, mobile: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {editUserId ? 'New Password (leave blank to keep)' : 'Password *'}
                </label>
                <input
                  type="password"
                  required={!editUserId}
                  minLength={editUserId ? undefined : 6}
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assign Roles</label>
                <div className="flex flex-wrap gap-3 p-2.5 border border-slate-200 rounded-lg">
                  {roles.map((r) => (
                    <label key={r.roleId} className="inline-flex items-center gap-1.5 text-sm">
                      <input
                        type="checkbox"
                        checked={userForm.roleIds.includes(r.roleId)}
                        onChange={(e) => {
                          setUserForm((prev) => ({
                            ...prev,
                            roleIds: e.target.checked
                              ? [...prev.roleIds, r.roleId]
                              : prev.roleIds.filter((id) => id !== r.roleId),
                          }));
                        }}
                      />
                      {r.roleName}
                    </label>
                  ))}
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={userForm.isActive} onChange={(e) => setUserForm({ ...userForm, isActive: e.target.checked })} />
                Active Account
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setUserModal(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-sm">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold">Save User</button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}

      {/* Role Modal */}
      {roleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 overflow-y-auto p-3 sm:p-4">
          <div className="min-h-full flex items-center justify-center">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-4 sm:p-6 my-2">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">{editRoleId ? 'Edit Role' : 'Add Role'}</h3>
              <button onClick={() => setRoleModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={saveRole} className="space-y-3">
              {roleErr && <div className="p-2.5 rounded bg-rose-50 text-rose-700 text-xs">{roleErr}</div>}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Role Name *</label>
                <input required value={roleForm.roleName} onChange={(e) => setRoleForm({ ...roleForm, roleName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <input value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={roleForm.isActive} onChange={(e) => setRoleForm({ ...roleForm, isActive: e.target.checked })} />
                Active
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRoleModal(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-sm">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold">Save Role</button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
