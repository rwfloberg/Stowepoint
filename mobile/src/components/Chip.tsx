import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import { fonts } from '../theme/typography';
import type { IconName } from './icons';

interface ChipProps {
  label: string;
  selected?: boolean;
  icon?: IconName;
  onPress?: () => void;
}

export function Chip({ label, selected, icon, onPress }: ChipProps) {
  const { c } = useTheme();
  const fg = selected ? '#FFFFFF' : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: selected ? c.navy : c.surface, borderColor: selected ? c.accent : c.border },
      ]}
    >
      {icon ? <MaterialCommunityIcons name={icon} size={16} color={selected ? c.accent : c.textMuted} /> : null}
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

interface ChipRowProps<T extends string> {
  options: { value: T; label: string; icon?: IconName }[];
  value: T | null;
  onChange: (v: T) => void;
  scroll?: boolean;
}

export function ChipRow<T extends string>({ options, value, onChange, scroll = true }: ChipRowProps<T>) {
  const chips = options.map((o) => (
    <Chip key={o.value} label={o.label} icon={o.icon} selected={o.value === value} onPress={() => onChange(o.value)} />
  ));
  if (!scroll) return <View style={styles.wrapRow}>{chips}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {chips}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.sm,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1.5,
  },
  label: { fontFamily: fonts.uiSemi, fontSize: 13 },
  row: { gap: space.xs, paddingVertical: 2 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
