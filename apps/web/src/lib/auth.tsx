/**
 * What: who is signed in, shared with every component through useAuth().
 *   login(email, password) -> POST /api/auth/login; the API sets the
 *     HttpOnly session cookie (the token never reaches page scripts); the
 *     user is kept in localStorage 'esg.user' so a page reload stays signed
 *     in (it holds no secret: name, role, groups).
 *   logout() -> POST /api/auth/logout clears the cookie, then forgets the
 *     user; App.tsx then shows the sign-in page.
 *   When any API call answers 401 (the token lasts 1 hour), lib/api.ts
 *     fires SESSION_EXPIRED and this signs out with a toast.
 *
 * Example user (real, org01 admin):
 *   { email: 'admin@org01.test', role: 'admin',
 *     customerName: 'Northwind Components',
 *     accessGroups: ['all_staff', 'finance'], customerId: … }
 */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { api, SESSION_EXPIRED } from './api';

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
// Earlier versions kept the token here; never again (it's a cookie now).
localStorage.removeItem('esg.token');

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const u = JSON.parse(raw) as Partial<User>;
    // Saved by an older version without these fields: sign in again.
    return u.customerName && u.accessGroups ? (u as User) : null;
  });

  const login = async (email: string, password: string) => {
    const r = await api<{ user: User }>('/api/auth/login', {
      method: 'POST',
      json: { email, password },
    });
    localStorage.setItem(USER_KEY, JSON.stringify(r.user));
    setUser(r.user);
  };

  const logout = () => {
    // Forget the user even if the server can't be reached.
    void api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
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
