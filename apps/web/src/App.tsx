import { Leaf, LogOut } from 'lucide-react';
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
      <header
        className={cn(
          'flex items-center gap-6 px-6 py-3',
          'bg-primary text-primary-foreground',
        )}
      >
        <span className="flex items-center gap-2 font-heading font-semibold">
          <Leaf className="size-4" /> ESG Knowledge Copilot
        </span>
        <nav className="flex gap-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                cn(
                  'rounded-md px-3 py-1.5 text-sm',
                  isActive
                    ? 'bg-primary-foreground/15 font-medium'
                    : cn(
                        'text-primary-foreground/70',
                        'hover:text-primary-foreground',
                      ),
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
            'text-sm text-primary-foreground/80',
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
            className={cn(
              'hover:bg-primary-foreground/10',
              'hover:text-primary-foreground',
            )}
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
