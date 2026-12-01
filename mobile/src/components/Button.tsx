import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { motion, palette, radius, space } from '../theme/tokens';
import { fonts } from '../theme/typography';
import type { IconName } from './icons';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  compact?: boolean;
  /** Use on always-dark surfaces (navy screens): outlines and text turn white. */
  onDark?: boolean;
  testID?: string;
}

export function Button({ label, onPress, variant = 'primary', icon, disabled, loading, style, compact, onDark, testID }: Props) {
  const { c } = useTheme();
  const [scale] = useState(() => new Animated.Value(1));
  const to = (v: number) => Animated.timing(scale, { toValue: v, duration: motion.press, useNativeDriver: true }).start();

  const bg = { primary: c.accent, secondary: 'transparent', ghost: 'transparent', danger: 'transparent' }[variant];
  const text = onDark ? palette.white : c.text;
  const fg = { primary: palette.white, secondary: text, ghost: text, danger: c.danger }[variant];
  const border = { primary: c.accent, secondary: text, ghost: 'transparent', danger: c.danger }[variant];

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled || loading}
        onPress={onPress}
        onPressIn={() => to(0.97)}
        onPressOut={() => to(1)}
        style={[
          styles.base,
          compact && styles.compact,
          { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.45 : 1 },
          variant === 'primary' && styles.raised,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <>
            {icon ? <MaterialCommunityIcons name={icon} size={compact ? 18 : 20} color={fg} /> : null}
            <Text style={[styles.label, compact && styles.labelCompact, { color: fg }]}>{label}</Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: radius.card,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    paddingHorizontal: space.lg,
  },
  compact: { minHeight: 40, paddingHorizontal: space.md, borderRadius: radius.chip + 2 },
  raised: {
    shadowColor: palette.orange,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  label: { fontFamily: fonts.display, fontSize: 20, letterSpacing: 0.8, textTransform: 'uppercase' },
  labelCompact: { fontSize: 16 },
});
