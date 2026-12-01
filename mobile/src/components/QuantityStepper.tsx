import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { haptics } from '../state/platform';
import { useTheme } from '../theme/ThemeProvider';
import { radius } from '../theme/tokens';
import { fonts } from '../theme/typography';

interface Props {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  label?: string;
  size?: 'sm' | 'lg';
}

export function QuantityStepper({ value, onChange, min = 0, label = 'quantity', size = 'sm' }: Props) {
  const { c } = useTheme();
  const dim = size === 'lg' ? 48 : 36;
  const step = (delta: number) => {
    const next = Math.max(min, Math.round((value + delta) * 100) / 100);
    if (next !== value) {
      haptics.tick();
      onChange(next);
    }
  };
  const display = Number.isInteger(value) ? String(value) : value.toFixed(1);

  return (
    <View style={[styles.wrap, { borderColor: c.border, backgroundColor: c.surfaceAlt }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${label}`}
        hitSlop={6}
        onPress={() => step(-1)}
        style={[styles.btn, { width: dim, height: dim }]}
      >
        <MaterialCommunityIcons name="minus" size={18} color={value <= min ? c.textMuted : c.text} />
      </Pressable>
      <Text
        accessibilityLabel={`${label} ${display}`}
        style={[styles.value, { color: value === 0 ? c.danger : c.text, fontSize: size === 'lg' ? 28 : 20, minWidth: size === 'lg' ? 48 : 30 }]}
      >
        {display}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Increase ${label}`}
        hitSlop={6}
        onPress={() => step(1)}
        style={[styles.btn, { width: dim, height: dim }]}
      >
        <MaterialCommunityIcons name="plus" size={18} color={c.accent} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.pill },
  btn: { alignItems: 'center', justifyContent: 'center' },
  value: { fontFamily: fonts.display, textAlign: 'center' },
});
