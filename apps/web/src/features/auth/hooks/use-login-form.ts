/**
 * What: state of the sign-in form: the two fields, the error and "busy".
 * Used by: LoginForm.
 * Calls: lib/auth.tsx (login), which stores the token and the user;
 *   App.tsx then shows the app instead of this page.
 *
 * Example (real): a wrong password -> error 'Invalid email or password',
 *   and the password field is cleared so the next try starts fresh.
 */
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/lib/auth';

export function useLoginForm() {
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

  return { email, setEmail, password, setPassword, error, busy, submit };
}
