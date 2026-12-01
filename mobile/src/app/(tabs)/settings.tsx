import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Pill, SectionHeader } from '../../components/bits';
import { Card } from '../../components/Card';
import type { IconName } from '../../components/icons';
import { QuotaMeter } from '../../components/QuotaMeter';
import { Screen } from '../../components/Screen';
import { StripeHeader } from '../../components/StripeHeader';
import { APP_NAME, BRAND } from '../../config/brand';
import { ENV } from '../../config/env';
import { seedDemo } from '../../db/seed';
import { toCsv, toJson } from '../../domain/exportData';
import { useMutate, useQuery, useRepo } from '../../state/DataProvider';
import { shareTextFile } from '../../state/exportFile';
import { confirm, notify } from '../../state/platform';
import { SETTINGS, type ConsentState, type QuotaSnapshot } from '../../state/settings';
import { useUndo } from '../../state/UndoProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { space } from '../../theme/tokens';
import { type } from '../../theme/typography';

function Row({ icon, label, detail, onPress, danger, right }: { icon: IconName; label: string; detail?: string; onPress?: () => void; danger?: boolean; right?: ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <MaterialCommunityIcons name={icon} size={22} color={danger ? c.danger : c.accent} />
      <View style={{ flex: 1 }}>
        <Text style={[type.bodyStrong, { color: danger ? c.danger : c.text }]}>{label}</Text>
        {detail ? <Text style={[type.caption, { color: c.textMuted }]}>{detail}</Text> : null}
      </View>
      {right ?? (onPress ? <MaterialCommunityIcons name="chevron-right" size={22} color={c.textMuted} /> : null)}
    </Pressable>
  );
}

function Divider() {
  const { c } = useTheme();
  return <View style={{ height: 1, backgroundColor: c.border, marginVertical: 2 }} />;
}

export default function Settings() {
  const { c } = useTheme();
  const repo = useRepo();
  const mutate = useMutate();
  const undo = useUndo();
  const consent = useQuery((r) => r.getSetting<ConsentState>(SETTINGS.aiConsent, 'unset'), []);
  const quota = useQuery((r) => r.getSetting<QuotaSnapshot | null>(SETTINGS.quota, null), []);
  const stats = useQuery((r) => r.stats(), []);

  const doExport = async (format: 'csv' | 'json') => {
    const items = await repo.listItemsWithPlace();
    const stamp = new Date().toISOString().slice(0, 10);
    const base = `${APP_NAME.toLowerCase()}-inventory-${stamp}`;
    try {
      if (format === 'csv') await shareTextFile(`${base}.csv`, toCsv(items), 'text/csv');
      else await shareTextFile(`${base}.json`, toJson(items, APP_NAME, new Date().toISOString()), 'application/json');
    } catch (e) {
      notify('Export failed', e instanceof Error ? e.message : String(e));
    }
  };

  const consentLabel = { granted: 'On', declined: 'Off', unset: 'Not set' }[consent.data ?? 'unset'];

  return (
    <Screen header={<StripeHeader kicker={APP_NAME} title="Settings" />}>
      <SectionHeader title="AI scans" />
      <Card>
        <QuotaMeter quota={quota.data ?? null} demo={ENV.scanMode === 'mock'} />
        <Divider />
        <Row icon="crown-outline" label={`${APP_NAME} Pro`} detail="More places, more scans, crew sharing" onPress={() => router.push('/paywall')} />
      </Card>

      <SectionHeader title="Privacy" />
      <Card>
        <Row
          icon="shield-check-outline"
          label="AI photo scanning"
          detail={`Photos are processed by ${BRAND.aiProviderName} to identify items`}
          right={<Pill label={consentLabel} tone={consent.data === 'granted' ? 'good' : 'neutral'} />}
          onPress={() =>
            consent.data === 'granted'
              ? void mutate((r) => r.setSetting(SETTINGS.aiConsent, 'declined'))
              : router.push({ pathname: '/onboarding/ai-consent', params: { from: 'settings' } })
          }
        />
        <Divider />
        <Row icon="file-document-outline" label="Privacy policy" onPress={() => router.push('/legal/privacy')} />
      </Card>

      <SectionHeader title="Your data" right={<Text style={[type.caption, { color: c.textMuted }]}>{stats.data ? `${stats.data.items} items` : ''}</Text>} />
      <Card>
        <Row icon="file-delimited-outline" label="Export CSV" detail="Opens in Numbers, Excel or Sheets" onPress={() => void doExport('csv')} />
        <Divider />
        <Row icon="code-json" label="Export JSON backup" detail="Everything, machine-readable" onPress={() => void doExport('json')} />
        <Divider />
        <Row icon="clipboard-list-outline" label="Scan history & queue" onPress={() => router.push('/scan/queue')} />
        {stats.data && stats.data.locations === 0 ? (
          <>
            <Divider />
            <Row icon="sail-boat" label="Load demo data" detail="A boat, an RV and a cabin" onPress={() => void mutate((r) => seedDemo(r))} />
          </>
        ) : null}
        <Divider />
        <Row
          icon="delete-forever-outline"
          label="Delete all data"
          detail="Removes everything from this phone"
          danger
          onPress={async () => {
            if (!(await confirm('Delete all data?', 'This permanently removes every place, item and scan on this phone. Export first if you want a copy.', 'Delete everything'))) return;
            await mutate((r) => r.wipeAll());
            undo.show('All data deleted');
            router.replace('/onboarding');
          }}
        />
      </Card>

      <SectionHeader title="About" />
      <Card>
        <Row icon="information-outline" label={`${APP_NAME} ${ENV.appVersion}`} detail={ENV.scanMode === 'mock' ? 'Demo scanner (no AI calls)' : `Live scanner · ${ENV.scanEndpoint}`} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
});
