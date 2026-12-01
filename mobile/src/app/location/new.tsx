import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Field } from '../../components/bits';
import { Button } from '../../components/Button';
import { Chip, ChipRow } from '../../components/Chip';
import { Footer } from '../../components/Footer';
import { KIND_ICON, KIND_LABEL, MODE_ICON } from '../../components/icons';
import { Screen } from '../../components/Screen';
import { StripeHeader } from '../../components/StripeHeader';
import { LOCATION_KINDS, type LocationKind, type ScanMode } from '../../domain/types';
import { useMutate } from '../../state/DataProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { space } from '../../theme/tokens';
import { type } from '../../theme/typography';

/**
 * Starter zones per kind of place. For boats the big three (founder input) are
 * on by default: the fridge, spare parts and tools. Extras are one tap away.
 */
interface Preset {
  name: string;
  mode: ScanMode;
  on: boolean;
}

const PRESETS: Record<LocationKind, Preset[]> = {
  boat: [
    { name: 'Fridge', mode: 'food', on: true },
    { name: 'Spare parts', mode: 'parts', on: true },
    { name: 'Tools', mode: 'tools', on: true },
    { name: 'Dry stores', mode: 'food', on: false },
    { name: 'Safety gear', mode: 'general', on: false },
  ],
  rv: [
    { name: 'Fridge', mode: 'food', on: true },
    { name: 'Spare parts', mode: 'parts', on: true },
    { name: 'Tools', mode: 'tools', on: true },
    { name: 'Pantry', mode: 'food', on: false },
    { name: 'Bathroom cabinet', mode: 'general', on: false },
  ],
  cabin: [
    { name: 'Fridge', mode: 'food', on: true },
    { name: 'Pantry', mode: 'food', on: true },
    { name: 'Tools', mode: 'tools', on: true },
    { name: 'Spare parts', mode: 'parts', on: false },
    { name: 'Linen closet', mode: 'general', on: false },
  ],
  home: [
    { name: 'Garage tools', mode: 'tools', on: true },
    { name: 'Pantry', mode: 'food', on: true },
  ],
  storage: [{ name: 'Unit', mode: 'general', on: true }],
  other: [{ name: 'Main', mode: 'general', on: true }],
};

const defaults = (k: LocationKind) => new Set(PRESETS[k].filter((p) => p.on).map((p) => p.name));

export default function NewLocation() {
  const { c } = useTheme();
  const mutate = useMutate();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<LocationKind>('boat');
  const [selected, setSelected] = useState<Set<string>>(defaults('boat'));
  const [saving, setSaving] = useState(false);

  const pickKind = (k: LocationKind) => {
    setKind(k);
    setSelected(defaults(k));
  };

  const create = async () => {
    if (!name.trim()) return;
    setSaving(true);
    const loc = await mutate(async (repo) => {
      const l = await repo.createLocation({ name, kind });
      for (const p of PRESETS[kind].filter((p) => selected.has(p.name))) {
        await repo.createZone({ locationId: l.id, name: p.name, defaultMode: p.mode });
      }
      return l;
    });
    router.replace(`/location/${loc.id}`);
  };

  return (
    <Screen
      header={<StripeHeader back kicker="New place" title={name.trim() || 'Name your place'} />}
      footer={
        <Footer>
          <Button testID="location-create" label="Create place" icon="check-bold" disabled={!name.trim()} loading={saving} onPress={create} />
        </Footer>
      }
    >
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Sea Ray Sundancer" autoFocus returnKeyType="done" />
      <Text style={[type.micro, { color: c.textMuted }]}>Type</Text>
      <ChipRow
        scroll={false}
        options={LOCATION_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k], icon: KIND_ICON[k] }))}
        value={kind}
        onChange={pickKind}
      />
      <Text style={[type.micro, { color: c.textMuted, marginTop: space.sm }]}>Starter zones (you can add more later)</Text>
      <View style={styles.wrap}>
        {PRESETS[kind].map((p) => (
          <Chip
            key={p.name}
            label={p.name}
            icon={MODE_ICON[p.mode]}
            selected={selected.has(p.name)}
            onPress={() =>
              setSelected((s) => {
                const next = new Set(s);
                if (next.has(p.name)) next.delete(p.name);
                else next.add(p.name);
                return next;
              })
            }
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
