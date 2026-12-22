import { LogOut } from 'lucide-react';
import { Navigate, NavLink, Route, Routes } from 'react-router';
import { Button } from '@/components/ui/button';
import { useAuth } from './lib/auth';
import { cn } from './lib/utils';
import AdminPage from './pages/Admin';
import ChatPage from './pages/Chat';
import LoginPage from './pages/Login';
import StudioPage from './pages/Studio';

export default function App() {
  const { user, logout } = useAuth();
  if (!user) return <LoginPage />;

  const links = [
    { to: '/chat', label: 'Chat' },
    ...(user.role === 'admin'
      ? [
          { to: '/studio', label: 'Training Studio' },
          { to: '/admin', label: 'Admin' },
        ]
      : []),
  ];

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex items-center gap-6 border-b px-6 py-3">
        <span className="font-semibold">ESG Knowledge Copilot</span>
        <nav className="flex gap-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                cn(
                  'rounded-md px-3 py-1.5 text-sm',
                  isActive
                    ? 'bg-muted font-medium'
                    : 'text-muted-foreground hover:text-foreground',
                )
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div
          className={cn(
            'ml-auto flex items-center gap-3',
            'text-sm text-muted-foreground',
          )}
        >
          <span>
            {user.email} · {user.customerId} · {user.role}
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={logout}
            aria-label="Log out"
          >
            <LogOut />
          </Button>
        </div>
      </header>
      <main className="flex-1">
        <Routes>
          <Route path="/chat" element={<ChatPage />} />
          {user.role === 'admin' && (
            <Route path="/studio" element={<StudioPage />} />
          )}
          {user.role === 'admin' && (
            <Route path="/admin" element={<AdminPage />} />
          )}
          <Route path="*" element={<Navigate to="/chat" replace />} />
        </Routes>
      </main>
    </div>
  );
}
