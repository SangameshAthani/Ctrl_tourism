import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: Record<string, unknown>) => Promise<User>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem('slt_user');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('slt_token'));
  const [loading, setLoading] = useState(false);

  const refreshProfile = useCallback(async () => {
    if (!localStorage.getItem('slt_token')) return;
    try {
      const { data } = await api.get('/users/profile');
      if (data?.user) {
        setUser(data.user);
        localStorage.setItem('slt_user', JSON.stringify(data.user));
      }
    } catch {
      setUser(null);
      setToken(null);
      localStorage.removeItem('slt_token');
      localStorage.removeItem('slt_user');
    }
  }, []);

  useEffect(() => {
    if (token) {
      refreshProfile();
    }
  }, [token, refreshProfile]);

  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('slt_token', data.token);
      localStorage.setItem('slt_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      return data.user as User;
    } finally {
      setLoading(false);
    }
  };

  const register = async (payload: Record<string, unknown>) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register', payload);
      localStorage.setItem('slt_token', data.token);
      localStorage.setItem('slt_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      return data.user as User;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    localStorage.removeItem('slt_token');
    localStorage.removeItem('slt_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
