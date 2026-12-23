/**
 * What: the left sidebar: product name, the links this user may open
 *   (grouped: Workspace / Training Studio / Admin, from lib/nav.ts) and a
 *   footer note. Collapses to icons with the button in the top bar.
 * Used by: AppShell.
 */
import { Leaf } from 'lucide-react';
import { NavLink, useLocation } from 'react-router';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar';
import { useAuth } from '@/lib/auth';
import { GROUPS, visibleNav } from '@/lib/nav';
import { cn } from '@/lib/utils';

export function AppSidebar() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (!user) return null;
  const items = visibleNav(user.role);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<NavLink to="/chat" />}>
              <div
                className={cn(
                  'flex size-8 items-center justify-center rounded-md',
                  'bg-primary text-primary-foreground',
                )}
              >
                <Leaf className="size-4" />
              </div>
              <div className="grid flex-1 text-left leading-tight">
                <span className="font-heading font-semibold">ESG Copilot</span>
                <span className="truncate text-xs text-muted-foreground">
                  {user.customerName}
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {GROUPS.map((group) => {
          const links = items.filter((i) => i.group === group);
          if (!links.length) return null;
          return (
            <SidebarGroup key={group}>
              <SidebarGroupLabel>{group}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {links.map((item) => (
                    <SidebarMenuItem key={item.path}>
                      <SidebarMenuButton
                        tooltip={item.title}
                        isActive={pathname.startsWith(item.path)}
                        render={<NavLink to={item.path} />}
                      >
                        <item.icon />
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>

      <SidebarFooter>
        <p
          className={cn(
            'px-2 text-xs',
            'text-muted-foreground group-data-[collapsible=icon]:hidden',
          )}
        >
          Answers cite their sources. Your data stays in {user.customerName}.
        </p>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
