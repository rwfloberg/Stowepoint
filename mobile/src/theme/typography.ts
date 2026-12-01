import type { TextStyle } from 'react-native';

/** Font family names as registered by expo-font in app/_layout.tsx. */
export const fonts = {
  display: 'BarlowCondensed_800ExtraBold_Italic',
  displayBold: 'BarlowCondensed_700Bold_Italic',
  ui: 'Inter_400Regular',
  uiMedium: 'Inter_500Medium',
  uiSemi: 'Inter_600SemiBold',
  uiBold: 'Inter_700Bold',
} as const;

type Variant = 'display' | 'h1' | 'h2' | 'title' | 'body' | 'bodyStrong' | 'caption' | 'micro';

export const type: Record<Variant, TextStyle> = {
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42, letterSpacing: 0.5, textTransform: 'uppercase' },
  h1: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, letterSpacing: 0.5, textTransform: 'uppercase' },
  h2: { fontFamily: fonts.displayBold, fontSize: 22, lineHeight: 24, letterSpacing: 0.5, textTransform: 'uppercase' },
  title: { fontFamily: fonts.uiSemi, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 21 },
  bodyStrong: { fontFamily: fonts.uiSemi, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: fonts.ui, fontSize: 13, lineHeight: 18 },
  micro: { fontFamily: fonts.uiSemi, fontSize: 11, lineHeight: 14, letterSpacing: 0.8, textTransform: 'uppercase' },
};
