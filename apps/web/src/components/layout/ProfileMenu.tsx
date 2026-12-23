/**
 * What: the round initials button at the top right ("AD" for
 *   admin@org01.test). Opens a menu with the email, organisation, role,
 *   access groups, a light/dark switch and Sign out.
 * Used by: AppShell.
 */
import { LogOut, Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

const GROUP_LABEL: Record<string, string> = {
  all_staff: 'All staff',
  finance: 'Finance',
};

/** "admin@org01.test" -> "AD" */
const initials = (email: string) => email.slice(0, 2).toUpperCase();

export function ProfileMenu() {
  const { user, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  if (!user) return null;
  const dark = resolvedTheme === 'dark';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Profile menu"
        className={cn(
          'rounded-full outline-none',
          'focus-visible:ring-2 focus-visible:ring-ring',
        )}
      >
        <Avatar>
          <AvatarFallback className="bg-primary text-primary-foreground">
            {initials(user.email)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="space-y-1 font-normal">
            <p className="truncate text-sm font-medium text-foreground">
              {user.email}
            </p>
            <p className="text-xs text-muted-foreground">
              {user.customerName} · {user.role}
            </p>
            <p className="text-xs text-muted-foreground">
              Access:{' '}
              {user.accessGroups.map((g) => GROUP_LABEL[g] ?? g).join(', ')}
            </p>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setTheme(dark ? 'light' : 'dark')}>
          {dark ? <Sun /> : <Moon />}
          {dark ? 'Light mode' : 'Dark mode'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={logout}>
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
