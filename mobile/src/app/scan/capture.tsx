import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { ChipRow } from '../../components/Chip';
import { KIND_ICON, MODE_ICON, MODE_LABEL } from '../../components/icons';
import { RacingStripe } from '../../components/StripeHeader';
import { SCAN_MODES } from '../../contract/scan';
import type { ScanMode } from '../../domain/types';
import { prepareImage } from '../../scan/prepareImage';
import { loadSampleImage } from '../../scan/sampleImage';
import { enqueueScan } from '../../scan/service';
import { useMutate, useQuery } from '../../state/DataProvider';
import { haptics, notify } from '../../state/platform';
import { SETTINGS, type ConsentState } from '../../state/settings';
import { palette, radius, space } from '../../theme/tokens';
import { fonts, type } from '../../theme/typography';

const isNative = Platform.OS === 'ios' || Platform.OS === 'android';

/** Corner brackets drawn over the viewfinder. */
function Brackets() {
  const corner = (pos: object, rot: string) => (
    <View style={[styles.corner, pos, { transform: [{ rotate: rot }] }]}>
      <View style={styles.cornerH} />
      <View style={styles.cornerV} />
    </View>
  );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {corner({ top: 16, left: 16 }, '0deg')}
      {corner({ top: 16, right: 16 }, '90deg')}
      {corner({ bottom: 16, right: 16 }, '180deg')}
      {corner({ bottom: 16, left: 16 }, '270deg')}
    </View>
  );
}

