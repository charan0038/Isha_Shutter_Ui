import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';
import type { AuthUser, LoginResponse, UserMenuPrivilege } from '../types';

export type PrivilegeAction = 'view' | 'add' | 'edit' | 'delete' | 'print';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (userName: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  hasPrivilege: (menuCode: string, action?: PrivilegeAction) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const cached = localStorage.getItem('isha_user');
    return cached ? (JSON.parse(cached) as AuthUser) : null;
  });
  const [loading, setLoading] = useState<boolean>(!!localStorage.getItem('isha_token'));

  const refreshUser = async () => {
    const token = localStorage.getItem('isha_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get<AuthUser>('/auth/me');
      setUser(data);
      localStorage.setItem('isha_user', JSON.stringify(data));
    } catch {
      localStorage.removeItem('isha_token');
      localStorage.removeItem('isha_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (userName: string, password: string) => {
    const { data } = await api.post<LoginResponse>('/auth/login', { userName, password });
    localStorage.setItem('isha_token', data.token);
    localStorage.setItem('isha_user', JSON.stringify(data.user));
    setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem('isha_token');
    localStorage.removeItem('isha_user');
    setUser(null);
  };

  const hasPrivilege = (menuCode: string, action: PrivilegeAction = 'view'): boolean => {
    if (!user) return false;
    if (user.roles.some((r) => r.toLowerCase() === 'admin')) return true;
    const menu: UserMenuPrivilege | undefined = user.menus.find((m) => m.menuCode === menuCode);
    if (!menu) return false;
    switch (action) {
      case 'view':
        return menu.canView;
      case 'add':
        return menu.canAdd;
      case 'edit':
        return menu.canEdit;
      case 'delete':
        return menu.canDelete;
      case 'print':
        return menu.canPrint;
      default:
        return false;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser, hasPrivilege }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
