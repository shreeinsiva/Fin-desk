export const ROLE_LABELS = {
  admin: 'Admin',
  marketing: 'Marketing',
  finance: 'Finance',
  operations: 'Operations',
};

export const ROLE_DEFAULT_ROUTE = {
  admin: '/admin',
  marketing: '/marketing',
  finance: '/finance',
  operations: '/operations',
};

export const ROLE_ALLOWED_ROUTES = {
  admin: ['/admin', '/marketing', '/finance', '/operations'],
  marketing: ['/marketing'],
  finance: ['/finance'],
  operations: ['/operations'],
};

export const NAV_ITEMS = [
  {
    id: 'admin',
    label: 'Admin Dashboard',
    path: '/admin',
    allowedRoles: ['admin'],
  },
  {
    id: 'marketing',
    label: 'Marketing',
    path: '/marketing',
    allowedRoles: ['admin', 'marketing'],
  },
  {
    id: 'finance',
    label: 'Finance',
    path: '/finance',
    allowedRoles: ['admin', 'finance'],
  },
  {
    id: 'operations',
    label: 'Operations (KYC)',
    path: '/operations',
    allowedRoles: ['admin', 'operations'],
  },
];

export function isValidRole(value) {
  return (
    value === 'admin' ||
    value === 'marketing' ||
    value === 'finance' ||
    value === 'operations'
  );
}

export function getNavItemsForRole(role) {
  return NAV_ITEMS.filter((item) => item.allowedRoles.includes(role));
}

export function canRoleAccessPath(role, pathname) {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return (ROLE_ALLOWED_ROUTES[role] || []).includes(normalized);
}
