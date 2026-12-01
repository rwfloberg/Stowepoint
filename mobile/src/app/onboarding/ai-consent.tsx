/**
 * App Store guideline 5.1.2(i): disclose third-party AI processing and get
 * explicit permission BEFORE any photo leaves the device. Declining keeps
 * manual entry, search and shopping mode fully usable.
 */
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Footer } from '../../components/Footer';
import type { IconName } from '../../components/icons';
import { Screen } from '../../components/Screen';
import { StripeHeader } from '../../components/StripeHeader';
import { BRAND } from '../../config/brand';
import { seedDemo } from '../../db/seed';
import { useMutate } from '../../state/DataProvider';
import { SETTINGS, type ConsentState } from '../../state/settings';
import { useTheme } from '../../theme/ThemeProvider';
import { space } from '../../theme/tokens';
import { type } from '../../theme/typography';

const POINTS: { icon: IconName; text: string }[] = [
  { icon: 'image-filter-center-focus', text: 'When you scan, the photo is resized and stripped of location data on your phone.' },
  { icon: 'cloud-upload-outline', text: `It’s sent to our server, which asks ${BRAND.aiProviderName}’s ${BRAND.aiModelFamily} AI to list the items it sees.` },
  { icon: 'delete-clock-outline', text: 'We don’t keep your photo after the scan. Your inventory stays on your phone.' },
  { icon: 'account-check-outline', text: 'You review every result before anything is saved.' },
];

export default function AiConsent() {
  const { c } = useTheme();
  const mutate = useMutate();
  const { demo, from } = useLocalSearchParams<{ demo?: string; from?: string }>();
  const [busy, setBusy] = useState<ConsentState | null>(null);

  const finish = async (consent: ConsentState) => {
    setBusy(consent);
    await mutate(async (repo) => {
      await repo.setSetting(SETTINGS.aiConsent, consent);
      if (demo === '1' && (await repo.stats()).locations === 0) await seedDemo(repo);
      await repo.setSetting(SETTINGS.onboardingDone, true);
    });
    if (from === 'scan' || from === 'settings') router.back();
    else router.replace('/');
  };

  return (
    <Screen
      header={<StripeHeader back kicker="Before your first scan" title="Your photos, your call" />}
      footer={
        <Footer>
          <Button testID="consent-allow" label="Allow AI scanning" icon="check-bold" loading={busy === 'granted'} onPress={() => finish('granted')} />
          <Button testID="consent-decline" label="Not now" variant="ghost" loading={busy === 'declined'} onPress={() => finish('declined')} />
        </Footer>
      }
    >
      <Text style={[type.body, { color: c.textMuted }]}>
        Photo scanning uses a third-party AI service. Here is exactly what happens:
      </Text>
      <Card>
        <View style={styles.points}>
          {POINTS.map((p) => (
            <View key={p.icon} style={styles.point}>
              <MaterialCommunityIcons name={p.icon} size={22} color={c.accent} />
              <Text style={[type.body, { color: c.text, flex: 1 }]}>{p.text}</Text>
            </View>
          ))}
        </View>
      </Card>
      <Text style={[type.caption, { color: c.textMuted }]}>
        If you choose “Not now”, you can still add items by hand, search and use shopping mode. You can change this anytime in
        Settings.{' '}
        <Text style={{ color: c.accent }} onPress={() => router.push('/legal/privacy')}>
          Read the privacy policy.
        </Text>
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  points: { gap: space.md },
  point: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
});
