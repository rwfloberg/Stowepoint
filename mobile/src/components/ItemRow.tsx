import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { daysUntil, formatQuantity } from '../domain/format';
import type { Item, ItemWithPlace } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import { type } from '../theme/typography';
import { ConfidenceBadge, Pill } from './bits';
import { QuantityStepper } from './QuantityStepper';

interface Props {
  item: Item | ItemWithPlace;
  onPress?: () => void;
  onQuantity?: (q: number) => void;
  showPlace?: boolean;
}

function subtitle(item: Item): string {
  return [item.brand, item.sizeText, item.partNumber ? `#${item.partNumber}` : null].filter(Boolean).join(' · ');
}

export function ItemRow({ item, onPress, onQuantity, showPlace }: Props) {
  const { c } = useTheme();
  const expiresIn = daysUntil(item.expiryDate);
  const place = showPlace && 'locationName' in item ? `${item.locationName} › ${item.zoneName}` : null;
  const sub = subtitle(item);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${formatQuantity(item.quantity, item.unit)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: c.surface, borderColor: c.border }, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.main}>
        <Text style={[type.title, { color: c.text }]} numberOfLines={1}>
          {item.name}
        </Text>
        {sub ? (
          <Text style={[type.caption, { color: c.textMuted }]} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
        {place ? (
          <View style={styles.place}>
            <MaterialCommunityIcons name="map-marker-outline" size={13} color={c.accent} />
            <Text style={[type.caption, { color: c.textMuted }]} numberOfLines={1}>
              {place}
            </Text>
          </View>
        ) : null}
        <View style={styles.badges}>
          <ConfidenceBadge confidence={item.confidence} />
          {item.fillLevel === 'low' ? <Pill label="Running low" tone="warn" /> : null}
          {expiresIn !== null && expiresIn <= 60 ? (
            <Pill label={expiresIn < 0 ? 'Expired' : `Expires in ${expiresIn}d`} tone={expiresIn < 14 ? 'danger' : 'warn'} icon="calendar-alert" />
          ) : null}
        </View>
      </View>
      {onQuantity ? (
        <QuantityStepper value={item.quantity} onChange={onQuantity} label={item.name} />
      ) : (
        <Text style={[type.h2, { color: item.quantity === 0 ? c.danger : c.text }]}>{formatQuantity(item.quantity, item.unit)}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.sm,
    paddingLeft: space.md,
    borderWidth: 1,
    borderRadius: radius.card,
  },
  main: { flex: 1, gap: 2 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
});
