import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Redirect, router, Tabs } from 'expo-router';
import { Pressable, StyleSheet, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '../../state/DataProvider';
import { haptics } from '../../state/platform';
import { SETTINGS } from '../../state/settings';
import { useTheme } from '../../theme/ThemeProvider';
import { palette } from '../../theme/tokens';
import { fonts } from '../../theme/typography';

/** Height of the tab bar above the home-indicator inset. */
const TAB_BAR_HEIGHT = 68;

function ScanTabButton() {
  return (
    <View style={styles.scanSlot} pointerEvents="box-none">
      <Pressable
        testID="scan-tab"
        accessibilityRole="button"
        accessibilityLabel="Scan a space"
        onPress={() => {
          haptics.shutter();
          router.push('/scan/capture');
        }}
        style={({ pressed }) => [styles.scanBtn, pressed && { transform: [{ scale: 0.94 }] }]}
      >
        <MaterialCommunityIcons name="camera-iris" size={30} color={palette.white} />
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const onboarding = useQuery((r) => r.getSetting<boolean>(SETTINGS.onboardingDone, false), []);

  if (onboarding.loading) return null;
  if (!onboarding.data) return <Redirect href="/onboarding" />;

  const icon = (name: React.ComponentProps<typeof MaterialCommunityIcons>['name']) =>
    function TabBarIcon({ color }: { color: ColorValue }) {
      return <MaterialCommunityIcons name={name} size={24} color={typeof color === 'string' ? color : c.textMuted} />;
    };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.textMuted,
        tabBarLabelStyle: { fontFamily: fonts.uiSemi, fontSize: 11 },
        tabBarStyle: {
          backgroundColor: c.tabBar,
          borderTopColor: c.border,
          // Size the bar ourselves: the default height doesn't allow for paddingTop,
          // which pushed the labels under the iPhone home indicator.
          height: TAB_BAR_HEIGHT + insets.bottom,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('compass-outline') }} />
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: icon('magnify') }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan', tabBarButton: () => <ScanTabButton /> }} />
      <Tabs.Screen name="shop" options={{ title: 'Shop', tabBarIcon: icon('cart-check') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('tune-variant') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  scanSlot: { flex: 1, alignItems: 'center' },
  scanBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginTop: -24,
    backgroundColor: palette.orange,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: palette.navy,
    shadowColor: palette.orange,
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
});
