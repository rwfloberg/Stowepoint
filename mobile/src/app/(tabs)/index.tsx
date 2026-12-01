import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState, SectionHeader, StatBlock } from '../../components/bits';
import { Button } from '../../components/Button';
import { LocationCard } from '../../components/LocationCard';
import { Screen } from '../../components/Screen';
import { RacingStripe } from '../../components/StripeHeader';
import { APP_NAME } from '../../config/brand';
import { stalenessLabel } from '../../domain/format';
import { useQuery } from '../../state/DataProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { palette, radius, space } from '../../theme/tokens';
import { fonts, type } from '../../theme/typography';

function HomeHeader({ items, places, stale }: { items: number; places: number; stale: number }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + space.md }]}>
      <View style={styles.slash} pointerEvents="none" />
      <Text style={styles.brand}>{APP_NAME}</Text>
      <RacingStripe width={88} style={{ marginTop: 6 }} />
      <Text style={styles.headline}>What’s aboard?</Text>
      <Pressable testID="home-search" accessibilityRole="search" onPress={() => router.push('/search')} style={styles.search}>
        <MaterialCommunityIcons name="magnify" size={22} color={palette.orange} />
        <Text style={styles.searchText}>Do I have… ketchup? an impeller?</Text>
      </Pressable>
      <View style={styles.stats}>
        <StatBlock light value={items} label="Items" />
        <StatBlock light value={places} label="Places" />
        <StatBlock light value={stale} label="Need a rescan" />
      </View>
    </View>
  );
}

export default function Home() {
  const { c } = useTheme();
  const locations = useQuery((r) => r.listLocationSummaries(), []);
  const pending = useQuery((r) => r.listScans(['review', 'queued', 'failed', 'uploading']), []);

  const list = locations.data ?? [];
  const totalItems = list.reduce((n, l) => n + l.itemCount, 0);
  const stale = list.filter((l) => stalenessLabel(l.lastScannedAt).stale).length;
  const reviewCount = (pending.data ?? []).filter((s) => s.status === 'review').length;
  const otherPending = (pending.data ?? []).length - reviewCount;

  return (
    <Screen header={<HomeHeader items={totalItems} places={list.length} stale={stale} />}>
      {reviewCount + otherPending > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/scan/queue')}
          style={[styles.banner, { backgroundColor: c.surface, borderColor: c.accent }]}
        >
          <MaterialCommunityIcons name="clipboard-check-outline" size={24} color={c.accent} />
          <View style={{ flex: 1 }}>
            <Text style={[type.title, { color: c.text }]}>
              {reviewCount > 0 ? `${reviewCount} scan${reviewCount > 1 ? 's' : ''} ready to review` : 'Scans waiting to upload'}
            </Text>
            {otherPending > 0 ? <Text style={[type.caption, { color: c.textMuted }]}>{otherPending} queued or failed</Text> : null}
          </View>
          <MaterialCommunityIcons name="chevron-right" size={24} color={c.textMuted} />
        </Pressable>
      ) : null}

      <SectionHeader
        title="Your places"
        count={list.length}
        right={
          list.length > 0 ? (
            <Text accessibilityRole="button" onPress={() => router.push('/location/new')} style={[type.micro, { color: c.accent }]}>
              + Add place
            </Text>
          ) : undefined
        }
      />

      {locations.loading ? null : list.length === 0 ? (
        <EmptyState
          icon="anchor"
          title="Add your first place"
          body="A boat, an RV, a cabin. Then split it into zones like “galley fridge” or “engine spares”."
          action={<Button label="Add a place" icon="plus" onPress={() => router.push('/location/new')} />}
        />
      ) : (
        list.map((l) => <LocationCard key={l.id} location={l} onPress={() => router.push(`/location/${l.id}`)} />)
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: palette.navy, paddingHorizontal: space.md, paddingBottom: space.lg, overflow: 'hidden' },
  slash: { position: 'absolute', right: -30, top: -10, width: 120, height: 400, backgroundColor: 'rgba(255,90,31,0.12)', transform: [{ skewX: '-18deg' }] },
  brand: { ...type.micro, fontSize: 13, color: palette.orange, letterSpacing: 3 },
  headline: { fontFamily: fonts.display, fontSize: 44, lineHeight: 46, color: palette.white, textTransform: 'uppercase', marginTop: space.sm },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    marginTop: space.md,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderRadius: radius.card,
    paddingHorizontal: space.sm,
    minHeight: 50,
  },
  searchText: { fontFamily: fonts.uiMedium, fontSize: 15, color: palette.steelLight },
  stats: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.lg, paddingRight: space.xl },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.card, borderWidth: 2 },
});
