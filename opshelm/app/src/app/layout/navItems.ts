import type { TablerIcon } from '@tabler/icons-react';
import {
  IconAlertTriangle,
  IconBook2,
  IconClipboardList,
  IconInbox,
  IconPencil,
  IconSun,
  IconUsers,
} from '@tabler/icons-react';

export type NavItem = {
  label: string;
  path: string;
  icon: TablerIcon;
};

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { label: 'Today', path: '/today', icon: IconSun },
  { label: 'Update', path: '/update', icon: IconPencil },
  { label: 'Risks', path: '/risks', icon: IconAlertTriangle },
  { label: 'Jobs', path: '/jobs', icon: IconClipboardList },
  { label: 'Inbox', path: '/inbox', icon: IconInbox },
];

export const SECONDARY_NAV_ITEMS: NavItem[] = [
  { label: 'SOPs', path: '/sops', icon: IconBook2 },
  { label: 'Members', path: '/admin/members', icon: IconUsers },
];

