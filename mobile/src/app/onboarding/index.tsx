import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import type { IconName } from '../../components/icons';
import { RacingStripe } from '../../components/StripeHeader';
import { APP_NAME } from '../../config/brand';
import { palette, space } from '../../theme/tokens';
import { fonts, type } from '../../theme/typography';

const FEATURES: { icon: IconName; title: string; body: string }[] = [
  { icon: 'camera-iris', title: 'Snap a locker', body: 'AI lists every item: brands, counts, part numbers.' },
  { icon: 'map-marker-multiple', title: 'Every place, one app', body: 'Boat, RV, cabin. Search them all at once.' },
  { icon: 'cart-check', title: 'Shop smarter', body: 'At the store, see what’s already aboard. No more fourth ketchup.' },
];

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const go = (demo: boolean) => router.push({ pathname: '/onboarding/ai-consent', params: { demo: demo ? '1' : '0' } });

  return (
    <View style={styles.root}>
      <View style={styles.slashA} pointerEvents="none" />
      <View style={styles.slashB} pointerEvents="none" />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl }]}>
        <Text style={styles.brand}>{APP_NAME}</Text>
        <RacingStripe width={140} style={{ marginTop: space.sm }} />
        <Text style={styles.hero}>Know what’s{'\n'}aboard.</Text>
        <Text style={styles.lede}>The inventory app for boats, RVs and cabins: the places you’re not in every day.</Text>

        <View style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f.title} style={styles.feature}>
              <View style={styles.featureIcon}>
                <MaterialCommunityIcons name={f.icon} size={24} color={palette.orange} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.featureTitle}>{f.title}</Text>
                <Text style={styles.featureBody}>{f.body}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Button testID="onboarding-demo" label="Explore with demo data" icon="sail-boat" onPress={() => go(true)} />
          <Button testID="onboarding-fresh" label="Start fresh" variant="secondary" onDark onPress={() => go(false)} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.navy, overflow: 'hidden' },
  slashA: { position: 'absolute', right: -60, top: -40, width: 180, height: 900, backgroundColor: 'rgba(255,90,31,0.10)', transform: [{ skewX: '-18deg' }] },
  slashB: { position: 'absolute', right: 70, top: -40, width: 36, height: 900, backgroundColor: 'rgba(255,255,255,0.05)', transform: [{ skewX: '-18deg' }] },
  content: { paddingHorizontal: space.xl, gap: space.md, maxWidth: 560, width: '100%', alignSelf: 'center' },
  brand: { ...type.micro, fontSize: 14, color: palette.orange, letterSpacing: 3 },
  hero: { fontFamily: fonts.display, fontSize: 64, lineHeight: 60, color: palette.white, textTransform: 'uppercase', marginTop: space.md },
  lede: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 24, color: palette.steelLight },
  features: { gap: space.md, marginTop: space.md },
  feature: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  featureIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: { fontFamily: fonts.displayBold, fontSize: 20, color: palette.white, textTransform: 'uppercase' },
  featureBody: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: palette.steelLight },
  actions: { gap: space.sm, marginTop: space.xl },
});
