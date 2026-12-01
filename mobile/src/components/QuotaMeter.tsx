import { StyleSheet, Text, View } from 'react-native';
import type { QuotaSnapshot } from '../state/settings';
import { useTheme } from '../theme/ThemeProvider';
import { palette, space, stripe } from '../theme/tokens';
import { type } from '../theme/typography';

/** Racing-stripe progress bar showing AI scans used vs allowance. */
export function QuotaMeter({ quota, demo }: { quota: QuotaSnapshot | null; demo: boolean }) {
  const { c } = useTheme();
  const used = quota?.used ?? 0;
  const limit = quota?.limit ?? (demo ? 100 : 5);
  const pct = Math.min(1, limit > 0 ? used / limit : 0);
  const left = Math.max(0, limit - used);

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={[type.h2, { color: c.text }]}>{left} scans left</Text>
        <Text style={[type.caption, { color: c.textMuted }]}>
          {used} / {limit} used
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: c.surfaceAlt }]}>
        <View style={[styles.fill, { width: `${Math.max(4, pct * 100)}%`, backgroundColor: pct > 0.8 ? c.danger : palette.orange }]} />
      </View>
      <Text style={[type.caption, { color: c.textMuted }]}>
        {demo
          ? 'Demo mode: scans use a built-in sample recognizer and are free.'
          : quota
            ? `Updated ${new Date(quota.updatedAt).toLocaleDateString()}`
            : 'Your allowance appears after your first scan.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  track: { height: 12, borderRadius: 2, overflow: 'hidden', transform: [{ skewX: `${stripe.skewDeg}deg` }] },
  fill: { height: '100%' },
});
