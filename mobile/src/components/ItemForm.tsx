/** Shared create/edit form for an item. */
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ITEM_CATEGORIES, ITEM_UNITS } from '../contract/scan';
import type { Item, ItemCategory, ItemInput, ItemUnit } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';
import { type } from '../theme/typography';
import { Field } from './bits';
import { ChipRow } from './Chip';
import { CATEGORY_LABEL } from './icons';
import { QuantityStepper } from './QuantityStepper';

export type ItemDraft = Required<Pick<ItemInput, 'name' | 'quantity' | 'unit' | 'category'>> & {
  brand: string;
  sizeText: string;
  expiryDate: string;
  partNumber: string;
  notes: string;
};

export function draftFromItem(item?: Item | null): ItemDraft {
  return {
    name: item?.name ?? '',
    quantity: item?.quantity ?? 1,
    unit: item?.unit ?? 'each',
    category: item?.category ?? 'other',
    brand: item?.brand ?? '',
    sizeText: item?.sizeText ?? '',
    expiryDate: item?.expiryDate ?? '',
    partNumber: item?.partNumber ?? '',
    notes: item?.notes ?? '',
  };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function validateDraft(d: ItemDraft): string | null {
  if (!d.name.trim()) return 'Give the item a name.';
  if (d.expiryDate && !ISO_DATE.test(d.expiryDate)) return 'Expiry must look like 2027-03-31.';
  return null;
}

export function inputFromDraft(d: ItemDraft): Omit<ItemInput, 'zoneId'> {
  return {
    name: d.name.trim(),
    quantity: d.quantity,
    unit: d.unit,
    category: d.category,
    brand: d.brand.trim() || null,
    sizeText: d.sizeText.trim() || null,
    expiryDate: d.expiryDate.trim() || null,
    partNumber: d.partNumber.trim() || null,
    notes: d.notes.trim() || null,
  };
}

export function useItemDraft(initial: ItemDraft) {
  const [draft, setDraft] = useState(initial);
  const set = <K extends keyof ItemDraft>(key: K, value: ItemDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  return { draft, set, setDraft };
}

export function ItemForm({ draft, set }: { draft: ItemDraft; set: <K extends keyof ItemDraft>(key: K, value: ItemDraft[K]) => void }) {
  const { c } = useTheme();
  return (
    <View style={styles.form}>
      <Field label="Name" value={draft.name} onChangeText={(v) => set('name', v)} placeholder="e.g. Ketchup" />
      <View style={styles.qtyRow}>
        <View style={{ gap: 6 }}>
          <Text style={[type.micro, { color: c.textMuted }]}>Quantity</Text>
          <QuantityStepper size="lg" value={draft.quantity} onChange={(q) => set('quantity', q)} label="quantity" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Brand" value={draft.brand} onChangeText={(v) => set('brand', v)} placeholder="optional" />
        </View>
      </View>
      <Text style={[type.micro, { color: c.textMuted }]}>Unit</Text>
      <ChipRow<ItemUnit> options={ITEM_UNITS.map((u) => ({ value: u, label: u }))} value={draft.unit} onChange={(u) => set('unit', u)} />
      <Text style={[type.micro, { color: c.textMuted }]}>Category</Text>
      <ChipRow<ItemCategory>
        scroll={false}
        options={ITEM_CATEGORIES.map((k) => ({ value: k, label: CATEGORY_LABEL[k] }))}
        value={draft.category}
        onChange={(k) => set('category', k)}
      />
      <View style={styles.twoCol}>
        <View style={{ flex: 1 }}>
          <Field label="Size" value={draft.sizeText} onChangeText={(v) => set('sizeText', v)} placeholder="12 oz" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Expires" value={draft.expiryDate} onChangeText={(v) => set('expiryDate', v)} placeholder="YYYY-MM-DD" autoCapitalize="none" />
        </View>
      </View>
      <Field label="Part number" value={draft.partNumber} onChangeText={(v) => set('partNumber', v)} placeholder="e.g. 1210-0001" autoCapitalize="characters" />
      <Field label="Notes" value={draft.notes} onChangeText={(v) => set('notes', v)} placeholder="Fits, where exactly, reorder link…" multiline />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.md },
  qtyRow: { flexDirection: 'row', gap: space.md, alignItems: 'flex-end' },
  twoCol: { flexDirection: 'row', gap: space.sm },
});
