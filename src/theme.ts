export const C = {
  bg: '#050B18',
  bgAlt: '#070F21',
  surface: '#0B1730',
  surfaceAlt: '#101F3C',
  surfaceSoft: '#0E1A33',
  line: '#1B2C4D',
  lineSoft: '#15243F',
  primary: '#38BDF8',
  primaryDeep: '#0E7490',
  primaryGlow: 'rgba(56,189,248,0.14)',
  primaryLine: 'rgba(56,189,248,0.32)',
  text: '#EAF2FF',
  silver: '#C9D6E8',
  muted: '#7F93B2',
  mutedSoft: '#5C6F8C',
  success: '#2DD4A7',
  successSoft: 'rgba(45,212,167,0.14)',
  warn: '#F5A524',
  warnSoft: 'rgba(245,165,36,0.14)',
  danger: '#F04438',
  dangerSoft: 'rgba(240,68,56,0.14)',
  white: '#FFFFFF',
};

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 22, xxl: 30 };
export const R = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 };

export const T = {
  h1: { fontSize: 27, fontWeight: '800' as const, color: C.text, letterSpacing: -0.6 },
  h2: { fontSize: 20, fontWeight: '800' as const, color: C.text, letterSpacing: -0.3 },
  h3: { fontSize: 16, fontWeight: '700' as const, color: C.text },
  body: { fontSize: 14, fontWeight: '500' as const, color: C.silver },
  small: { fontSize: 12, fontWeight: '600' as const, color: C.muted },
  tiny: { fontSize: 10.5, fontWeight: '700' as const, color: C.mutedSoft, letterSpacing: 1.1 },
};

export const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.35,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 8,
};
