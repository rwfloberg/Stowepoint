/**
 * App-wide snackbar with an optional Undo action (about 6 s). One at a time;
 * a new message replaces the old one.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette, motion, radius, space } from '../theme/tokens';
import { fonts } from '../theme/typography';

interface Snack {
  id: number;
  message: string;
  undo?: () => Promise<void> | void;
}

interface UndoContextValue {
  show: (message: string, undo?: Snack['undo']) => void;
}

const UndoContext = createContext<UndoContextValue>({ show: () => undefined });

export function UndoProvider({ children }: { children: ReactNode }) {
  const [snack, setSnack] = useState<Snack | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const hide = useCallback(() => {
    Animated.timing(opacity, { toValue: 0, duration: motion.transition, useNativeDriver: true }).start(() => setSnack(null));
  }, [opacity]);

  const show = useCallback(
    (message: string, undo?: Snack['undo']) => {
      if (timer.current) clearTimeout(timer.current);
      setSnack({ id: Date.now(), message, undo });
      Animated.timing(opacity, { toValue: 1, duration: motion.transition, useNativeDriver: true }).start();
      timer.current = setTimeout(hide, motion.undoMs);
    },
    [hide, opacity],
  );

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <UndoContext.Provider value={{ show }}>
      {children}
      {snack && (
        <Animated.View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + 92, opacity }]}>
          <View style={styles.snack} accessibilityLiveRegion="polite">
            <View style={styles.stripe} />
            <Text style={styles.message} numberOfLines={2}>
              {snack.message}
            </Text>
            {snack.undo && (
              <Pressable
                accessibilityRole="button"
                hitSlop={12}
                onPress={async () => {
                  const fn = snack.undo;
                  hide();
                  await fn?.();
                }}
              >
                <Text style={styles.undo}>UNDO</Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
      )}
    </UndoContext.Provider>
  );
}

export function useUndo(): UndoContextValue {
  return useContext(UndoContext);
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: space.md, right: space.md, alignItems: 'center' },
  snack: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: palette.navy,
    borderRadius: radius.card,
    paddingVertical: space.sm,
    paddingRight: space.md,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  stripe: { width: 6, alignSelf: 'stretch', backgroundColor: palette.orange, marginRight: space.xs },
  message: { flex: 1, color: palette.white, fontFamily: fonts.uiMedium, fontSize: 14 },
  undo: { color: palette.orange, fontFamily: fonts.display, fontSize: 18, letterSpacing: 1 },
});
