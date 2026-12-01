/**
 * Review & correct: the user approves what the AI saw before anything touches
 * inventory. Sections come from the diff: New / Changed / Not seen / Confirmed.
 */
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ConfidenceBadge, EmptyState, Pill, SectionHeader } from '../../../components/bits';
import { Button } from '../../../components/Button';
import { Footer } from '../../../components/Footer';
import { QuantityStepper } from '../../../components/QuantityStepper';
import { Screen } from '../../../components/Screen';
import { StripeHeader } from '../../../components/StripeHeader';
import type { ExtractedItem, ScanResponse } from '../../../contract/scan';
import { buildApplyPlan, emptyReviewState, summarizePlan, type ExtractedEdits, type ReviewState } from '../../../domain/applyScan';
import { diffScan, type ChangedEntry, type FieldChange, type NewEntry, type ScanDiff, type UnchangedEntry } from '../../../domain/diff';
import { formatQuantity } from '../../../domain/format';
import type { Item, Zone } from '../../../domain/types';
import { useMutate, useQuery, useRepo } from '../../../state/DataProvider';
import { haptics } from '../../../state/platform';
import { useUndo } from '../../../state/UndoProvider';
import { useTheme } from '../../../theme/ThemeProvider';
import { palette, radius, space } from '../../../theme/tokens';
import { fonts, type } from '../../../theme/typography';

const FIELD_LABEL: Record<FieldChange['field'], string> = {
  quantity: 'Qty',
  brand: 'Brand',
  sizeText: 'Size',
  fillLevel: 'Fill',
  expiryDate: 'Expires',
  partNumber: 'Part #',
};

function changeText(ch: FieldChange): string {
  return `${FIELD_LABEL[ch.field]} ${ch.from ?? '—'} → ${ch.to ?? '—'}`;
}

function Toggle({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} hitSlop={8} onPress={onPress}>
      <MaterialCommunityIcons name={on ? 'check-circle' : 'checkbox-blank-circle-outline'} size={28} color={on ? c.accent : c.textMuted} />
    </Pressable>
  );
}

function DetectedRow({
  entry,
  rejected,
  edits,
  onToggle,
  onEdit,
}: {
  entry: NewEntry | ChangedEntry;
  rejected: boolean;
  edits: ExtractedEdits | undefined;
  onToggle: () => void;
  onEdit: (e: ExtractedEdits) => void;
}) {
  const { c } = useTheme();
  const ex: ExtractedItem = { ...entry.extracted, ...(edits ?? {}) };
  const sub = [ex.brand, ex.size_text, ex.part_number ? `#${ex.part_number}` : null].filter(Boolean).join(' · ');
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: rejected ? c.border : entry.kind === 'new' ? c.accent : c.border, opacity: rejected ? 0.5 : 1 }]}>
      <Toggle on={!rejected} onPress={onToggle} label={`Keep ${ex.name}`} />
      <View style={{ flex: 1, gap: 2 }}>
        <TextInput
          value={ex.name}
          onChangeText={(name) => onEdit({ ...edits, name })}
          editable={!rejected}
          style={[type.title, styles.nameInput, { color: c.text }]}
          accessibilityLabel="Item name"
        />
        {sub ? <Text style={[type.caption, { color: c.textMuted }]} numberOfLines={1}>{sub}</Text> : null}
        <View style={styles.badges}>
          <ConfidenceBadge confidence={ex.confidence} />
          {ex.quantity_is_estimate ? <Pill label="Count estimated" tone="neutral" icon="approximately-equal" /> : null}
          {entry.kind === 'changed' ? entry.changes.map((ch) => <Pill key={ch.field} label={changeText(ch)} tone="accent" />) : null}
        </View>
        {ex.notes ? <Text style={[type.caption, { color: c.textMuted, fontStyle: 'italic' }]}>{ex.notes}</Text> : null}
      </View>
      <QuantityStepper value={ex.quantity} onChange={(quantity) => onEdit({ ...edits, quantity })} label={ex.name} />
    </View>
  );
}

