/**
 * Visual identity English Center Student: nền tối sâu (deep navy),
 * primary xanh dương sáng, accent tím/teal/vàng/coral cho gamification.
 * Mọi màn hình dùng token ở đây thay vì màu rời rạc.
 */
export const colors = {
  bg: '#060A18',
  bg2: '#0A1128',
  surface: '#121B38',
  surface2: '#182449',
  surface3: '#1F2D5C',
  border: '#26336B',
  borderSoft: 'rgba(148,163,255,0.16)',
  text: '#F4F7FF',
  muted: '#9AA8CF',
  faint: '#68779F',
  primary: '#2FA8FF',
  primaryDark: '#1479E6',
  primaryDeep: '#0B4FA8',
  violet: '#8B5CF6',
  violetDark: '#6D28D9',
  teal: '#2DD4BF',
  green: '#2ED573',
  greenDark: '#159947',
  amber: '#FFB020',
  amberDark: '#D97706',
  coral: '#FF5A76',
  coralDark: '#E11D48',
  orange: '#FF7A45',
  pink: '#F472B6',
  red: '#FF4757',
  heart: '#FF4D6D',
  gem: '#38E1FF',
  star: '#FFC531',
  flame: '#FF7A29',
} as const;

export type GradientName =
  | 'primary'
  | 'hero'
  | 'violet'
  | 'teal'
  | 'green'
  | 'amber'
  | 'coral'
  | 'orange'
  | 'pink'
  | 'night';

export const gradients: Record<GradientName, [string, string]> = {
  primary: ['#38BDF8', '#2563EB'],
  hero: ['#1D4ED8', '#7C3AED'],
  violet: ['#A78BFA', '#7C3AED'],
  teal: ['#2DD4BF', '#0D9488'],
  green: ['#4ADE80', '#16A34A'],
  amber: ['#FBBF24', '#F59E0B'],
  coral: ['#FB7185', '#E11D48'],
  orange: ['#FB923C', '#EA580C'],
  pink: ['#F9A8D4', '#DB2777'],
  night: ['#16225C', '#0A1128'],
};

/** Màu cạnh dưới (3D) của nút gradient. */
export const gradientEdge: Record<GradientName, string> = {
  primary: '#1E40AF',
  hero: '#4C1D95',
  violet: '#5B21B6',
  teal: '#115E59',
  green: '#166534',
  amber: '#B45309',
  coral: '#9F1239',
  orange: '#9A3412',
  pink: '#9D174D',
  night: '#060A18',
};

export const radius = { sm: 12, md: 16, lg: 20, xl: 24, xxl: 28, pill: 999 } as const;

export const shadow = {
  card: {
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  glow: (color: string) => ({
    shadowColor: color,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  }),
} as const;
