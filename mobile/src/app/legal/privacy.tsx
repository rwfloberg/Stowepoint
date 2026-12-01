/** In-app privacy policy. Source of truth: docs/privacy/privacy-policy.md (keep in sync). */
import { StyleSheet, Text, View } from 'react-native';
import { Screen } from '../../components/Screen';
import { StripeHeader } from '../../components/StripeHeader';
import { APP_NAME, BRAND } from '../../config/brand';
import { useTheme } from '../../theme/ThemeProvider';
import { space } from '../../theme/tokens';
import { type } from '../../theme/typography';

const SECTIONS: [string, string][] = [
  ['What stays on your phone', `Your places, zones, items, shopping list and scan history are stored only on this device. ${APP_NAME} has no account in this version, and we do not upload your inventory.`],
  [
    'What happens when you scan',
    `Only if you turn on AI scanning: the photo is resized and re-encoded on your phone (removing location and other metadata), then sent over an encrypted connection to our server. Our server sends it to ${BRAND.aiProviderName} (${BRAND.aiModelFamily}) to identify the items, and returns the list to your phone. We do not store the photo on our servers. We keep a scan record (an anonymous device ID, time, item count and processing cost) to enforce scan limits and prevent abuse.`,
  ],
  ['Third-party AI', `${BRAND.aiProviderName} processes scan photos under its commercial API terms, which do not permit use of API inputs to train its models by default. You can turn AI scanning off at any time in Settings; manual entry, search and shopping mode keep working.`],
  ['No tracking or ads', `${APP_NAME} contains no advertising, no third-party analytics and no tracking across apps or websites.`],
  ['Your control', 'Export everything as CSV or JSON for free at any time. “Delete all data” in Settings permanently removes everything stored on this device.'],
  ['Contact', `Questions: ${BRAND.privacyContactEmail}`],
];

export default function Privacy() {
  const { c } = useTheme();
  return (
    <Screen header={<StripeHeader back kicker={APP_NAME} title="Privacy policy" subtitle="Plain English. Last updated December 2026." />}>
      {SECTIONS.map(([h, body]) => (
        <View key={h} style={styles.section}>
          <Text style={[type.h2, { color: c.text }]}>{h}</Text>
          <Text style={[type.body, { color: c.textMuted }]}>{body}</Text>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.xs },
});
