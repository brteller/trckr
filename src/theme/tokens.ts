import { Platform } from 'react-native';

/** Trckr design tokens. Dark-first, single accent. */
export const colors = {
  bg: '#08090C',
  surface: '#111318',
  surfaceAlt: '#171A21',
  elevated: '#1E222B',
  border: 'rgba(255,255,255,0.07)',
  borderStrong: 'rgba(255,255,255,0.14)',
  text: '#F4F5F7',
  textSecondary: '#9AA0AC',
  textTertiary: '#5F6573',
  accent: '#6EF2C0',
  accentDim: 'rgba(110,242,192,0.14)',
  accentInk: '#04140E',
  violet: '#9C8CFF',
  violetDim: 'rgba(156,140,255,0.16)',
  amber: '#FFC65C',
  amberDim: 'rgba(255,198,92,0.14)',
  danger: '#FF6B7A',
  dangerDim: 'rgba(255,107,122,0.14)',
  overlay: 'rgba(0,0,0,0.6)',
} as const;

export const gradients = {
  accent: ['#6EF2C0', '#4CC9F0'] as const,
  violet: ['#9C8CFF', '#6E7BFF'] as const,
  hero: ['#13261F', '#0D1219', '#08090C'] as const,
  card: ['#171A21', '#121419'] as const,
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

const family = Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' });
const rounded = Platform.select({ ios: 'ui-rounded', default: family });

export const type = {
  display: { fontFamily: rounded, fontSize: 40, lineHeight: 44, fontWeight: '700' as const, letterSpacing: -1 },
  title: { fontFamily: family, fontSize: 28, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.6 },
  heading: { fontFamily: family, fontSize: 20, lineHeight: 26, fontWeight: '600' as const, letterSpacing: -0.3 },
  body: { fontFamily: family, fontSize: 16, lineHeight: 22, fontWeight: '400' as const },
  bodyStrong: { fontFamily: family, fontSize: 16, lineHeight: 22, fontWeight: '600' as const },
  caption: { fontFamily: family, fontSize: 13, lineHeight: 18, fontWeight: '500' as const },
  micro: { fontFamily: family, fontSize: 11, lineHeight: 14, fontWeight: '600' as const, letterSpacing: 0.6 },
  number: { fontFamily: rounded, fontSize: 32, lineHeight: 36, fontWeight: '700' as const, letterSpacing: -0.5 },
};

export type TypeVariant = keyof typeof type;
