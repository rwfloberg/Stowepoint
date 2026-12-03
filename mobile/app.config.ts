import type { ConfigContext, ExpoConfig } from 'expo/config';
// Plain JSON so the Expo config loader (Node) can read it.
import BRAND from './src/config/brand.json';

const NAVY = '#0B1F3A';

/**
 * Extends app.json, which holds only what EAS CLI writes there (`owner`,
 * `extra.eas.projectId` from `eas init`). Everything else lives here.
 * Keep `...config` first so those linked values survive.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: BRAND.appName,
  slug: BRAND.slug,
  scheme: BRAND.scheme,
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  backgroundColor: NAVY,
  ios: {
    supportsTablet: false,
    bundleIdentifier: BRAND.bundleId,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: BRAND.bundleId,
    adaptiveIcon: { backgroundColor: NAVY, foregroundImage: './assets/adaptive-icon.png' },
  },
  web: {
    favicon: './assets/favicon.png',
    bundler: 'metro',
    output: 'single',
  },
  plugins: [
    'expo-router',
    'expo-sqlite',
    'expo-font',
    [
      'expo-camera',
      {
        cameraPermission: `${BRAND.appName} uses the camera to photograph fridges, lockers and toolboxes so it can list what's inside.`,
        microphonePermission: false,
        recordAudioAndroid: false,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: `${BRAND.appName} lets you pick an existing photo of a storage space to catalog its contents.`,
        cameraPermission: `${BRAND.appName} uses the camera to photograph storage spaces.`,
        microphonePermission: false,
      },
    ],
    ['expo-splash-screen', { backgroundColor: NAVY, image: './assets/splash-icon.png', imageWidth: 180 }],
  ],
});
