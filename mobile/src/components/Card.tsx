import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { palette, radius, space } from '../theme/tokens';

interface Props {
  children: ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
  /** Orange leading edge — the racing-stripe accent for hero cards. */
  accentEdge?: boolean;
  accessibilityLabel?: string;
}

export function Card({ children, onPress, style, accentEdge, accessibilityLabel }: Props) {
  const { c, scheme } = useTheme();
  const content = (
    <>
      {accentEdge ? <View style={styles.edge} /> : null}
      <View style={styles.inner}>{children}</View>
    </>
  );
  const cardStyle = [
    styles.card,
    { backgroundColor: c.surface, borderColor: c.border },
    scheme === 'light' && styles.shadow,
    style,
  ];
  if (!onPress) return <View style={cardStyle}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [...cardStyle, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderWidth: 1, flexDirection: 'row', overflow: 'hidden' },
  shadow: {
    shadowColor: palette.navy,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  edge: { width: 6, backgroundColor: palette.orange },
  inner: { flex: 1, padding: space.md },
});
