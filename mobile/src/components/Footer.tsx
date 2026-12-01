import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';

/** Sticky action bar at the bottom of a Screen (respects the home indicator). */
export function Footer({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.footer, { borderTopColor: c.border, backgroundColor: c.bg, paddingBottom: Math.max(insets.bottom, space.md) }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: space.md, paddingTop: space.sm, gap: space.xs, borderTopWidth: 1 },
});
