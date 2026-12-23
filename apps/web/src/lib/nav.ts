/**
 * Every page in one list: the sidebar and the breadcrumb both read it.
 * adminOnly pages are hidden for analysts here AND blocked by the API.
 */
import {
  Activity,
  Boxes,
  Cpu,
  FolderUp,
  LayoutDashboard,
  ListChecks,
  MessageSquareText,
  MessagesSquare,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  path: string;
  title: string;
  icon: LucideIcon;
  group: 'Workspace' | 'Training Studio' | 'Admin';
  adminOnly: boolean;
}

export const NAV: NavItem[] = [
  {
    path: '/chat',
    title: 'Chat',
    icon: MessagesSquare,
    group: 'Workspace',
    adminOnly: false,
  },
  {
    path: '/studio/data',
    title: 'Data',
    icon: FolderUp,
    group: 'Training Studio',
    adminOnly: true,
  },
  {
    path: '/studio/examples',
    title: 'Examples',
    icon: ListChecks,
    group: 'Training Studio',
    adminOnly: true,
  },
  {
    path: '/studio/training',
    title: 'Training',
    icon: Cpu,
    group: 'Training Studio',
    adminOnly: true,
  },
  {
    path: '/studio/models',
    title: 'Models',
    icon: Boxes,
    group: 'Training Studio',
    adminOnly: true,
  },
  {
    path: '/admin/overview',
    title: 'Overview',
    icon: LayoutDashboard,
    group: 'Admin',
    adminOnly: true,
  },
  {
    path: '/admin/answers',
    title: 'Answers',
    icon: MessageSquareText,
    group: 'Admin',
    adminOnly: true,
  },
  {
    path: '/admin/activity',
    title: 'Activity log',
    icon: Activity,
    group: 'Admin',
    adminOnly: true,
  },
];

export const GROUPS = ['Workspace', 'Training Studio', 'Admin'] as const;

export const visibleNav = (role: 'admin' | 'analyst') =>
  NAV.filter((n) => !n.adminOnly || role === 'admin');
