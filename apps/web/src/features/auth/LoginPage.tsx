/**
 * What: the sign-in page (layout only): brand panel left, form right.
 *   App.tsx shows it whenever nobody is signed in, whatever the URL.
 * Demo identity: email + password checked by the API (POST /api/auth/login).
 * Production: redirect to the company's OIDC provider instead; the token
 *   handling in lib/auth.tsx stays the same.
 */
import { BrandPanel } from './components/BrandPanel';
import { LoginForm } from './components/LoginForm';

export default function LoginPage() {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <BrandPanel />
      <main className="flex items-center justify-center p-6">
        <LoginForm />
      </main>
    </div>
  );
}