export default function Capture() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ zoneId?: string }>();
  const mutate = useMutate();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [zoneId, setZoneId] = useState<string | null>(params.zoneId ?? null);
  const [mode, setMode] = useState<ScanMode | null>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(!params.zoneId);

  const consent = useQuery((r) => r.getSetting<ConsentState>(SETTINGS.aiConsent, 'unset'), []);
  const places = useQuery(async (r) => {
    const locs = await r.listLocationSummaries();
    return Promise.all(locs.map(async (l) => ({ location: l, zones: await r.listZoneSummaries(l.id) })));
  }, []);

  const allZones = useMemo(() => (places.data ?? []).flatMap((p) => p.zones.map((z) => ({ zone: z, location: p.location }))), [places.data]);
  const selected = allZones.find((z) => z.zone.id === zoneId) ?? null;
  const activeMode: ScanMode | null = mode ?? selected?.zone.defaultMode ?? null;

  const submit = async (source: { uri: string; width: number; height: number }) => {
    if (!selected || !activeMode) return;
    setBusy(true);
    try {
      const image = await prepareImage(source.uri, source.width, source.height);
      const scan = await mutate((r) => enqueueScan(r, { zoneId: selected.zone.id, mode: activeMode, image }));
      router.replace({ pathname: '/scan/processing', params: { scanId: scan.id } });
    } catch (e) {
      setBusy(false);
      notify('Couldn’t use that photo', e instanceof Error ? e.message : String(e));
    }
  };

  const shoot = async () => {
    haptics.shutter();
    const photo = await camera.current?.takePictureAsync({ quality: 0.9, shutterSound: false });
    if (photo) await submit(photo);
  };

  const fromLibrary = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    const asset = res.canceled ? null : res.assets[0];
    if (asset) await submit({ uri: asset.uri, width: asset.width, height: asset.height });
  };

  const fromSample = async () => submit(await loadSampleImage());

  const needsConsent = consent.data !== undefined && consent.data !== 'granted';
  const showCamera = isNative && permission?.granted && !picking && !needsConsent;

  return (
    <View style={styles.root}>
      <View style={[styles.top, { paddingTop: insets.top + space.xs }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <MaterialCommunityIcons name="close" size={28} color={palette.white} />
        </Pressable>
        <Text style={styles.title}>Scan</Text>
        <View style={{ width: 28 }} />
      </View>

      <Pressable accessibilityRole="button" onPress={() => setPicking((p) => !p)} style={styles.zonePicker}>
        <MaterialCommunityIcons name={selected ? KIND_ICON[selected.location.kind] : 'map-marker-question-outline'} size={20} color={palette.orange} />
        <Text style={styles.zoneText} numberOfLines={1}>
          {selected ? `${selected.location.name} › ${selected.zone.name}` : 'Choose what you’re scanning'}
        </Text>
        <MaterialCommunityIcons name={picking ? 'chevron-up' : 'chevron-down'} size={22} color={palette.steelLight} />
      </Pressable>

      {picking ? (
        <ScrollView style={styles.flex} contentContainerStyle={styles.pickList}>
          {(places.data ?? []).length === 0 && !places.loading ? (
            <View style={styles.center}>
              <Text style={styles.muted}>Add a place first, then scan its zones.</Text>
              <Button label="Add a place" icon="plus" onPress={() => router.replace('/location/new')} />
            </View>
          ) : null}
          {(places.data ?? []).map(({ location, zones }) => (
            <View key={location.id} style={{ gap: space.xs }}>
              <Text style={styles.groupLabel}>{location.name}</Text>
              {zones.map((z) => (
                <Pressable
                  key={z.id}
                  accessibilityRole="button"
                  onPress={() => {
                    setZoneId(z.id);
                    setMode(z.defaultMode);
                    setPicking(false);
                  }}
                  style={[styles.zoneOption, z.id === zoneId && styles.zoneOptionOn]}
                >
                  <MaterialCommunityIcons name={MODE_ICON[z.defaultMode]} size={20} color={palette.orange} />
                  <Text style={styles.zoneOptionText}>{z.name}</Text>
                  <Text style={styles.muted}>{z.itemCount}</Text>
                </Pressable>
              ))}
            </View>
          ))}
        </ScrollView>
      ) : (
        <>
          <View style={styles.modes}>
            <ChipRow options={SCAN_MODES.map((m) => ({ value: m, label: MODE_LABEL[m], icon: MODE_ICON[m] }))} value={activeMode} onChange={setMode} />
          </View>

          <View style={styles.viewfinder}>
            {showCamera ? (
              <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" />
            ) : (
              <View style={[StyleSheet.absoluteFill, styles.placeholder]}>
                {needsConsent ? (
                  <View style={styles.center}>
                    <MaterialCommunityIcons name="shield-lock-outline" size={40} color={palette.orange} />
                    <Text style={styles.placeholderTitle}>AI scanning is off</Text>
                    <Text style={styles.muted}>Photos are only sent for recognition with your permission.</Text>
                    <Button
                      label="Review & allow"
                      compact
                      onPress={() => router.push({ pathname: '/onboarding/ai-consent', params: { from: 'scan' } })}
                    />
                  </View>
                ) : isNative && !permission?.granted ? (
                  <View style={styles.center}>
                    <MaterialCommunityIcons name="camera-off-outline" size={40} color={palette.orange} />
                    <Text style={styles.placeholderTitle}>Camera access needed</Text>
                    <Button label="Allow camera" compact onPress={() => void requestPermission()} />
                  </View>
                ) : (
                  <View style={styles.center}>
                    <MaterialCommunityIcons name="image-filter-center-focus-weak" size={44} color={palette.orange} />
                    <Text style={styles.placeholderTitle}>Fit the whole shelf in frame</Text>
                    <Text style={styles.muted}>Pick a photo, or try the sample fridge.</Text>
                  </View>
                )}
              </View>
            )}
            <Brackets />
            {busy ? (
              <View style={[StyleSheet.absoluteFill, styles.busy]}>
                <ActivityIndicator color={palette.orange} size="large" />
                <Text style={styles.placeholderTitle}>Preparing photo…</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.tip}>Tip: open the door wide, use light, one shelf or locker per photo.</Text>

          <View style={[styles.controls, { paddingBottom: insets.bottom + space.md }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Choose from library" disabled={busy || needsConsent || !selected} onPress={fromLibrary} style={styles.sideBtn}>
              <MaterialCommunityIcons name="image-multiple-outline" size={26} color={palette.white} />
              <Text style={styles.sideLabel}>Library</Text>
            </Pressable>
            <Pressable
              testID="shutter"
              accessibilityRole="button"
              accessibilityLabel="Take photo"
              disabled={busy || !showCamera || !selected}
              onPress={shoot}
              style={[styles.shutter, (!showCamera || !selected) && { opacity: 0.4 }]}
            >
              <View style={styles.shutterInner} />
            </Pressable>
            <Pressable testID="sample-photo" accessibilityRole="button" accessibilityLabel="Use sample photo" disabled={busy || needsConsent || !selected} onPress={fromSample} style={styles.sideBtn}>
              <MaterialCommunityIcons name="fridge-outline" size={26} color={palette.white} />
              <Text style={styles.sideLabel}>Sample</Text>
            </Pressable>
          </View>
          <RacingStripe width={160} style={styles.footerStripe} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.navyDeep },
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md },
  title: { fontFamily: fonts.display, fontSize: 28, color: palette.white, textTransform: 'uppercase', letterSpacing: 1 },
  zonePicker: {
    marginHorizontal: space.md,
    marginTop: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.sm,
    paddingVertical: 12,
    borderRadius: radius.card,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  zoneText: { flex: 1, color: palette.white, fontFamily: fonts.uiSemi, fontSize: 15 },
  pickList: { padding: space.md, gap: space.lg },
  groupLabel: { ...type.micro, color: palette.steelLight },
  zoneOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.sm,
    borderRadius: radius.card,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  zoneOptionOn: { borderColor: palette.orange },
  zoneOptionText: { flex: 1, color: palette.white, fontFamily: fonts.uiMedium, fontSize: 16 },
  modes: { paddingHorizontal: space.md, paddingVertical: space.sm },
  viewfinder: { flex: 1, marginHorizontal: space.md, borderRadius: radius.sheet, overflow: 'hidden', backgroundColor: '#020B18' },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', gap: space.sm, padding: space.lg },
  placeholderTitle: { fontFamily: fonts.displayBold, fontSize: 22, color: palette.white, textTransform: 'uppercase', textAlign: 'center' },
  muted: { color: palette.steelLight, fontFamily: fonts.ui, fontSize: 14, textAlign: 'center' },
  busy: { backgroundColor: 'rgba(6,20,42,0.75)', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  corner: { position: 'absolute', width: 34, height: 34 },
  cornerH: { position: 'absolute', top: 0, left: 0, width: 34, height: 5, backgroundColor: palette.orange, borderRadius: 2 },
  cornerV: { position: 'absolute', top: 0, left: 0, width: 5, height: 34, backgroundColor: palette.orange, borderRadius: 2 },
  tip: { color: palette.steelLight, fontFamily: fonts.ui, fontSize: 12, textAlign: 'center', marginTop: space.xs, paddingHorizontal: space.lg },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingTop: space.md },
  sideBtn: { alignItems: 'center', gap: 4, width: 72 },
  sideLabel: { color: palette.steelLight, fontFamily: fonts.uiSemi, fontSize: 11 },
  shutter: { width: 82, height: 82, borderRadius: 41, borderWidth: 5, borderColor: palette.white, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 62, height: 62, borderRadius: 31, backgroundColor: palette.orange },
  footerStripe: { position: 'absolute', bottom: 8, left: space.md, opacity: 0.6 },
});
