import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pill } from '../../components/bits';
import { Button } from '../../components/Button';
import { Footer } from '../../components/Footer';
import { draftFromItem, inputFromDraft, ItemForm, useItemDraft, validateDraft } from '../../components/ItemForm';
import { Screen } from '../../components/Screen';
import { StripeHeader } from '../../components/StripeHeader';
import { relativeAge } from '../../domain/format';
import type { Item } from '../../domain/types';
import { useMutate, useQuery } from '../../state/DataProvider';
import { useUndo } from '../../state/UndoProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { space } from '../../theme/tokens';
import { type } from '../../theme/typography';

export default function EditItem() {
  const { c } = useTheme();
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  const item = useQuery((r) => r.getItem(itemId), [itemId]);
  const place = useQuery(async (r) => {
    const i = await r.getItem(itemId);
    if (!i) return null;
    const [z, l] = await Promise.all([r.getZone(i.zoneId), r.getLocation(i.locationId)]);
    return `${l?.name ?? ''} › ${z?.name ?? ''}`;
  }, [itemId]);

  if (item.loading) return null;
  if (!item.data) {
    return (
      <Screen header={<StripeHeader back title="Item not found" />}>
        <Text style={[type.body, { color: c.textMuted }]}>It may have been deleted.</Text>
      </Screen>
    );
  }
  // Keyed by id: the form initializes once from the stored item and keeps the user's edits.
  return <ItemEditor key={item.data.id} current={item.data} place={place.data ?? ''} />;
}

function ItemEditor({ current, place }: { current: Item; place: string }) {
  const { c } = useTheme();
  const mutate = useMutate();
  const undo = useUndo();
  const { draft, set } = useItemDraft(draftFromItem(current));
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const problem = validateDraft(draft);
    setError(problem);
    if (problem) return;
    const before = current;
    await mutate((r) => r.updateItem(current.id, inputFromDraft(draft)));
    undo.show(`Saved ${draft.name.trim()}`, () => mutate((r) => r.restoreItem(before)));
    router.back();
  };

  const remove = async () => {
    const snapshot = await mutate((r) => r.deleteItem(current.id));
    if (snapshot) undo.show(`Deleted ${snapshot.name}`, () => mutate((r) => r.restoreItem(snapshot)));
    router.back();
  };

  return (
    <Screen
      header={<StripeHeader back kicker={place} title={draft.name.trim() || current.name} />}
      footer={
        <Footer>
          <View style={styles.actions}>
            <Button style={{ flex: 1 }} label="Delete" icon="trash-can-outline" variant="danger" onPress={remove} />
            <Button testID="item-save" style={{ flex: 1.6 }} label="Save" icon="check-bold" onPress={save} />
          </View>
        </Footer>
      }
    >
      <View style={styles.meta}>
        <Pill label={current.source === 'scan' ? 'From a scan' : 'Added by hand'} icon={current.source === 'scan' ? 'camera-iris' : 'pencil'} />
        <Pill label={`Seen ${relativeAge(current.lastSeenAt)}`} icon="eye-outline" />
      </View>
      <ItemForm draft={draft} set={set} />
      {error ? <Text style={[type.bodyStrong, { color: c.danger }]}>{error}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space.sm },
  meta: { flexDirection: 'row', gap: space.xs, flexWrap: 'wrap' },
});
