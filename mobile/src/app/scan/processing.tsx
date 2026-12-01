import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { RacingStripe } from '../../components/StripeHeader';
import { processScan, type ProcessOutcome } from '../../scan/queue';
import { describeScanError } from '../../scan/scanClient';
import { queueDeps } from '../../scan/service';
import { useMutate, useQuery, useRepo } from '../../state/DataProvider';
import { haptics } from '../../state/platform';
import { palette, radius, space } from '../../theme/tokens';
import { fonts } from '../../theme/typography';

const STEPS = ['Reading labels', 'Counting cans', 'Checking part numbers', 'Comparing to last scan'];

export default function Processing() {
  const insets = useSafeAreaInsets();
  const { scanId } = useLocalSearchParams<{ scanId: string }>();
  const repo = useRepo();
  const mutate = useMutate();
  const scan = useQuery((r) => r.getScan(scanId), [scanId]);
  const [outcome, setOutcome] = useState<Exclude<ProcessOutcome, { status: 'review' }> | null>(null);
  const [step, setStep] = useState(0);
  const [sweep] = useState(() => new Animated.Value(0));
  const started = useRef(false);

  useEffect(() => {
    const loop = Animated.loop(Animated.timing(sweep, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    loop.start();
    const t = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 1100);
    return () => {
      loop.stop();
      clearInterval(t);
    };
  }, [sweep]);

  const run = async () => {
    setOutcome(null);
    const result = await mutate(() => processScan(queueDeps(repo), scanId));
    if (result.status === 'review') {
      haptics.success();
      router.replace(`/scan/review/${scanId}`);
    } else {
      if (result.code === 'quota_exceeded') haptics.warning();
      setOutcome(result);
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const photo = scan.data?.photoUri;
  const translateY = sweep.interpolate({ inputRange: [0, 1], outputRange: [0, 320] });

  return (
    <View style={[styles.root, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]}>
      <Text style={styles.kicker}>{outcome ? (outcome.status === 'queued' ? 'Saved for later' : 'Scan stopped') : 'AI scan in progress'}</Text>
      <Text style={styles.title}>{outcome ? (outcome.status === 'queued' ? 'Queued' : 'Hmm.') : `${STEPS[step]}…`}</Text>
      <RacingStripe width={120} style={{ marginTop: space.sm }} />

      <View style={styles.frame}>
        {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
        <View style={[StyleSheet.absoluteFill, styles.tint]} />
        {!outcome ? <Animated.View style={[styles.scanLine, { transform: [{ translateY }] }]} /> : null}
        {outcome ? (
          <View style={styles.center}>
            <MaterialCommunityIcons
              name={outcome.status === 'queued' ? 'cloud-clock-outline' : outcome.code === 'quota_exceeded' ? 'crown-outline' : 'image-broken-variant'}
              size={48}
              color={palette.orange}
            />
          </View>
        ) : null}
      </View>

      {outcome ? (
        <View style={styles.result}>
          <Text style={styles.message}>{describeScanError(outcome.code)}</Text>
          {outcome.code === 'quota_exceeded' ? (
            <Button label="See Pro" icon="crown-outline" onPress={() => router.replace('/paywall')} />
          ) : outcome.status === 'failed' ? (
            <>
              <Button label="Try again" icon="refresh" onPress={async () => {
                await mutate((r) => r.updateScan(scanId, { status: 'queued', nextAttemptAt: null }));
                void run();
              }} />
              <Button
                label="Add items by hand"
                variant="ghost"
                onDark
                onPress={() => scan.data && router.replace({ pathname: '/item/new', params: { zoneId: scan.data.zoneId } })}
              />
            </>
          ) : (
            <Button label="View queue" icon="clipboard-list-outline" onPress={() => router.replace('/scan/queue')} />
          )}
          <Button label="Done" variant="ghost" onDark onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
      ) : (
        <Text style={styles.message}>Usually 10–30 seconds. You can leave this screen; we’ll finish in the background.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.navyDeep, paddingHorizontal: space.lg },
  kicker: { fontFamily: fonts.uiSemi, fontSize: 12, letterSpacing: 1.5, color: palette.orange, textTransform: 'uppercase' },
  title: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42, color: palette.white, textTransform: 'uppercase', marginTop: space.xs },
  frame: { height: 340, marginTop: space.xl, borderRadius: radius.sheet, overflow: 'hidden', backgroundColor: '#020B18', borderWidth: 2, borderColor: 'rgba(255,90,31,0.5)' },
  tint: { backgroundColor: 'rgba(6,20,42,0.45)' },
  scanLine: { position: 'absolute', left: 0, right: 0, height: 4, backgroundColor: palette.orange, shadowColor: palette.orange, shadowOpacity: 0.9, shadowRadius: 12, elevation: 6 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  result: { gap: space.sm, marginTop: space.lg },
  message: { color: palette.steelLight, fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, marginTop: space.lg, textAlign: 'center' },
});
