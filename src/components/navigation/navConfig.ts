import type { Href } from 'expo-router';
import type { Ionicons } from '@expo/vector-icons';

import type { TranslationKey } from '@/i18n';
import type { RoleKey } from '@/theme';

export type NavItem = {
  href: Href;
  labelKey: TranslationKey;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon?: keyof typeof Ionicons.glyphMap;
  /** Route match prefixes (normalized). */
  match?: string[];
};

export type RoleNavConfig = {
  role: RoleKey;
  home: Href;
  titleKey: TranslationKey;
  desktop: NavItem[];
  mobile: NavItem[]; // max 5
  more: NavItem[]; // remaining, shown in More sheet on mobile
  showCartInTopbar?: boolean;
};

export const farmerNav: RoleNavConfig = {
  role: 'farmer',
  home: '/farmer',
  titleKey: 'roles.farmer',
  desktop: [
    { href: '/farmer', labelKey: 'farmer.tab.dashboard', icon: 'home-outline', activeIcon: 'home', match: ['/farmer'] },
    { href: '/farmer/products', labelKey: 'farmer.tab.products', icon: 'leaf-outline', activeIcon: 'leaf', match: ['/farmer/products'] },
    { href: '/farmer/harvest', labelKey: 'farmer.more.harvest', icon: 'calendar-outline', activeIcon: 'calendar', match: ['/farmer/harvest'] },
    { href: '/farmer/emergency', labelKey: 'farmer.more.emergency', icon: 'flash-outline', activeIcon: 'flash', match: ['/farmer/emergency'] },
    { href: '/farmer/groups', labelKey: 'farmer.more.groups', icon: 'people-outline', activeIcon: 'people', match: ['/farmer/groups'] },
    { href: '/farmer/batches', labelKey: 'farmer.more.batches', icon: 'qr-code-outline', activeIcon: 'qr-code', match: ['/farmer/batches'] },
    { href: '/farmer/ai', labelKey: 'farmer.tab.ai', icon: 'sparkles-outline', activeIcon: 'sparkles', match: ['/farmer/ai'] },
    { href: '/farmer/orders', labelKey: 'farmer.tab.orders', icon: 'receipt-outline', activeIcon: 'receipt', match: ['/farmer/orders'] },
    { href: '/farmer/inventory', labelKey: 'farmer.more.inventory', icon: 'cube-outline', activeIcon: 'cube', match: ['/farmer/inventory'] },
    { href: '/farmer/analytics', labelKey: 'farmer.more.analytics', icon: 'bar-chart-outline', activeIcon: 'bar-chart', match: ['/farmer/analytics'] },
    { href: '/farmer/weather', labelKey: 'farmer.more.weather', icon: 'partly-sunny-outline', activeIcon: 'partly-sunny', match: ['/farmer/weather'] },
    { href: '/farmer/market', labelKey: 'farmer.more.market', icon: 'trending-up-outline', activeIcon: 'trending-up', match: ['/farmer/market'] },
    { href: '/farmer/guides', labelKey: 'farmer.more.guides', icon: 'book-outline', activeIcon: 'book', match: ['/farmer/guides'] },
  ],
  mobile: [
    { href: '/farmer', labelKey: 'farmer.tab.dashboard', icon: 'home-outline', activeIcon: 'home', match: ['/farmer'] },
    { href: '/farmer/products', labelKey: 'farmer.tab.products', icon: 'leaf-outline', activeIcon: 'leaf', match: ['/farmer/products'] },
    { href: '/farmer/harvest', labelKey: 'farmer.more.harvest', icon: 'calendar-outline', activeIcon: 'calendar', match: ['/farmer/harvest'] },
    { href: '/farmer/batches', labelKey: 'farmer.more.batches', icon: 'qr-code-outline', activeIcon: 'qr-code', match: ['/farmer/batches'] },
  ],
  more: [
    { href: '/farmer/orders', labelKey: 'farmer.tab.orders', icon: 'receipt-outline', activeIcon: 'receipt', match: ['/farmer/orders'] },
    { href: '/farmer/emergency', labelKey: 'farmer.more.emergency', icon: 'flash-outline', activeIcon: 'flash', match: ['/farmer/emergency'] },
    { href: '/farmer/groups', labelKey: 'farmer.more.groups', icon: 'people-outline', activeIcon: 'people', match: ['/farmer/groups'] },
    { href: '/farmer/ai', labelKey: 'farmer.tab.ai', icon: 'sparkles-outline', activeIcon: 'sparkles', match: ['/farmer/ai'] },
    { href: '/farmer/inventory', labelKey: 'farmer.more.inventory', icon: 'cube-outline', activeIcon: 'cube', match: ['/farmer/inventory'] },
    { href: '/farmer/analytics', labelKey: 'farmer.more.analytics', icon: 'bar-chart-outline', activeIcon: 'bar-chart', match: ['/farmer/analytics'] },
    { href: '/farmer/weather', labelKey: 'farmer.more.weather', icon: 'partly-sunny-outline', activeIcon: 'partly-sunny', match: ['/farmer/weather'] },
    { href: '/farmer/market', labelKey: 'farmer.more.market', icon: 'trending-up-outline', activeIcon: 'trending-up', match: ['/farmer/market'] },
    { href: '/farmer/guides', labelKey: 'farmer.more.guides', icon: 'book-outline', activeIcon: 'book', match: ['/farmer/guides'] },
    { href: '/profile', labelKey: 'farmer.more.profile', icon: 'person-circle-outline', activeIcon: 'person-circle', match: ['/profile'] },
  ],
};

