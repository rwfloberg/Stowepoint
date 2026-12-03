/**
 * Single source of truth for product branding: values live in brand.json so
 * app.config.ts (plain Node) and the app read the same file.
 * Renaming the app = edit brand.json (and the store listing). Nothing else.
 *
 * bundleId is permanent once the app is in App Store Connect; never change it.
 *
 * TODO before external TestFlight testers or the App Store:
 *  - privacyContactEmail: a real inbox.
 */
import brand from './brand.json';

export const BRAND = brand;
export const APP_NAME: string = brand.appName;