function NotSeenRow({ item, remove, onChange }: { item: Item; remove: boolean; onChange: (remove: boolean) => void }) {
  const { c } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: remove ? c.danger : c.border }]}>
      <View style={{ flex: 1 }}>
        <Text style={[type.title, { color: c.text, textDecorationLine: remove ? 'line-through' : 'none' }]}>{item.name}</Text>
        <Text style={[type.caption, { color: c.textMuted }]}>
          {[item.brand, formatQuantity(item.quantity, item.unit)].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <View style={[styles.segment, { borderColor: c.border }]}>
        {(['Keep', 'Remove'] as const).map((label) => {
          const active = (label === 'Remove') === remove;
          return (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onChange(label === 'Remove')}
              style={[styles.segBtn, active && { backgroundColor: label === 'Remove' ? c.danger : c.navy }]}
            >
              <Text style={[styles.segText, { color: active ? palette.white : c.textMuted }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

interface Loaded {
  zone: Zone;
  locationName: string;
  response: ScanResponse;
  diff: ScanDiff;
  status: string;
}

export default function Review() {
  const { scanId } = useLocalSearchParams<{ scanId: string }>();
  const source = useQuery(async (r) => {
    const scan = await r.getScan(scanId);
    if (!scan?.resultJson) return null;
    const zone = await r.getZone(scan.zoneId);
    if (!zone) return null;
    const location = await r.getLocation(zone.locationId);
    const items = await r.listItems(zone.id);
    const response = JSON.parse(scan.resultJson) as ScanResponse;
    return { zone, locationName: location?.name ?? '', response, diff: diffScan(items, response.items), status: scan.status } satisfies Loaded;
  }, [scanId]);

  if (source.loading) return null;
  if (!source.data) {
    return (
      <Screen header={<StripeHeader back title="Scan not found" />}>
        <EmptyState icon="image-off-outline" title="Nothing to review" body="This scan has no results yet or was removed." />
      </Screen>
    );
  }
  // Keyed by scan: the body freezes its first diff, so saving (which refreshes queries) can't reshuffle the screen.
  return <ReviewBody key={scanId} scanId={scanId} initial={source.data} />;
}

function ReviewBody({ scanId, initial }: { scanId: string; initial: Loaded }) {
  const { c } = useTheme();
  const repo = useRepo();
  const mutate = useMutate();
  const undo = useUndo();
  const [loaded] = useState(initial);
  const [review, setReview] = useState<ReviewState>(emptyReviewState);
  const [showConfirmed, setShowConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);

  const summary = useMemo(
    () => summarizePlan(buildApplyPlan({ scanId, zone: loaded.zone, diff: loaded.diff, review, now: '', newId: () => '' })),
    [loaded, review, scanId],
  );

  const { zone, diff, response } = loaded;
  const toggleReject = (key: string) =>
    setReview((r) => {
      const rejected = new Set(r.rejected);
      if (rejected.has(key)) rejected.delete(key);
      else rejected.add(key);
      return { ...r, rejected };
    });
  const setEdit = (key: string, e: ExtractedEdits) => setReview((r) => ({ ...r, edits: { ...r.edits, [key]: e } }));
  const setRemove = (id: string, remove: boolean) =>
    setReview((r) => {
      const removeNotSeen = new Set(r.removeNotSeen);
      if (remove) removeNotSeen.add(id);
      else removeNotSeen.delete(id);
      return { ...r, removeNotSeen };
    });

  const save = async () => {
    setSaving(true);
    const finalPlan = buildApplyPlan({ scanId, zone, diff, review, now: repo.now(), newId: repo.newId });
    await mutate((r) => r.applyScan(scanId, zone.id, finalPlan));
    haptics.success();
    const s = summarizePlan(finalPlan);
    undo.show(`Saved: +${s.added} new, ${s.updated} updated${s.removed ? `, ${s.removed} removed` : ''}`, async () => {
      await mutate((r) => r.undoScan(scanId));
    });
    router.dismissTo(`/zone/${zone.id}`);
  };

  const discard = async () => {
    await mutate((r) => r.updateScan(scanId, { status: 'discarded' }));
    router.back();
  };

  const detected = (entry: NewEntry | ChangedEntry) => (
    <DetectedRow
      key={entry.key}
      entry={entry}
      rejected={review.rejected.has(entry.key)}
      edits={review.edits[entry.key]}
      onToggle={() => toggleReject(entry.key)}
      onEdit={(e) => setEdit(entry.key, e)}
    />
  );

  const alreadyApplied = loaded.status !== 'review';

  return (
    <Screen
      header={
        <StripeHeader
          back
          kicker={`${loaded.locationName} › ${zone.name}`}
          title="Review scan"
          subtitle={response.scene.summary}
          right={
            !alreadyApplied ? (
              <Text accessibilityRole="button" onPress={discard} style={[type.micro, { color: palette.steelLight }]}>
                Discard
              </Text>
            ) : undefined
          }
        />
      }
      footer={
        !alreadyApplied ? (
          <Footer>
            <Text style={[type.caption, { color: c.textMuted, textAlign: 'center' }]}>
              +{summary.added} new · {summary.updated} updated · {summary.confirmed} confirmed · {summary.removed} removed
            </Text>
            <Button testID="review-save" label="Save to zone" icon="content-save-check" loading={saving} onPress={save} />
          </Footer>
        ) : undefined
      }
    >
      {alreadyApplied ? <Pill label={`This scan was ${loaded.status}`} tone="neutral" /> : null}
      {response.scene.warnings.map((w) => (
        <View key={w} style={[styles.warning, { borderColor: c.warn }]}>
          <MaterialCommunityIcons name="alert-outline" size={20} color={c.warn} />
          <Text style={[type.caption, { color: c.text, flex: 1 }]}>{w}</Text>
        </View>
      ))}

      {diff.added.length ? (
        <View style={styles.group}>
          <SectionHeader title="New" count={diff.added.length} />
          {diff.added.map(detected)}
        </View>
      ) : null}

      {diff.changed.length ? (
        <View style={styles.group}>
          <SectionHeader title="Changed" count={diff.changed.length} />
          {diff.changed.map(detected)}
        </View>
      ) : null}

      {diff.notSeen.length ? (
        <View style={styles.group}>
          <SectionHeader
            title="Not seen this time"
            count={diff.notSeen.length}
            right={
              <Text
                accessibilityRole="button"
                style={[type.micro, { color: c.accent }]}
                onPress={() => setReview((r) => ({ ...r, removeNotSeen: r.removeNotSeen.size === diff.notSeen.length ? new Set() : new Set(diff.notSeen.map((n) => n.item.id)) }))}
              >
                {review.removeNotSeen.size === diff.notSeen.length ? 'Keep all' : 'Remove all'}
              </Text>
            }
          />
          <Text style={[type.caption, { color: c.textMuted }]}>Items hidden behind others are often missed, so we keep them unless you say otherwise.</Text>
          {diff.notSeen.map((n) => (
            <NotSeenRow key={n.key} item={n.item} remove={review.removeNotSeen.has(n.item.id)} onChange={(rm) => setRemove(n.item.id, rm)} />
          ))}
        </View>
      ) : null}

      {diff.unchanged.length ? (
        <View style={styles.group}>
          <SectionHeader
            title="Confirmed, no change"
            count={diff.unchanged.length}
            right={
              <Text accessibilityRole="button" style={[type.micro, { color: c.accent }]} onPress={() => setShowConfirmed((s) => !s)}>
                {showConfirmed ? 'Hide' : 'Show'}
              </Text>
            }
          />
          {showConfirmed
            ? diff.unchanged.map((u: UnchangedEntry) => (
                <View key={u.key} style={[styles.compact, { borderColor: c.border }]}>
                  <MaterialCommunityIcons name="check" size={18} color={c.success} />
                  <Text style={[type.body, { color: c.text, flex: 1 }]}>{u.item.name}</Text>
                  <Text style={[type.bodyStrong, { color: c.textMuted }]}>{formatQuantity(u.item.quantity, u.item.unit)}</Text>
                </View>
              ))
            : null}
        </View>
      ) : null}

      {response.items.length === 0 ? (
        <EmptyState icon="image-search-outline" title="No items found" body="Try a closer photo with more light, or add items by hand." />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.xs },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderWidth: 1.5, borderRadius: radius.card },
  nameInput: { padding: 0, margin: 0 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  segment: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.pill, overflow: 'hidden' },
  segBtn: { paddingHorizontal: 12, paddingVertical: 7 },
  segText: { fontFamily: fonts.uiSemi, fontSize: 12 },
  warning: { flexDirection: 'row', gap: space.xs, alignItems: 'center', padding: space.sm, borderWidth: 1.5, borderRadius: radius.card },
  compact: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: 8, borderBottomWidth: 1 },
});
