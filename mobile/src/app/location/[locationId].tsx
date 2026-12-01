import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EmptyState, Field, Pill, SearchBar, SectionHeader } from '../../components/bits';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ChipRow } from '../../components/Chip';
import { KIND_LABEL, MODE_ICON, MODE_LABEL } from '../../components/icons';
import { ItemRow } from '../../components/ItemRow';
import { Screen } from '../../components/Screen';
import { StripeHeader } from '../../components/StripeHeader';
import { SCAN_MODES } from '../../contract/scan';
import { stalenessLabel } from '../../domain/format';
import type { ScanMode, ZoneSummary } from '../../domain/types';
import { useMutate, useQuery } from '../../state/DataProvider';
import { confirm } from '../../state/platform';
import { useTheme } from '../../theme/ThemeProvider';
import { palette, radius, space } from '../../theme/tokens';
import { fonts, type } from '../../theme/typography';

/** The big three for boats (and RVs/cabins): fridge, spare parts, tools. */
const CATEGORY_TILES: { mode: ScanMode; label: string }[] = [
  { mode: 'food', label: 'Fridge' },
  { mode: 'parts', label: 'Spares' },
  { mode: 'tools', label: 'Tools' },
];

function CategoryTiles({ zones, active, onPick }: { zones: ZoneSummary[]; active: ScanMode | null; onPick: (m: ScanMode | null) => void }) {
  const { c } = useTheme();
  return (
    <View style={styles.tiles}>
      {CATEGORY_TILES.map(({ mode, label }) => {
        const inMode = zones.filter((z) => z.defaultMode === mode);
        const count = inMode.reduce((n, z) => n + z.itemCount, 0);
        const on = active === mode;
        return (
          <Pressable
            key={mode}
            testID={`tile-${mode}`}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${label}: ${count} items`}
            onPress={() => onPick(on ? null : mode)}
            style={[styles.tile, { backgroundColor: on ? palette.navy : c.surface, borderColor: on ? palette.orange : c.border }]}
          >
            <MaterialCommunityIcons name={MODE_ICON[mode]} size={26} color={palette.orange} />
            <Text style={[styles.tileCount, { color: on ? palette.white : c.text }]}>{count}</Text>
            <Text style={[type.micro, { color: on ? palette.steelLight : c.textMuted }]} numberOfLines={1}>
              {label}
            </Text>
            <View style={[styles.tileStripe, { opacity: on ? 1 : 0.35 }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

function ZoneCard({ zone }: { zone: ZoneSummary }) {
  const { c } = useTheme();
  const stale = stalenessLabel(zone.lastScannedAt);
  return (
    <Card onPress={() => router.push(`/zone/${zone.id}`)} accessibilityLabel={`${zone.name}, ${zone.itemCount} items`}>
      <View style={styles.zoneRow}>
        <View style={[styles.zoneIcon, { backgroundColor: c.surfaceAlt }]}>
          <MaterialCommunityIcons name={MODE_ICON[zone.defaultMode]} size={24} color={c.accent} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[type.title, { color: c.text }]}>{zone.name}</Text>
          <Pill label={stale.label} tone={stale.stale ? 'warn' : 'neutral'} />
        </View>
        <Text style={[styles.count, { color: c.text }]}>{zone.itemCount}</Text>
        <MaterialCommunityIcons name="chevron-right" size={24} color={c.textMuted} />
      </View>
    </Card>
  );
}

export default function LocationDetail() {
  const { c } = useTheme();
  const { locationId } = useLocalSearchParams<{ locationId: string }>();
  const mutate = useMutate();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [zoneName, setZoneName] = useState('');
  const [zoneMode, setZoneMode] = useState<ScanMode>('general');
  const [modeFilter, setModeFilter] = useState<ScanMode | null>(null);

  const location = useQuery((r) => r.getLocation(locationId), [locationId]);
  const zones = useQuery((r) => r.listZoneSummaries(locationId), [locationId]);
  const hits = useQuery((r) => r.searchItems(query, { locationId }), [query, locationId]);

  if (location.loading) return null;
  if (!location.data) return <EmptyState icon="map-marker-off" title="Place not found" body="It may have been deleted." />;

  const loc = location.data;
  const list = zones.data ?? [];
  const items = list.reduce((n, z) => n + z.itemCount, 0);
  const shown = modeFilter ? list.filter((z) => z.defaultMode === modeFilter) : list;

  const addZone = async () => {
    if (!zoneName.trim()) return;
    await mutate((r) => r.createZone({ locationId, name: zoneName, defaultMode: zoneMode }));
    setZoneName('');
    setAdding(false);
  };

  return (
    <Screen
      header={
        <StripeHeader
          back
          kicker={KIND_LABEL[loc.kind]}
          title={loc.name}
          subtitle={`${items} items · ${list.length} zones`}
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete place"
              hitSlop={10}
              onPress={async () => {
                if (await confirm(`Delete ${loc.name}?`, 'This removes the place, its zones and items.')) {
                  await mutate((r) => r.deleteLocation(loc.id));
                  router.back();
                }
              }}
            >
              <MaterialCommunityIcons name="trash-can-outline" size={22} color={palette.steelLight} />
            </Pressable>
          }
        >
          <View style={{ marginTop: space.md }}>
            <SearchBar value={query} onChangeText={setQuery} placeholder={`Search ${loc.name}`} accessibilityLabel={`Search ${loc.name}`} />
          </View>
        </StripeHeader>
      }
    >
      {query.trim() ? (
        <>
          <SectionHeader title="Matches" count={hits.data?.length ?? 0} />
          {(hits.data ?? []).map((item) => (
            <ItemRow key={item.id} item={item} showPlace onPress={() => router.push(`/item/${item.id}`)} />
          ))}
        </>
      ) : (
        <>
          <CategoryTiles zones={list} active={modeFilter} onPick={setModeFilter} />
          <SectionHeader
            title={modeFilter ? `${MODE_LABEL[modeFilter]} zones` : 'Zones'}
            count={shown.length}
            right={
              <Text accessibilityRole="button" onPress={() => setAdding((a) => !a)} style={[type.micro, { color: c.accent }]}>
                {adding ? 'Cancel' : '+ Add zone'}
              </Text>
            }
          />
          {adding ? (
            <Card>
              <View style={{ gap: space.sm }}>
                <Field label="Zone name" value={zoneName} onChangeText={setZoneName} placeholder="e.g. Port locker" autoFocus />
                <Text style={[type.micro, { color: c.textMuted }]}>Default scan mode</Text>
                <ChipRow
                  options={SCAN_MODES.map((m) => ({ value: m, label: MODE_LABEL[m], icon: MODE_ICON[m] }))}
                  value={zoneMode}
                  onChange={setZoneMode}
                />
                <Button label="Add zone" compact icon="plus" disabled={!zoneName.trim()} onPress={addZone} />
              </View>
            </Card>
          ) : null}
          {list.length === 0 && !adding ? (
            <EmptyState icon="view-grid-plus-outline" title="No zones yet" body="Zones are the fridge, a locker, the garage — whatever you scan in one photo." />
          ) : (
            shown.map((z) => <ZoneCard key={z.id} zone={z} />)
          )}
          {modeFilter && shown.length === 0 && !adding ? (
            <Button
              label={`Add a ${MODE_LABEL[modeFilter].toLowerCase()} zone`}
              icon="plus"
              variant="secondary"
              compact
              onPress={() => {
                setZoneMode(modeFilter);
                setAdding(true);
              }}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  zoneIcon: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  count: { fontFamily: fonts.display, fontSize: 26 },
  tiles: { flexDirection: 'row', gap: space.xs },
  tile: { flex: 1, borderWidth: 1.5, borderRadius: radius.card, padding: space.sm, gap: 2, overflow: 'hidden' },
  tileCount: { fontFamily: fonts.display, fontSize: 32, lineHeight: 34 },
  tileStripe: { position: 'absolute', right: -6, top: 10, width: 34, height: 5, backgroundColor: palette.orange, transform: [{ skewX: '-12deg' }] },
});
