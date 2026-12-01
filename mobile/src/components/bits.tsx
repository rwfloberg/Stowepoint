/** Small presentational pieces: section headers, pills, badges, empty states, fields. */
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { palette, radius, space } from '../theme/tokens';
import { fonts, type } from '../theme/typography';
import type { IconName } from './icons';

export function SectionHeader({ title, count, right }: { title: string; count?: number; right?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionLeft}>
        <View style={[styles.sectionTick, { backgroundColor: c.accent }]} />
        <Text style={[type.micro, { color: c.textMuted }]}>{title}</Text>
        {count !== undefined ? <Text style={[type.micro, { color: c.accent }]}>{count}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export type Tone = 'neutral' | 'good' | 'warn' | 'danger' | 'accent';

export function Pill({ label, tone = 'neutral', icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const { c } = useTheme();
  const color = { neutral: c.textMuted, good: c.success, warn: c.warn, danger: c.danger, accent: c.accent }[tone];
  return (
    <View style={[styles.pill, { borderColor: color }]}>
      {icon ? <MaterialCommunityIcons name={icon} size={12} color={color} /> : null}
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

/** Shown only when AI confidence is low — high confidence shows nothing. */
export function ConfidenceBadge({ confidence }: { confidence: number | null }) {
  if (confidence === null || confidence >= 0.75) return null;
  return confidence >= 0.5 ? <Pill label="Check" tone="warn" icon="eye-check-outline" /> : <Pill label="Unsure" tone="danger" icon="help-circle-outline" />;
}

export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: c.surfaceAlt }]}>
        <MaterialCommunityIcons name={icon} size={36} color={c.accent} />
      </View>
      <Text style={[type.h2, { color: c.text, textAlign: 'center' }]}>{title}</Text>
      <Text style={[type.body, { color: c.textMuted, textAlign: 'center' }]}>{body}</Text>
      {action}
    </View>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[type.micro, { color: c.textMuted }]}>{label}</Text>
      <TextInput
        placeholderTextColor={c.textMuted}
        {...props}
        style={[
          styles.input,
          { color: c.text, backgroundColor: c.surface, borderColor: c.border },
          props.multiline && styles.multiline,
          props.style,
        ]}
      />
    </View>
  );
}

export function SearchBar(props: TextInputProps) {
  const { c } = useTheme();
  return (
    <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
      <MaterialCommunityIcons name="magnify" size={22} color={c.accent} />
      <TextInput
        placeholderTextColor={c.textMuted}
        returnKeyType="search"
        autoCorrect={false}
        {...props}
        style={[styles.searchInput, { color: c.text }]}
      />
    </View>
  );
}

export function StatBlock({ value, label, light }: { value: string | number; label: string; light?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: light ? palette.white : c.text }]}>{value}</Text>
      <Text style={[type.micro, { color: light ? palette.steelLight : c.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xs },
  sectionLeft: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  sectionTick: { width: 14, height: 4, transform: [{ skewX: '-12deg' }] },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  pillText: { fontFamily: fonts.uiSemi, fontSize: 11, letterSpacing: 0.3 },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.lg },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  field: { gap: 6 },
  input: {
    borderWidth: 1.5,
    borderRadius: radius.chip + 2,
    paddingHorizontal: space.sm,
    paddingVertical: 12,
    fontFamily: fonts.ui,
    fontSize: 16,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    borderWidth: 1.5,
    borderRadius: radius.card,
    paddingHorizontal: space.sm,
    minHeight: 52,
  },
  searchInput: { flex: 1, fontFamily: fonts.uiMedium, fontSize: 16, paddingVertical: 12 },
  stat: { gap: 2 },
  statValue: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32 },
});
