/** Bundled sample photo so the scan flow can be demoed without a camera (simulator, web, first run). */
import { Asset } from 'expo-asset';

export async function loadSampleImage(): Promise<{ uri: string; width: number; height: number }> {
  const asset = Asset.fromModule(require('../../assets/images/sample-fridge.jpg'));
  await asset.downloadAsync();
  return { uri: asset.localUri ?? asset.uri, width: asset.width ?? 1200, height: asset.height ?? 1600 };
}
