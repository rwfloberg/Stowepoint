# Testing on a real iPhone (Expo Go)

CI covers logic, SQL, the API and web rendering. These checks need a real phone. Run them before each TestFlight build.

**Setup:**

- Install **Expo Go** from the App Store.
- On your computer: `cd mobile && npm install && npx expo start`.
- Scan the QR code with the iPhone Camera.

## Checklist

1. **Fonts and layout.** Headings use the italic condensed font. Nothing is clipped under the notch or the home indicator. The tab bar's orange scan button sits above the bar.
2. **Onboarding.** Tap "Explore with demo data", then "Allow AI scanning". Home shows 3 places.
3. **Camera.** On the Scan tab, choose "Sea Ray › Galley fridge". The camera permission prompt names the app's purpose, and a live preview appears.
4. **Capture.** Take a photo of a real fridge. In demo mode the results are sample items. Check the processing screen animates, then the review screen appears.
5. **Haptics.** You feel a tick on each quantity stepper tap, a thump on the shutter, and a success buzz after saving a scan.
6. **Offline queue.** Switch to Airplane mode with `EXPO_PUBLIC_SCAN_MODE=remote` set. Take a scan: it shows "Queued". Turn the network back on and reopen the app; the scan moves to "Ready to review".
7. **Undo.** Save a scan, tap Undo on the snackbar, and confirm the zone is unchanged. Do it again using "Undo scan" in the zone banner.
8. **Search.** Search "ketchup" and get results from both the boat and the RV. Search "R12T" and find the fuel filter.
9. **Shopping mode.** Paste a multi-line list. Ketchup shows "ABOARD" with a per-place breakdown.
10. **Export.** Settings → Export CSV opens the share sheet, and the file opens in Numbers.
11. **Dark mode.** Switch iOS to Dark Appearance; every screen should stay readable.
12. **Persistence.** Force-quit and relaunch; your data is still there.
13. **Delete all data.** It returns you to onboarding.
