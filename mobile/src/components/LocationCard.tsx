import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { stalenessLabel } from '../domain/format';
import type { LocationSummary } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { palette, space } from '../theme/tokens';
import { fonts, type } from '../theme/typography';
import { Pill } from './bits';
import { Card } from './Card';
import { KIND_ICON, KIND_LABEL } from './icons';

export function LocationCard({ location, onPress }: { location: LocationSummary; onPress: () => void }) {
  const { c } = useTheme();
  const stale = stalenessLabel(location.lastScannedAt);
  return (
    <Card onPress={onPress} accentEdge accessibilityLabel={`${location.name}, ${location.itemCount} items`}>
      <View style={styles.top}>
        <View style={[styles.iconWrap, { backgroundColor: palette.navy }]}>
          <MaterialCommunityIcons name={KIND_ICON[location.kind]} size={26} color={palette.orange} />
        </View>
        <View style={styles.titleCol}>
          <Text style={[type.micro, { color: c.textMuted }]}>{KIND_LABEL[location.kind]}</Text>
          <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
            {location.name}
          </Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={26} color={c.textMuted} />
      </View>
      <View style={styles.bottom}>
        <View style={styles.stats}>
          <Text style={[styles.big, { color: c.text }]}>{location.itemCount}</Text>
          <Text style={[type.caption, { color: c.textMuted }]}>items</Text>
          <Text style={[styles.dot, { color: c.border }]}>/</Text>
          <Text style={[styles.big, { color: c.text }]}>{location.zoneCount}</Text>
          <Text style={[type.caption, { color: c.textMuted }]}>zones</Text>
        </View>
        <Pill label={stale.label} tone={stale.stale ? 'warn' : 'good'} icon={stale.stale ? 'clock-alert-outline' : 'check-circle-outline'} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  iconWrap: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-6deg' }] },
  titleCol: { flex: 1 },
  name: { fontFamily: fonts.display, fontSize: 26, lineHeight: 28, textTransform: 'uppercase' },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm, flexWrap: 'wrap', gap: space.xs },
  stats: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  big: { fontFamily: fonts.display, fontSize: 22 },
  dot: { fontFamily: fonts.display, fontSize: 20, marginHorizontal: 4 },
});
