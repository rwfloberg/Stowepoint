import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette, space, stripe } from '../theme/tokens';
import { fonts, type } from '../theme/typography';

/** The signature skewed double bar: thick orange + thin white. */
export function RacingStripe({ width = 120, style }: { width?: number; style?: object }) {
  return (
    <View style={[{ width, transform: [{ skewX: `${stripe.skewDeg}deg` }] }, style]}>
      <View style={{ height: stripe.thick, backgroundColor: palette.orange }} />
      <View style={{ height: stripe.gap }} />
      <View style={{ height: stripe.thin, backgroundColor: palette.white, width: '70%' }} />
    </View>
  );
}

interface Props {
  title: string;
  kicker?: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
  children?: ReactNode;
}

/** Navy header block with italic caps title and a racing stripe. */
export function StripeHeader({ title, kicker, subtitle, back, right, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + space.xs }]}>
      <View style={styles.bar}>
        {back ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={12}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            style={styles.back}
          >
            <MaterialCommunityIcons name="chevron-left" size={30} color={palette.white} />
          </Pressable>
        ) : (
          <View />
        )}
        <View style={styles.right}>{right}</View>
      </View>
      {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
      <Text style={styles.title} numberOfLines={2} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      <RacingStripe width={96} style={styles.stripe} />
      {children}
      <View style={styles.slash} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: palette.navy,
    paddingHorizontal: space.md,
    paddingBottom: space.md,
    overflow: 'hidden',
  },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 36 },
  back: { marginLeft: -8 },
  right: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  kicker: { ...type.micro, color: palette.orange, marginTop: space.xxs },
  title: { ...type.h1, color: palette.white, marginTop: 2 },
  subtitle: { fontFamily: fonts.ui, fontSize: 14, color: palette.steelLight, marginTop: space.xxs },
  stripe: { marginTop: space.sm },
  slash: {
    position: 'absolute',
    right: -40,
    top: -20,
    width: 140,
    height: 400,
    backgroundColor: 'rgba(255,255,255,0.04)',
    transform: [{ skewX: '-20deg' }],
  },
});
