import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useAuth } from '@/lib/auth';

/**
 * Demo login: pick a seeded user. Production would redirect to an OIDC provider
 * instead.
 */
const DEMO_USERS = [
  { email: 'admin@org01.test', label: 'Org One — admin (All staff + Finance)' },
  { email: 'analyst@org01.test', label: 'Org One — analyst (All staff)' },
  { email: 'admin@org02.test', label: 'Org Two — admin' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);

  const go = async (email: string) => {
    setBusy(email);
    try {
      await login(email);
    } catch (e) {
      toast.error(`Login failed: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex min-h-svh items-center justify-center bg-muted/40 p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>ESG Knowledge Copilot</CardTitle>
          <CardDescription>
            Demo login — choose a user. Two organisations are seeded to show
            data separation.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {DEMO_USERS.map((u) => (
            <Button
              key={u.email}
              variant="outline"
              className="justify-start"
              disabled={busy !== null}
              onClick={() => go(u.email)}
            >
              {busy === u.email ? 'Signing in…' : u.label}
            </Button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
