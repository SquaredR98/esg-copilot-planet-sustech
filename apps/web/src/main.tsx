/**
 * What: the browser entry point. Wraps <App> in the providers every page
 *   needs, from outside in:
 *   ThemeProvider        light / dark (class on <html>; default light)
 *   QueryClientProvider  TanStack Query cache for all API reads; a failed
 *                        read is retried once, no re-fetch on window focus
 *   AuthProvider         who is signed in (lib/auth.tsx)
 *   BrowserRouter        the URL -> page mapping in App.tsx
 *   Toaster              the small pop-up messages (toast.success / error)
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { Toaster } from '@/components/ui/sonner';
import App from './App';
import { AuthProvider } from './lib/auth';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider attribute="class" defaultTheme="light">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <App />
            <Toaster richColors />
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