export const buyerNav: RoleNavConfig = {
  role: 'buyer',
  home: '/buyer',
  titleKey: 'roles.buyer',
  showCartInTopbar: true,
  desktop: [
    { href: '/buyer', labelKey: 'buyer.tab.marketplace', icon: 'storefront-outline', activeIcon: 'storefront', match: ['/buyer'] },
    { href: '/buyer/deals', labelKey: 'buyer.tab.deals', icon: 'pricetag-outline', activeIcon: 'pricetag', match: ['/buyer/deals'] },
    { href: '/buyer/groups', labelKey: 'buyer.tab.groups', icon: 'people-outline', activeIcon: 'people', match: ['/buyer/groups'] },
    { href: '/buyer/orders', labelKey: 'buyer.tab.orders', icon: 'receipt-outline', activeIcon: 'receipt', match: ['/buyer/orders'] },
    { href: '/buyer/wishlist', labelKey: 'buyer.tab.wishlist', icon: 'heart-outline', activeIcon: 'heart', match: ['/buyer/wishlist'] },
    { href: '/buyer/trace', labelKey: 'buyer.tab.trace', icon: 'qr-code-outline', activeIcon: 'qr-code', match: ['/buyer/trace'] },
    { href: '/profile', labelKey: 'buyer.tab.profile', icon: 'person-outline', activeIcon: 'person', match: ['/profile'] },
  ],
  mobile: [
    { href: '/buyer', labelKey: 'buyer.tab.marketplace', icon: 'storefront-outline', activeIcon: 'storefront', match: ['/buyer'] },
    { href: '/buyer/deals', labelKey: 'buyer.tab.deals', icon: 'pricetag-outline', activeIcon: 'pricetag', match: ['/buyer/deals'] },
    { href: '/buyer/groups', labelKey: 'buyer.tab.groups', icon: 'people-outline', activeIcon: 'people', match: ['/buyer/groups'] },
    { href: '/buyer/orders', labelKey: 'buyer.tab.orders', icon: 'receipt-outline', activeIcon: 'receipt', match: ['/buyer/orders'] },
  ],
  more: [
    { href: '/buyer/wishlist', labelKey: 'buyer.tab.wishlist', icon: 'heart-outline', activeIcon: 'heart', match: ['/buyer/wishlist'] },
    { href: '/buyer/trace', labelKey: 'buyer.tab.trace', icon: 'qr-code-outline', activeIcon: 'qr-code', match: ['/buyer/trace'] },
    { href: '/buyer/cart', labelKey: 'buyer.tab.cart', icon: 'cart-outline', activeIcon: 'cart', match: ['/buyer/cart'] },
    { href: '/profile', labelKey: 'buyer.tab.profile', icon: 'person-outline', activeIcon: 'person', match: ['/profile'] },
  ],
};

