import { ThemePresetId } from '../theme/theme.config';

export const APP_BRANDING = {
  appName: 'APOTEK KURNIA SEHAT',
  shortName: 'Apotek System',
  tagline: 'Pharmacy ERP & POS Management',
  appVersion: 'V2.0.0',
  logoPath: 'assets/images/logo_bg_putih.png',
  logoTransparentPath: 'assets/images/logo_transparant.png',
  defaultAvatarPath: 'assets/images/logo-user.png',
  defaultTheme: 'pharmacy-green' as ThemePresetId,
} as const;

export const APP_DEFAULTS = {
  pageSize: 10,
  pageSizeOptions: [10, 25, 50, 100],
  customerCashId: 99999999,
  defaultTaxPercent: 11,
  defaultMaxSearchProduct: 500,
} as const;
