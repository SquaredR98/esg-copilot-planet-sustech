import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { api, getToken, SESSION_EXPIRED, setToken } from './api';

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

  // Tokens last 1 hour. When the server says 401, go back to the login page
  // instead of leaving a screen where every action fails.
  useEffect(() => {
    const expired = () => {
      localStorage.removeItem(USER_KEY);
      setUser(null);
      toast.error('Your session expired. Please sign in again.');
    };
    window.addEventListener(SESSION_EXPIRED, expired);
    return () => window.removeEventListener(SESSION_EXPIRED, expired);
  }, []);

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
