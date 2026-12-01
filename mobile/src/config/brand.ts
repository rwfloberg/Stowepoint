/**
 * Single source of truth for product branding: values live in brand.json so
 * app.config.ts (plain Node) and the app read the same file.
 * Renaming the app = edit brand.json (and the store listing). Nothing else.
 *
 * TODO before the first EAS build:
 *  - bundleId: use a reverse-DNS domain you own (e.g. com.yourcompany.inventory).
 *    It cannot change after publishing, so keep it name-neutral.
 *  - privacyContactEmail: a real inbox.
 */
import brand from './brand.json';

export const BRAND = brand;
export const APP_NAME: string = brand.appName;
