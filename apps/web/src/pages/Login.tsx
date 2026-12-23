import { Leaf } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

/**
 * Email + password sign-in (demo identity source). Production: redirect to
 * the company's OIDC provider instead; the token handling stays the same.
 */
export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
    } catch (err) {
      setError((err as Error).message);
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <aside
        className={cn(
          'hidden flex-col justify-between p-10 lg:flex',
          'bg-primary text-primary-foreground',
        )}
      >
        <div
          className={cn(
            'flex items-center gap-2',
            'font-heading text-lg font-semibold',
          )}
        >
          <Leaf className="size-5" /> ESG Knowledge Copilot
        </div>
        <div className="space-y-3">
          <p className="text-2xl leading-snug font-medium">
            Answers from your ESG documents, with the page and the exact quote
            behind every statement.
          </p>
          <p className="text-sm text-primary-foreground/70">
            BRSR · GRI · GHG Protocol · your own reports
          </p>
        </div>
        <p className="text-xs text-primary-foreground/60">
          Your organisation&apos;s data stays separate from every other.
        </p>
      </aside>

      <main className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-6">
          <div className="space-y-1">
            <h1 className="font-heading text-2xl font-semibold">Sign in</h1>
            <p className="text-sm text-muted-foreground">
              Use your work email and password.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </main>
    </div>
  );
}
