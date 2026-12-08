import React, { createContext, useContext, useEffect, useState } from 'react';
import axios from 'axios';
import api, { clearAuthStorage, refreshAccessToken } from '../api/client';
import { invalidateCache } from '../api/cache';
import type { AuthUser, LoginResponse, UserMenuPrivilege } from '../types';

export type PrivilegeAction = 'view' | 'add' | 'edit' | 'delete' | 'print';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isAdmin: boolean;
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
  const [loading, setLoading] = useState<boolean>(() => {
    const hasCachedUser = Boolean(localStorage.getItem('isha_user'));
    const hasTokens = Boolean(localStorage.getItem('isha_token') || localStorage.getItem('isha_refresh_token'));
    return !hasCachedUser && hasTokens;
  });

  const refreshUser = async () => {
    let token = localStorage.getItem('isha_token');
    const hasRefresh = Boolean(localStorage.getItem('isha_refresh_token'));
    if (!token && hasRefresh) {
      token = await refreshAccessToken();
    }
    if (!token) {
      clearAuthStorage();
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get<AuthUser>('/auth/me');
      setUser(data);
      localStorage.setItem('isha_user', JSON.stringify(data));
    } catch (err) {
      // Only clear session if auth actually failed; keep cached session on temporary network/server outage
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        clearAuthStorage();
        setUser(null);
      }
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
    if (data.refreshToken) {
      localStorage.setItem('isha_refresh_token', data.refreshToken);
    }
    localStorage.setItem('isha_user', JSON.stringify(data.user));
    setUser(data.user);
  };

  const logout = () => {
    const refreshToken = localStorage.getItem('isha_refresh_token');
    if (refreshToken) {
      api.post('/auth/logout', { refreshToken }).catch(() => {});
    }
    clearAuthStorage();
    invalidateCache();
    setUser(null);
  };

  const isAdmin = Boolean(user?.roles.some((r) => r.trim().toLowerCase() === 'admin'));

  const hasPrivilege = (menuCode: string, action: PrivilegeAction = 'view'): boolean => {
    if (!user) return false;
    if (isAdmin) return true;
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
    <AuthContext.Provider value={{ user, loading, isAdmin, login, logout, refreshUser, hasPrivilege }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
