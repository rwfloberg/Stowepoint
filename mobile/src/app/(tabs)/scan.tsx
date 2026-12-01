import { Redirect } from 'expo-router';

/** Placeholder route for the centre tab; the tab button itself opens the scanner. */
export default function ScanTab() {
  return <Redirect href="/scan/capture" />;
}
