import * as stylex from '@stylexjs/stylex';

// Horizon Daylight (Matched Light Mode) — crisp warm paper, atmospheric sky steel, soft horizon sand
export const colors = stylex.defineVars({
  bgCanvas: '#F6F5F1',
  bgCard: 'rgba(255, 255, 255, 0.74)',
  bgCardSage: 'rgba(220, 232, 242, 0.76)',
  bgCardSageSoft: 'rgba(237, 244, 248, 0.78)',
  bgCardOchre: 'rgba(243, 223, 195, 0.76)',
  bgCardOchreSoft: 'rgba(250, 240, 225, 0.78)',
  bgFloatingBar: 'rgba(248, 247, 244, 0.76)',
  bgInput: 'rgba(255, 255, 255, 0.8)',
  textPrimary: '#0E1A26',
  textMuted: '#4B6175',
  borderCrisp: 'rgba(20, 37, 54, 0.24)',
  accentPillActive: '#1D4C72',
  accentPillText: '#FFFFFF',
  accentWarm: '#B87333',
  accentSky: '#2E6E9E',
  badgeDarkBg: '#142536',
  badgeDarkText: '#F6F5F1',
  codeBg: '#0E1722',
  codeText: '#E2EEF7',
});

// Horizon Dark (NEW DEFAULT DARK MODE) — sampled from atmospheric zenith-black → steel sky → warm horizon peach/amber
export const darkTheme = stylex.createTheme(colors, {
  bgCanvas: '#050709',
  bgCard: 'rgba(9, 17, 27, 0.72)',
  bgCardSage: 'rgba(20, 48, 72, 0.68)',
  bgCardSageSoft: 'rgba(13, 30, 46, 0.66)',
  bgCardOchre: 'rgba(54, 38, 25, 0.72)',
  bgCardOchreSoft: 'rgba(35, 25, 17, 0.66)',
  bgFloatingBar: 'rgba(7, 13, 21, 0.78)',
  bgInput: 'rgba(7, 14, 23, 0.78)',
  textPrimary: '#F3EDE4',
  textMuted: '#99B6CD',
  borderCrisp: 'rgba(142, 184, 216, 0.24)',
  accentPillActive: '#5B92BC',
  accentPillText: '#050A10',
  accentWarm: '#F4CE9F',
  accentSky: '#89B8DA',
  badgeDarkBg: '#152A3F',
  badgeDarkText: '#F3EDE4',
  codeBg: '#04070B',
  codeText: '#DCEAF5',
});
