import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { EmptyState, SearchBar, SectionHeader } from '../../components/bits';
import { ChipRow } from '../../components/Chip';
import { KIND_ICON } from '../../components/icons';
import { ItemRow } from '../../components/ItemRow';
import { Screen } from '../../components/Screen';
import { StripeHeader } from '../../components/StripeHeader';
import { useQuery } from '../../state/DataProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { space } from '../../theme/tokens';
import { type } from '../../theme/typography';

const ALL = '__all__';

export default function Search() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(params.q ?? '');
  const [locationId, setLocationId] = useState<string>(ALL);

  const locations = useQuery((r) => r.listLocationSummaries(), []);
  const results = useQuery(
    (r) => r.searchItems(query, { locationId: locationId === ALL ? undefined : locationId }),
    [query, locationId],
  );

  const options = [
    { value: ALL, label: 'Everywhere' },
    ...(locations.data ?? []).map((l) => ({ value: l.id, label: l.name, icon: KIND_ICON[l.kind] })),
  ];
  const hits = results.data ?? [];
  const total = hits.reduce((n, i) => n + i.quantity, 0);

  return (
    <Screen
      header={
        <StripeHeader kicker="Search everything" title="Do I have it?">
          <View style={{ marginTop: space.md }}>
            <SearchBar
              testID="search-input"
              autoFocus
              value={query}
              onChangeText={setQuery}
              placeholder="Name, brand or part number"
              accessibilityLabel="Search inventory"
            />
          </View>
        </StripeHeader>
      }
    >
      <ChipRow options={options} value={locationId} onChange={setLocationId} />

      {query.trim() === '' ? (
        <EmptyState icon="text-search" title="Search all your places" body="Try “beer”, “impeller”, “Heinz” or a part number like “R12T”." />
      ) : hits.length === 0 && !results.loading ? (
        <EmptyState icon="close-circle-outline" title="Not aboard" body={`Nothing matching “${query.trim()}”. Add it to your shopping list?`} />
      ) : (
        <>
          <SectionHeader title="Found" count={hits.length} right={<Text style={[type.caption, { color: c.textMuted }]}>{total} total</Text>} />
          <View style={styles.list}>
            {hits.map((item) => (
              <ItemRow key={item.id} item={item} showPlace onPress={() => router.push(`/item/${item.id}`)} />
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.xs },
});
