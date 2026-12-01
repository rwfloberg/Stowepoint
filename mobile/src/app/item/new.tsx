import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { Button } from '../../components/Button';
import { Footer } from '../../components/Footer';
import { draftFromItem, inputFromDraft, ItemForm, useItemDraft, validateDraft } from '../../components/ItemForm';
import { Screen } from '../../components/Screen';
import { StripeHeader } from '../../components/StripeHeader';
import { useMutate, useQuery } from '../../state/DataProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { type } from '../../theme/typography';

export default function NewItem() {
  const { c } = useTheme();
  const { zoneId } = useLocalSearchParams<{ zoneId: string }>();
  const mutate = useMutate();
  const zone = useQuery((r) => r.getZone(zoneId), [zoneId]);
  const { draft, set } = useItemDraft(draftFromItem());
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const problem = validateDraft(draft);
    setError(problem);
    if (problem) return;
    await mutate((r) => r.createItem({ ...inputFromDraft(draft), zoneId }));
    router.back();
  };

  return (
    <Screen
      header={<StripeHeader back kicker={zone.data?.name ?? 'Add item'} title={draft.name.trim() || 'New item'} />}
      footer={
        <Footer>
          <Button testID="item-save" label="Add item" icon="check-bold" onPress={save} disabled={!draft.name.trim()} />
        </Footer>
      }
    >
      <ItemForm draft={draft} set={set} />
      {error ? <Text style={[type.bodyStrong, { color: c.danger }]}>{error}</Text> : null}
    </Screen>
  );
}
