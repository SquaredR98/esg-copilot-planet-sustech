/**
 * What: the green left half of the sign-in page (product name and promise).
 *   Hidden on narrow screens (below the lg breakpoint).
 * Used by: LoginPage.
 */
import { Leaf } from 'lucide-react';
import { cn } from '@/lib/utils';

export function BrandPanel() {
  return (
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
  );
}
