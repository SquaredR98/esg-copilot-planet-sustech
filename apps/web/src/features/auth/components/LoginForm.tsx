/**
 * What: the email + password form on the right half of the sign-in page.
 * Used by: LoginPage.
 * Data: hooks/use-login-form.
 */
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useLoginForm } from '../hooks/use-login-form';

export function LoginForm() {
  const f = useLoginForm();
  return (
    <form onSubmit={f.submit} className="w-full max-w-sm space-y-6">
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
          value={f.email}
          onChange={(e) => f.setEmail(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={f.password}
          onChange={(e) => f.setPassword(e.target.value)}
        />
      </div>
      {f.error && (
        <p role="alert" className="text-sm text-destructive">
          {f.error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={f.busy}>
        {f.busy ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
