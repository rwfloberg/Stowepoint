import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { EmptyState, SectionHeader } from '../../components/bits';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ChipRow } from '../../components/Chip';
import { KIND_ICON } from '../../components/icons';
import { Screen } from '../../components/Screen';
import { StripeHeader } from '../../components/StripeHeader';
import { describeWhere, matchShoppingLine, parseShoppingList, type ShoppingMatch } from '../../domain/shoppingMatch';
import type { ShoppingListItem } from '../../domain/types';
import { useMutate, useQuery } from '../../state/DataProvider';
import { haptics } from '../../state/platform';
import { useTheme } from '../../theme/ThemeProvider';
import { palette, radius, space } from '../../theme/tokens';
import { fonts, type } from '../../theme/typography';

const ALL = '__all__';

function MatchRow({
  row,
  match,
  everywhere,
  onToggle,
  onDelete,
}: {
  row: ShoppingListItem;
  match: ShoppingMatch;
  everywhere: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { c } = useTheme();
  const meta = {
    have: { icon: 'check-decagram' as const, color: c.success, tag: 'ABOARD' },
    out: { icon: 'alert-circle' as const, color: c.warn, tag: 'RAN OUT' },
    none: { icon: 'cart-plus' as const, color: c.accent, tag: 'BUY' },
  }[match.status];
  const detail = match.status === 'none' ? (everywhere ? 'Not found anywhere' : 'Not found in this place') : describeWhere(match, everywhere);

  return (
    <View style={[styles.row, { backgroundColor: c.surface, borderColor: c.border, opacity: row.checked ? 0.5 : 1 }]}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: row.checked }} accessibilityLabel={`Bought ${row.text}`} onPress={onToggle} hitSlop={8}>
        <MaterialCommunityIcons name={row.checked ? 'checkbox-marked' : 'checkbox-blank-outline'} size={26} color={row.checked ? c.textMuted : c.text} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={[type.title, { color: c.text, textDecorationLine: row.checked ? 'line-through' : 'none' }]}>{row.text}</Text>
        <Text style={[type.caption, { color: c.textMuted }]} numberOfLines={2}>
          {detail}
        </Text>
      </View>
      <View style={[styles.tag, { borderColor: meta.color }]}>
        <MaterialCommunityIcons name={meta.icon} size={14} color={meta.color} />
        <Text style={[styles.tagText, { color: meta.color }]}>{meta.tag}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${row.text}`} onPress={onDelete} hitSlop={8}>
        <MaterialCommunityIcons name="close" size={20} color={c.textMuted} />
      </Pressable>
    </View>
  );
}

export default function Shop() {
  const { c } = useTheme();
  const mutate = useMutate();
  const [draft, setDraft] = useState('');
  const [locationId, setLocationId] = useState<string>(ALL);

  const locations = useQuery((r) => r.listLocationSummaries(), []);
  const list = useQuery((r) => r.listShopping(), []);
  const items = useQuery((r) => r.listItemsWithPlace(locationId === ALL ? undefined : locationId), [locationId]);

  const rows = useMemo(() => {
    const inv = items.data ?? [];
    return (list.data ?? []).map((row) => ({
      row,
      match: matchShoppingLine(parseShoppingList(row.text)[0] ?? { raw: row.text, query: row.text, wantedQty: null }, inv),
    }));
  }, [list.data, items.data]);

  const open = rows.filter((r) => !r.row.checked);
  const aboard = open.filter((r) => r.match.status === 'have').length;
  const toBuy = open.length - aboard;

  const add = async () => {
    const lines = parseShoppingList(draft);
    if (!lines.length) return;
    await mutate(async (repo) => {
      for (const l of lines) await repo.addShopping(l.raw, locationId === ALL ? null : locationId);
    });
    setDraft('');
  };

  const options = [
    { value: ALL, label: 'Everywhere' },
    ...(locations.data ?? []).map((l) => ({ value: l.id, label: l.name, icon: KIND_ICON[l.kind] })),
  ];

  return (
    <Screen header={<StripeHeader kicker="Shopping mode" title="At the store" subtitle="Check your list against what’s already aboard." />}>
      <Text style={[type.micro, { color: c.textMuted }]}>Checking against</Text>
      <ChipRow options={options} value={locationId} onChange={setLocationId} />

      <View style={[styles.adder, { backgroundColor: c.surface, borderColor: c.border }]}>
        <TextInput
          testID="shop-input"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={add}
          placeholder="Add items: ketchup, 2x beer, ice…"
          placeholderTextColor={c.textMuted}
          returnKeyType="done"
          style={[styles.adderInput, { color: c.text }]}
          accessibilityLabel="Add to shopping list"
        />
        <Pressable accessibilityRole="button" accessibilityLabel="Add" onPress={add} style={styles.addBtn}>
          <MaterialCommunityIcons name="plus" size={24} color={palette.white} />
        </Pressable>
      </View>

      {rows.length === 0 ? (
        <EmptyState icon="cart-outline" title="Your list is empty" body="Type or paste your shopping list. We’ll flag anything you already have." />
      ) : (
        <>
          <Card>
            <View style={styles.summary}>
              <View style={styles.sumCol}>
                <Text style={[styles.sumNum, { color: c.success }]}>{aboard}</Text>
                <Text style={[type.micro, { color: c.textMuted }]}>Already aboard</Text>
              </View>
              <View style={[styles.sumDivider, { backgroundColor: c.border }]} />
              <View style={styles.sumCol}>
                <Text style={[styles.sumNum, { color: c.accent }]}>{toBuy}</Text>
                <Text style={[type.micro, { color: c.textMuted }]}>To buy</Text>
              </View>
            </View>
          </Card>
          <SectionHeader title="List" count={rows.length} />
          <View style={styles.list}>
            {rows.map(({ row, match }) => (
              <MatchRow
                key={row.id}
                row={row}
                match={match}
                everywhere={locationId === ALL}
                onToggle={() => {
                  haptics.tick();
                  void mutate((repo) => repo.setShoppingChecked(row.id, !row.checked));
                }}
                onDelete={() => void mutate((repo) => repo.deleteShopping(row.id))}
              />
            ))}
          </View>
          <Button label="Clear list" variant="ghost" icon="broom" compact onPress={() => void mutate((repo) => repo.clearShopping())} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  adder: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: radius.card, paddingLeft: space.sm, overflow: 'hidden' },
  adderInput: { flex: 1, fontFamily: fonts.uiMedium, fontSize: 16, paddingVertical: 14 },
  addBtn: { backgroundColor: palette.orange, alignSelf: 'stretch', width: 56, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center' },
  sumCol: { flex: 1, alignItems: 'center', gap: 2 },
  sumNum: { fontFamily: fonts.display, fontSize: 44, lineHeight: 46 },
  sumDivider: { width: 1, alignSelf: 'stretch' },
  list: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderWidth: 1, borderRadius: radius.card },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 3, borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2 },
  tagText: { fontFamily: fonts.uiBold, fontSize: 10, letterSpacing: 0.6 },
});
