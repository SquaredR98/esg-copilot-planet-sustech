import { createContext, useContext, useState, type ReactNode } from 'react';
import { api, getToken, setToken } from './api';

export interface User {
  email: string;
  role: 'admin' | 'analyst';
  customerId: string;
  customerName: string;
  accessGroups: string[];
}

interface AuthCtx {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);
const USER_KEY = 'esg.user';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw || !getToken()) return null;
    const u = JSON.parse(raw) as Partial<User>;
    // Saved by an older version without these fields: sign in again.
    return u.customerName && u.accessGroups ? (u as User) : null;
  });

  const login = async (email: string, password: string) => {
    const r = await api<{ accessToken: string; user: User }>(
      '/api/auth/login',
      { method: 'POST', json: { email, password } },
    );
    setToken(r.accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(r.user));
    setUser(r.user);
  };

  const logout = () => {
    setToken(null);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  };

  return (
    <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
}
