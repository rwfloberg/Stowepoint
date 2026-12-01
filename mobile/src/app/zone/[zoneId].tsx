import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EmptyState, SectionHeader } from '../../components/bits';
import { Button } from '../../components/Button';
import { Footer } from '../../components/Footer';
import { CATEGORY_LABEL, MODE_LABEL } from '../../components/icons';
import { ItemRow } from '../../components/ItemRow';
import { Screen } from '../../components/Screen';
import { StripeHeader } from '../../components/StripeHeader';
import { relativeAge } from '../../domain/format';
import type { Item, ItemCategory } from '../../domain/types';
import { useMutate, useQuery } from '../../state/DataProvider';
import { confirm } from '../../state/platform';
import { useUndo } from '../../state/UndoProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { palette, radius, space } from '../../theme/tokens';
import { type } from '../../theme/typography';

function groupByCategory(items: Item[]): [ItemCategory, Item[]][] {
  const map = new Map<ItemCategory, Item[]>();
  for (const i of items) map.set(i.category, [...(map.get(i.category) ?? []), i]);
  return [...map.entries()].sort((a, b) => CATEGORY_LABEL[a[0]].localeCompare(CATEGORY_LABEL[b[0]]));
}

export default function ZoneDetail() {
  const { c } = useTheme();
  const { zoneId } = useLocalSearchParams<{ zoneId: string }>();
  const mutate = useMutate();
  const undo = useUndo();

  const zone = useQuery((r) => r.getZone(zoneId), [zoneId]);
  const location = useQuery(async (r) => {
    const z = await r.getZone(zoneId);
    return z ? r.getLocation(z.locationId) : null;
  }, [zoneId]);
  const items = useQuery((r) => r.listItems(zoneId), [zoneId]);
  const lastScan = useQuery(async (r) => {
    const s = await r.latestAppliedScan(zoneId);
    if (!s) return null;
    const rows = await r.listScanItems(s.id);
    return { scan: s, added: rows.filter((x) => x.action === 'added').length, updated: rows.filter((x) => x.action === 'updated').length, removed: rows.filter((x) => x.action === 'marked_gone').length };
  }, [zoneId]);

  if (zone.loading) return null;
  if (!zone.data) return <EmptyState icon="map-marker-off" title="Zone not found" body="It may have been deleted." />;
  const z = zone.data;
  const list = items.data ?? [];

  return (
    <Screen
      header={
        <StripeHeader
          back
          kicker={location.data?.name ?? ''}
          title={z.name}
          subtitle={`${list.length} items · ${MODE_LABEL[z.defaultMode]} · scanned ${relativeAge(z.lastScannedAt)}`}
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete zone"
              hitSlop={10}
              onPress={async () => {
                if (await confirm(`Delete ${z.name}?`, 'This removes the zone and its items.')) {
                  await mutate((r) => r.deleteZone(z.id));
                  router.back();
                }
              }}
            >
              <MaterialCommunityIcons name="trash-can-outline" size={22} color={palette.steelLight} />
            </Pressable>
          }
        />
      }
      footer={
        <Footer>
          <View style={styles.actions}>
            <Button
              testID="zone-scan"
              style={{ flex: 1.4 }}
              label="Scan zone"
              icon="camera-iris"
              onPress={() => router.push({ pathname: '/scan/capture', params: { zoneId: z.id } })}
            />
            <Button style={{ flex: 1 }} label="Add" icon="plus" variant="secondary" onPress={() => router.push({ pathname: '/item/new', params: { zoneId: z.id } })} />
          </View>
        </Footer>
      }
    >
      {lastScan.data ? (
        <View style={[styles.banner, { backgroundColor: c.surface, borderColor: c.border }]}>
          <MaterialCommunityIcons name="history" size={22} color={c.accent} />
          <Text style={[type.caption, { color: c.text, flex: 1 }]}>
            Last scan {relativeAge(lastScan.data.scan.appliedAt)}: +{lastScan.data.added} new, {lastScan.data.updated} updated
            {lastScan.data.removed ? `, ${lastScan.data.removed} removed` : ''}
          </Text>
          <Text
            accessibilityRole="button"
            style={[type.micro, { color: c.accent }]}
            onPress={async () => {
              if (!(await confirm('Undo last scan?', 'Restores this zone exactly as it was before the scan.', 'Undo scan'))) return;
              await mutate((r) => r.undoScan(lastScan.data!.scan.id));
              undo.show('Scan undone');
            }}
          >
            Undo scan
          </Text>
        </View>
      ) : null}

      {list.length === 0 && !items.loading ? (
        <EmptyState icon="camera-iris" title="Nothing here yet" body="Snap a photo and AI will list everything it sees, or add items by hand." />
      ) : (
        groupByCategory(list).map(([cat, rows]) => (
          <View key={cat} style={styles.group}>
            <SectionHeader title={CATEGORY_LABEL[cat]} count={rows.length} />
            {rows.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                onPress={() => router.push(`/item/${item.id}`)}
                onQuantity={(q) => void mutate((r) => r.setQuantity(item.id, q))}
              />
            ))}
          </View>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space.sm },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderRadius: radius.card, borderWidth: 1 },
  group: { gap: space.xs },
});
