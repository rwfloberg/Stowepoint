import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EmptyState, Pill, SectionHeader, type Tone } from '../../components/bits';
import { Button } from '../../components/Button';
import { MODE_ICON } from '../../components/icons';
import { Screen } from '../../components/Screen';
import { StripeHeader } from '../../components/StripeHeader';
import { relativeAge } from '../../domain/format';
import type { ScanStatus } from '../../domain/types';
import { drainQueue } from '../../scan/queue';
import { describeScanError } from '../../scan/scanClient';
import { queueDeps } from '../../scan/service';
import { useMutate, useQuery, useRepo } from '../../state/DataProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, space } from '../../theme/tokens';
import { type } from '../../theme/typography';

const STATUS: Record<ScanStatus, { label: string; tone: Tone }> = {
  queued: { label: 'Queued', tone: 'neutral' },
  uploading: { label: 'Uploading', tone: 'accent' },
  review: { label: 'Ready to review', tone: 'accent' },
  applied: { label: 'Saved', tone: 'good' },
  failed: { label: 'Failed', tone: 'danger' },
  discarded: { label: 'Discarded', tone: 'neutral' },
  undone: { label: 'Undone', tone: 'neutral' },
};

export default function Queue() {
  const { c } = useTheme();
  const repo = useRepo();
  const mutate = useMutate();
  const active = useQuery((r) => r.listScans(['review', 'queued', 'uploading', 'failed']), []);
  const history = useQuery((r) => r.listScans(['applied', 'undone', 'discarded']), []);

  const open = (id: string, status: ScanStatus) => {
    if (status === 'review' || status === 'applied') router.push(`/scan/review/${id}`);
  };

  const row = (s: NonNullable<typeof active.data>[number]) => (
    <Pressable
      key={s.id}
      accessibilityRole="button"
      onPress={() => open(s.id, s.status)}
      style={[styles.row, { backgroundColor: c.surface, borderColor: s.status === 'review' ? c.accent : c.border }]}
    >
      <MaterialCommunityIcons name={MODE_ICON[s.mode]} size={24} color={c.accent} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.title, { color: c.text }]}>
          {s.locationName} › {s.zoneName}
        </Text>
        <Text style={[type.caption, { color: c.textMuted }]}>
          {relativeAge(s.createdAt)}
          {s.inputTokens ? ` · ${s.inputTokens + (s.outputTokens ?? 0)} tokens` : ''}
        </Text>
        {s.status === 'failed' || (s.status === 'queued' && s.errorCode) ? (
          <Text style={[type.caption, { color: c.textMuted }]}>{describeScanError(s.errorCode)}</Text>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <Pill label={STATUS[s.status].label} tone={STATUS[s.status].tone} />
        {s.status === 'failed' ? (
          <Text accessibilityRole="button" style={[type.micro, { color: c.accent }]} onPress={() => void mutate((r) => r.updateScan(s.id, { status: 'queued', nextAttemptAt: null }))}>
            Retry
          </Text>
        ) : null}
        {s.status !== 'applied' && s.status !== 'uploading' && s.status !== 'undone' && s.status !== 'discarded' ? (
          <Text accessibilityRole="button" style={[type.micro, { color: c.textMuted }]} onPress={() => void mutate((r) => r.updateScan(s.id, { status: 'discarded' }))}>
            Discard
          </Text>
        ) : null}
      </View>
    </Pressable>
  );

  const list = active.data ?? [];
  return (
    <Screen header={<StripeHeader back kicker="Scans" title="Queue & history" />}>
      <SectionHeader title="In progress" count={list.length} />
      {list.length === 0 ? (
        <EmptyState icon="check-all" title="All caught up" body="Scans taken offline wait here and upload automatically." />
      ) : (
        <>
          {list.map(row)}
          <Button label="Retry now" icon="refresh" variant="secondary" compact onPress={() => void mutate(() => drainQueue(queueDeps(repo)))} />
        </>
      )}
      {(history.data ?? []).length ? (
        <>
          <SectionHeader title="History" count={history.data!.length} />
          {history.data!.slice(0, 20).map(row)}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderWidth: 1.5, borderRadius: radius.card },
});
