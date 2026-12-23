import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export type Buzz = 'light' | 'medium' | 'heavy' | 'success' | 'error';

const { AndroidHaptics, ImpactFeedbackStyle, NotificationFeedbackType } = Haptics;

/** Short, crisp taps from the phone's own set. They follow the vibration setting of the phone. */
const ANDROID: Record<Buzz, Haptics.AndroidHaptics> = {
  light: AndroidHaptics.Virtual_Key,
  medium: AndroidHaptics.Context_Click,
  heavy: AndroidHaptics.Long_Press,
  success: AndroidHaptics.Confirm,
  error: AndroidHaptics.Reject,
};

const IOS: Record<Buzz, () => Promise<void>> = {
  light: () => Haptics.impactAsync(ImpactFeedbackStyle.Light),
  medium: () => Haptics.impactAsync(ImpactFeedbackStyle.Medium),
  heavy: () => Haptics.impactAsync(ImpactFeedbackStyle.Heavy),
  success: () => Haptics.notificationAsync(NotificationFeedbackType.Success),
  error: () => Haptics.notificationAsync(NotificationFeedbackType.Error),
};

export function buzz(kind: Buzz): void {
  if (Platform.OS === 'ios') {
    IOS[kind]().catch(() => {});
    return;
  }
  Haptics.performAndroidHapticsAsync(ANDROID[kind])
    // Before Android 11 there is no "confirm" and no "reject".
    .catch(() => Haptics.performAndroidHapticsAsync(AndroidHaptics.Long_Press))
    .catch(() => {});
}
