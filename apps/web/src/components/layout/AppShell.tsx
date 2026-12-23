import { Fragment, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Separator } from '@/components/ui/separator';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { NAV } from '@/lib/nav';
import { AppSidebar } from './AppSidebar';
import { ProfileMenu } from './ProfileMenu';
import { cn } from '@/lib/utils';

/** Sidebar + top bar (collapse button, breadcrumb, profile) + page. */
export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const page = NAV.find((n) => pathname.startsWith(n.path));
  const crumbs = page ? [page.group, page.title] : [];

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header
          className={cn(
            'sticky top-0 z-10 flex h-14',
            'items-center gap-2 border-b bg-background/90 px-4 backdrop-blur',
          )}
        >
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mx-1 h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              {crumbs.map((c, i) => (
                <Fragment key={c}>
                  {i > 0 && <BreadcrumbSeparator />}
                  <BreadcrumbItem>
                    {i === crumbs.length - 1 ? (
                      <BreadcrumbPage>{c}</BreadcrumbPage>
                    ) : (
                      <span className="text-muted-foreground">{c}</span>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ml-auto">
            <ProfileMenu />
          </div>
        </header>
        <div className="flex-1">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
