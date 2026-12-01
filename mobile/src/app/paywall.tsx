/**
 * Paywall placeholder (M3 wires RevenueCat / StoreKit). Pricing reflects
 * docs/market-sizing.md §5 for the Opus 5.5 default; adjust after the model bake-off.
 */
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import type { IconName } from '../components/icons';
import { RacingStripe } from '../components/StripeHeader';
import { APP_NAME } from '../config/brand';
import { PRICING } from '../config/pricing';
import { palette, radius, space } from '../theme/tokens';
import { fonts, type } from '../theme/typography';

const PERKS: { icon: IconName; text: string }[] = [
  { icon: 'map-marker-multiple', text: 'Up to 5 places: boat, RV, cabin and more' },
  { icon: 'camera-iris', text: `${PRICING.proScansPerYear} AI scans a year, plus scan packs if you need more` },
  { icon: 'account-group', text: 'Share with your partner or crew (coming in v1.1)' },
  { icon: 'calendar-alert', text: 'Expiry & low-stock alerts' },
  { icon: 'export-variant', text: 'Export is always free. Your data is yours.' },
];

export default function Paywall() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <View style={styles.slash} pointerEvents="none" />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }]}>
        <MaterialCommunityIcons name="crown" size={40} color={palette.orange} />
        <Text style={styles.title}>{APP_NAME} Pro</Text>
        <RacingStripe width={120} />
        <Text style={styles.lede}>Everything aboard, everywhere you go.</Text>
        <View style={styles.perks}>
          {PERKS.map((p) => (
            <View key={p.text} style={styles.perk}>
              <MaterialCommunityIcons name={p.icon} size={22} color={palette.orange} />
              <Text style={styles.perkText}>{p.text}</Text>
            </View>
          ))}
        </View>
        <View style={styles.priceCard}>
          <Text style={styles.badge}>FOUNDING PRICE</Text>
          <Text style={styles.price}>{PRICING.annual}<Text style={styles.per}> / year</Text></Text>
          <Text style={styles.alt}>or {PRICING.monthly} / month · {PRICING.freeScans} free scans to try</Text>
        </View>
        <Button label="Coming soon" icon="lock-clock" disabled onPress={() => undefined} />
        <Button label="Not now" variant="ghost" onDark onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Text style={styles.fine}>Subscriptions will be billed through your Apple ID and can be cancelled anytime in Settings.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.navy, overflow: 'hidden' },
  slash: { position: 'absolute', right: -50, top: -40, width: 160, height: 1000, backgroundColor: 'rgba(255,90,31,0.10)', transform: [{ skewX: '-18deg' }] },
  content: { paddingHorizontal: space.xl, gap: space.md, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { fontFamily: fonts.display, fontSize: 52, lineHeight: 52, color: palette.white, textTransform: 'uppercase' },
  lede: { fontFamily: fonts.ui, fontSize: 17, color: palette.steelLight },
  perks: { gap: space.sm, marginVertical: space.sm },
  perk: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  perkText: { flex: 1, color: palette.white, fontFamily: fonts.uiMedium, fontSize: 15 },
  priceCard: { borderWidth: 2, borderColor: palette.orange, borderRadius: radius.card, padding: space.md, gap: 4, backgroundColor: 'rgba(255,90,31,0.08)' },
  badge: { ...type.micro, color: palette.orange },
  price: { fontFamily: fonts.display, fontSize: 44, color: palette.white },
  per: { fontFamily: fonts.uiMedium, fontSize: 16, color: palette.steelLight },
  alt: { fontFamily: fonts.ui, fontSize: 13, color: palette.steelLight },
  fine: { fontFamily: fonts.ui, fontSize: 11, color: palette.steelLight, textAlign: 'center' },
});
