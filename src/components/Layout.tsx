import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Building2,
  FileSpreadsheet,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Package,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserMenuPrivilege } from '../types';
import api, { getApiError } from '../api/client';
import { swrFetch } from '../api/cache';
import { showSuccessAlert } from '../utils/alert';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  FileSpreadsheet,
  Receipt,
  Users,
  Package,
  SlidersHorizontal,
  Building2,
  ShieldCheck,
  History,
};

const MOBILE_BOTTOM_CODES = ['DASHBOARD', 'QUOTATIONS', 'INVOICES', 'CUSTOMERS'];

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  useEffect(() => {
    if (!user) return;
    swrFetch('customers:lookup', async () => (await api.get('/customers/lookup')).data, undefined, 30_000).catch(() => {});
    swrFetch('items:lookup', async () => (await api.get('/items/lookup')).data, undefined, 30_000).catch(() => {});
    swrFetch('company', async () => (await api.get('/company')).data, undefined, 30_000).catch(() => {});
    swrFetch('terms:QUOTATION', async () => (await api.get('/terms-templates/default/QUOTATION')).data, undefined, 30_000).catch(() => {});
    swrFetch('terms:INVOICE', async () => (await api.get('/terms-templates/default/INVOICE')).data, undefined, 30_000).catch(() => {});
  }, [user?.userId]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdErr('');
    setPwdMsg('');
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      setPwdMsg('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setPwdOpen(false);
      setPwdMsg('');
      void showSuccessAlert('Saved!', 'Password updated successfully.');
    } catch (err) {
      setPwdErr(getApiError(err, 'Failed to update password'));
    }
  };

  const menus = (user?.menus ?? []).filter(
    (m) => m.menuCode !== 'AUDIT' && m.routePath !== '/audit'
  );
  const mobileBottomMenus = MOBILE_BOTTOM_CODES.map((code) =>
    menus.find((m) => m.menuCode === code)
  ).filter((m): m is UserMenuPrivilege => Boolean(m));

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100">
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/logo.jpg"
            alt="Isha Shutters"
            className="w-10 h-10 rounded-lg object-contain bg-white p-0.5 shrink-0 shadow-sm"
          />
          <div>
            <div className="font-bold text-sm tracking-wide text-white">ISHA SHUTTERS</div>
            <div className="text-[11px] text-slate-400">Billing & Quotation</div>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {menus.map((m) => {
          const Icon = (m.iconName && ICON_MAP[m.iconName]) || LayoutDashboard;
          return (
            <NavLink
              key={m.menuId}
              to={m.routePath || '/'}
              end={m.routePath === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{m.menuName}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-2">
        <div className="px-2">
          <div className="text-sm font-semibold text-white truncate">{user?.fullName}</div>
          <div className="text-xs text-slate-400 truncate">{user?.roles.join(', ')}</div>
        </div>
        <div className="flex gap-2 pt-1">
          <button
            onClick={() => setPwdOpen(true)}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Password
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-rose-600/20 hover:bg-rose-600/30 text-rose-300"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 no-print">
        <div className="fixed inset-y-0 left-0 w-64">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-full h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-30 bg-gradient-to-r from-slate-900 via-blue-900 to-slate-900 border-b border-slate-800/80 shadow-md px-3 py-2.5 flex items-center justify-between no-print">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="p-2 rounded-lg text-slate-100 hover:bg-white/10 active:bg-white/20 transition-colors"
          >
            <MenuIcon className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <img
              src="/logo.jpg"
              alt="Isha Shutters"
              className="w-7 h-7 rounded object-contain bg-white p-0.5 shadow-sm"
            />
            <span className="font-bold text-sm text-white tracking-wide">ISHA SHUTTERS</span>
          </div>
          <div className="text-xs font-medium text-blue-200 truncate max-w-[80px] text-right">
            {user?.userName}
          </div>
        </header>

        <main className="flex-1 p-3 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      {mobileBottomMenus.length > 0 && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pointer-events-none no-print"
        >
          <div className="pointer-events-auto grid grid-flow-col auto-cols-fr max-w-md mx-auto rounded-2xl bg-gradient-to-r from-slate-900 via-blue-900 to-slate-900 border border-white/15 shadow-[0_12px_32px_-6px_rgba(15,23,42,0.6)] backdrop-blur-md px-1.5 py-1.5">
            {mobileBottomMenus.map((m) => {
              const Icon = (m.iconName && ICON_MAP[m.iconName]) || LayoutDashboard;
              return (
                <NavLink
                  key={m.menuId}
                  to={m.routePath || '/'}
                  end={m.routePath === '/'}
                  className={({ isActive }) =>
                    `group relative flex flex-col items-center justify-center gap-1 py-1 px-1 text-[11px] font-medium transition-all duration-200 active:scale-90 ${
                      isActive ? 'text-white font-semibold' : 'text-slate-300/90 hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`px-3.5 py-1.5 rounded-full transition-all duration-300 ${
                          isActive
                            ? 'bg-gradient-to-r from-blue-500 to-sky-500 text-white ring-1 ring-white/25 animate-nav-pop'
                            : 'group-hover:bg-white/10 group-hover:scale-105'
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px]" />
                      </span>
                      <span className="truncate max-w-full leading-none">{m.menuName}</span>
                      <span
                        className={`h-0.5 rounded-full transition-all duration-300 ${
                          isActive ? 'w-4 bg-amber-400 animate-nav-indicator' : 'w-0 bg-transparent'
                        }`}
                      />
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </nav>
      )}

      {/* Change Password Modal */}
      {pwdOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg text-slate-900">Change Password</h3>
              <button onClick={() => setPwdOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              {pwdErr && <div className="text-sm text-rose-600 bg-rose-50 p-2.5 rounded-lg">{pwdErr}</div>}
              {pwdMsg && <div className="text-sm text-emerald-700 bg-emerald-50 p-2.5 rounded-lg">{pwdMsg}</div>}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwdOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                >
                  Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