export const transporterNav: RoleNavConfig = {
  role: 'transporter',
  home: '/transporter',
  titleKey: 'roles.transporter',
  desktop: [
    { href: '/transporter', labelKey: 'transporter.tab.dashboard', icon: 'speedometer-outline', activeIcon: 'speedometer', match: ['/transporter'] },
    { href: '/transporter/jobs', labelKey: 'transporter.tab.jobs', icon: 'briefcase-outline', activeIcon: 'briefcase', match: ['/transporter/jobs'] },
    { href: '/transporter/deliveries', labelKey: 'transporter.tab.deliveries', icon: 'cube-outline', activeIcon: 'cube', match: ['/transporter/deliveries'] },
    { href: '/transporter/profile', labelKey: 'transporter.tab.profile', icon: 'person-outline', activeIcon: 'person', match: ['/transporter/profile', '/profile'] },
  ],
  mobile: [
    { href: '/transporter', labelKey: 'transporter.tab.dashboard', icon: 'speedometer-outline', activeIcon: 'speedometer', match: ['/transporter'] },
    { href: '/transporter/jobs', labelKey: 'transporter.tab.jobs', icon: 'briefcase-outline', activeIcon: 'briefcase', match: ['/transporter/jobs'] },
    { href: '/transporter/deliveries', labelKey: 'transporter.tab.deliveries', icon: 'cube-outline', activeIcon: 'cube', match: ['/transporter/deliveries'] },
    { href: '/transporter/profile', labelKey: 'transporter.tab.profile', icon: 'person-outline', activeIcon: 'person', match: ['/transporter/profile', '/profile'] },
  ],
  more: [],
};

export const adminNav: RoleNavConfig = {
  role: 'admin',
  home: '/admin',
  titleKey: 'roles.admin',
  desktop: [
    { href: '/admin', labelKey: 'admin.nav.overview', icon: 'grid-outline', activeIcon: 'grid', match: ['/admin'] },
    { href: '/admin/reports', labelKey: 'admin.nav.reports', icon: 'flag-outline', activeIcon: 'flag', match: ['/admin/reports'] },
    { href: '/admin/payments', labelKey: 'admin.nav.payments', icon: 'wallet-outline', activeIcon: 'wallet', match: ['/admin/payments'] },
    { href: '/admin/analytics', labelKey: 'admin.nav.analytics', icon: 'bar-chart-outline', activeIcon: 'bar-chart', match: ['/admin/analytics'] },
    { href: '/admin/security', labelKey: 'admin.nav.security', icon: 'shield-checkmark-outline', activeIcon: 'shield-checkmark', match: ['/admin/security'] },
    { href: '/admin/orders', labelKey: 'admin.nav.orders', icon: 'receipt-outline', activeIcon: 'receipt', match: ['/admin/orders'] },
    { href: '/admin/users', labelKey: 'admin.nav.users', icon: 'people-outline', activeIcon: 'people', match: ['/admin/users'] },
    { href: '/admin/products', labelKey: 'admin.nav.products', icon: 'cube-outline', activeIcon: 'cube', match: ['/admin/products'] },
    { href: '/admin/commissions', labelKey: 'admin.nav.commissions', icon: 'pricetag-outline', activeIcon: 'pricetag', match: ['/admin/commissions'] },
  ],
  mobile: [
    { href: '/admin', labelKey: 'admin.nav.overview', icon: 'grid-outline', activeIcon: 'grid', match: ['/admin'] },
    { href: '/admin/reports', labelKey: 'admin.nav.reports', icon: 'flag-outline', activeIcon: 'flag', match: ['/admin/reports'] },
    { href: '/admin/payments', labelKey: 'admin.nav.payments', icon: 'wallet-outline', activeIcon: 'wallet', match: ['/admin/payments'] },
    { href: '/admin/analytics', labelKey: 'admin.nav.analytics', icon: 'bar-chart-outline', activeIcon: 'bar-chart', match: ['/admin/analytics'] },
  ],
  more: [
    { href: '/admin/security', labelKey: 'admin.nav.security', icon: 'shield-checkmark-outline', activeIcon: 'shield-checkmark', match: ['/admin/security'] },
    { href: '/admin/orders', labelKey: 'admin.nav.orders', icon: 'receipt-outline', activeIcon: 'receipt', match: ['/admin/orders'] },
    { href: '/admin/users', labelKey: 'admin.nav.users', icon: 'people-outline', activeIcon: 'people', match: ['/admin/users'] },
    { href: '/admin/products', labelKey: 'admin.nav.products', icon: 'cube-outline', activeIcon: 'cube', match: ['/admin/products'] },
    { href: '/admin/commissions', labelKey: 'admin.nav.commissions', icon: 'pricetag-outline', activeIcon: 'pricetag', match: ['/admin/commissions'] },
    { href: '/profile', labelKey: 'farmer.more.profile', icon: 'person-circle-outline', activeIcon: 'person-circle', match: ['/profile'] },
  ],
};

export function isNavActive(pathname: string, item: NavItem, homeHref: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const href = String(item.href).replace(/\/+$/, '') || '/';
  if (href === homeHref) return normalized === homeHref;
  const prefixes = item.match ?? [href];
  return prefixes.some((p) => {
    const np = p.replace(/\/+$/, '') || '/';
    return normalized === np || normalized.startsWith(np + '/');
  });
}
