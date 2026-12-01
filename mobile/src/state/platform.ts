/** Small cross-platform helpers (RN Alert has no buttons on web). */
import * as Haptics from 'expo-haptics';
import { Alert, Platform } from 'react-native';

export function confirm(title: string, message: string, confirmLabel = 'Delete'): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export function notify(title: string, message: string): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

const isNative = Platform.OS === 'ios' || Platform.OS === 'android';

export const haptics = {
  tick: () => isNative && void Haptics.selectionAsync(),
  shutter: () => isNative && void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  success: () => isNative && void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  warning: () => isNative && void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
};
