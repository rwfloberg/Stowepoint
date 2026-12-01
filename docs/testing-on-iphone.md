# Run Stowpoint on your iPhone (Expo Go)

This runs the app on your own iPhone for **free**. You don't need the Apple Developer Program, Xcode or a Mac.

## How it works

- Your computer runs a small development server.
- The free **Expo Go** app on your iPhone loads Stowpoint from that server over Wi-Fi.
- When we change the code, you just restart.

**You need:**

- An iPhone on **iOS 16.4 or later**.
- A Mac or Windows PC on the **same Wi-Fi** as the phone.
- A free **Expo account**.
- About 30 minutes the first time, and 1 minute after that.

> **Verified 2026-12-01.** Expo Go 58.0.5 is free on the App Store and supports SDK 58, which is what Stowpoint uses. On a real iPhone, Expo Go and your computer must be signed in to the **same Expo account**. Expo's docs also describe a TestFlight build of Expo Go that needs the $99 Apple Developer Program. You only need that if the App Store version doesn't work; see [Troubleshooting](#troubleshooting).

---

## Part 1: One-time setup

### Step 1: Install Node.js on your computer

1. Go to **https://nodejs.org** and download the **LTS** installer. Run it and accept the defaults.
2. Open a terminal:
   - **Mac:** press ⌘ Space, type `Terminal`, and press Return.
   - **Windows:** press Start, type `cmd`, and open **Command Prompt**. Use Command Prompt rather than PowerShell; it avoids a common permissions error.
3. Check the install:

   ```bash
   node -v
   ```

   You should see `v22.13.0` or higher. If the command isn't found, close and reopen the terminal.

### Step 2: Get the code

The repository is private, so you need to be signed in to GitHub. Pick one option.

**Option A: GitHub Desktop.** Recommended, because pulling updates later is one click.

1. Install it from **https://desktop.github.com** and sign in with your GitHub account.
2. Choose **File → Clone repository**, pick `rwfloberg/Stowepoint`, and note the local path (for example `Documents/GitHub/Stowepoint`). Click **Clone**.

**Option B: Download a ZIP.**

1. Go to https://github.com/rwfloberg/Stowepoint and click the green **Code** button, then **Download ZIP**.
2. Unzip it somewhere easy, such as your Documents folder. You'll need to re-download it to get updates.

### Step 3: Install the app's packages

Go into the `mobile` folder in your terminal. The path depends on where you saved the code in step 2.

**Mac:** type `cd ` (with a space), drag the `Stowepoint/mobile` folder from Finder into the Terminal window, and press Return. Or type the path:

```bash
cd ~/Documents/GitHub/Stowepoint/mobile
```

**Windows:**

```bash
cd %USERPROFILE%\Documents\GitHub\Stowepoint\mobile
```

Then install the packages:

```bash
npm install
```

This takes 1–3 minutes. Yellow `warn` lines are normal. If it ends without a red `ERR!`, you're fine.

### Step 4: Create a free Expo account and sign in on the computer

1. Sign up at **https://expo.dev/signup**. It's free.
2. In the terminal, still in the `mobile` folder, sign in:

   ```bash
   npx expo login
   ```

   Enter your Expo username and password.
3. Check that you're signed in:

   ```bash
   npx expo whoami
   ```

   It should print your username.

### Step 5: Install Expo Go on your iPhone and sign in

1. Open the **App Store** and search for **Expo Go**. The developer is **650 Industries, Inc.** Install it.
2. Open Expo Go, tap the **account icon** (top right), and sign in with the **same** Expo account as in step 4.

---

## Part 2: Run the app (every time)

1. In the terminal, in the `mobile` folder, start the server:

   ```bash
   npx expo start
   ```

   After a few seconds a **QR code** appears in the terminal. Leave this window open.
2. On your iPhone, open the regular **Camera** app and point it at the QR code. Tap the **Open in Expo Go** banner that appears.
   - Because you're signed in, the project may also appear inside Expo Go under **Development servers**. Tapping it works too.
3. The first time, iOS asks: **"Expo Go would like to find and connect to devices on your local network."** Tap **Allow**.
4. Wait for "Bundling…" to reach 100%. That's about 30–60 seconds the first time and quicker afterwards.
5. In Stowpoint:
   1. Tap **Explore with demo data**, then **Allow AI scanning**.
   2. Open **Sea Ray Sundancer**, then **Galley fridge**, then **Scan zone**.
   3. Tap **Sample**, or take a real photo.

   In demo mode the recognizer returns sample items. Part 3 turns on real AI.

**Stop the server:** press `Ctrl + C` in the terminal.

**Reload the app:** shake the phone to open the Expo menu, then tap **Reload**. You can also press `r` in the terminal.

**Get my latest changes:**

1. In GitHub Desktop, click **Fetch origin**, then **Pull**. If you used the ZIP, re-download it.
2. Run `npm install` again in `mobile`.
3. Run `npx expo start`.

---

## Part 3: Real AI scans from your phone (Claude)

The API key lives **only on your computer**, in a file Git ignores. It never goes into the app or the repository. Never paste it into a chat.

1. **Create a key.** In the [Claude Console](https://console.anthropic.com), create an API key just for Stowpoint. Set a low monthly spend limit for your workspace; $10 covers well over 100 scans.
2. **Set up the backend.** Open a **second** terminal window and go to the `backend` folder:

   ```bash
   cd ~/Documents/GitHub/Stowepoint/backend
   ```

   On Windows: `cd %USERPROFILE%\Documents\GitHub\Stowepoint\backend`

   Install its packages:

   ```bash
   npm install
   ```

   Copy the example settings. On Mac:

   ```bash
   cp .env.example .env.local
   ```

   On Windows:

   ```bash
   copy .env.example .env.local
   ```

3. **Add your key.** Open the settings file. On Mac:

   ```bash
   open -e .env.local
   ```

   On Windows:

   ```bash
   notepad .env.local
   ```

   Paste your key after `ANTHROPIC_API_KEY=`, with no spaces or quotes. For your own testing, also change `FREE_SCAN_LIMIT=5` to `FREE_SCAN_LIMIT=100`. Save and close.
4. **Start the scan server:**

   ```bash
   npm run dev
   ```

   It prints a line like `From your iPhone: EXPO_PUBLIC_SCAN_ENDPOINT=http://192.168.1.23:8787/v1/scan`. Leave this window open.
5. **Point the app at it.** In the `mobile` folder, create a file named `.env`. On Mac:

   ```bash
   touch .env && open -e .env
   ```

   On Windows (choose **Yes** to create the file):

   ```bash
   notepad .env
   ```

   Put these two lines in it, using the address from step 4, and save:

   ```
   EXPO_PUBLIC_SCAN_MODE=remote
   EXPO_PUBLIC_SCAN_ENDPOINT=http://192.168.1.23:8787/v1/scan
   ```

6. **Restart the app.** In the first terminal, stop Expo with `Ctrl + C`, then start it with `-c`, which clears the cache so the new settings load:

   ```bash
   npx expo start -c
   ```

   Reopen the app on your phone. **Settings → About** should now say **Live scanner**.
7. **Scan something real.** Each scan prints its token counts and `est_cost_usd` in the backend terminal. Note these down: they feed the model and pricing decision ([ADR 0005](adr/0005-scan-model.md)).

To compare models, change `SCAN_MODEL` in `backend/.env.local` (for example `claude-sonnet-5-5` or `claude-haiku-5-5`), then restart `npm run dev`.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| **"You need to be signed in to Expo Go and Expo CLI"** on the phone | Sign in to the **same** account in both places: run `npx expo whoami` on the computer and check the account icon in Expo Go. |
| Phone can't connect, or spins forever | Put both devices on the same Wi-Fi: not a guest network, phone not on cellular, VPN off. **Windows:** when the firewall asks about Node.js, allow **Private networks**. Still stuck? Use tunnel mode, below. |
| Tunnel mode | Run `npm i -g @expo/ngrok` once, then `npx expo start --tunnel`. It's slower, but works across networks. |
| You tapped "Don't Allow" on the local network prompt | iPhone **Settings → Privacy & Security → Local Network → Expo Go** on. |
| Windows: "running scripts is disabled on this system" | You're in PowerShell. Use **Command Prompt**, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once. |
| "Project is incompatible with this version of Expo Go" | Update Expo Go in the App Store. Stowpoint needs SDK 58 support (Expo Go 58.x). |
| Real scans say "No connection" or stay queued | Check the backend terminal is running and that `.env` holds the address it printed. Your computer may have several network addresses, so use its **Wi-Fi** IP. Then restart with `npx expo start -c`. |
| Real scans fail with "Scanning is temporarily unavailable" | The API key is missing or invalid. Check `backend/.env.local` and restart `npm run dev`. |
| The App Store Expo Go won't open the project at all | Expo also documents a private build of Expo Go installed through **TestFlight**, made with `npx eas-cli@latest go`. It **requires the $99 Apple Developer Program**, so treat it as a last resort. |

---

## Device checklist (run before each TestFlight build)

CI covers logic, SQL, the API and web rendering. These checks need a real phone.

1. **Fonts and layout.** Headings use the italic condensed font. Nothing is clipped under the notch or the home indicator. The orange scan button sits above the tab bar.
2. **Onboarding.** Tap "Explore with demo data", then "Allow AI scanning". Home shows 3 places.
3. **Camera.** On the Scan tab, choose "Sea Ray › Galley fridge". The camera permission prompt names the app's purpose, and a live preview appears.
4. **Capture.** Take a photo of a real fridge. The processing screen animates, then the review screen appears.
5. **Haptics.** You feel a tick on each quantity stepper tap, a thump on the shutter, and a success buzz after saving a scan.
6. **Offline queue.** With live scanning on, switch to Airplane mode and take a scan: it shows "Queued". Turn the network back on and reopen the app; the scan moves to "Ready to review".
7. **Undo.** Save a scan, tap Undo on the snackbar, and confirm the zone is unchanged. Do it again using "Undo scan" in the zone banner.
8. **Search.** Search "ketchup" and get results from both the boat and the RV. Search "R12T" and find the fuel filter.
9. **Shopping mode.** Paste a multi-line list. Ketchup shows "ABOARD" with a per-place breakdown.
10. **Export.** Settings → Export CSV opens the share sheet, and the file opens in Numbers.
11. **Dark mode.** Switch iOS to Dark Appearance; every screen should stay readable.
12. **Persistence.** Force-quit and relaunch; your data is still there.
13. **Delete all data.** It returns you to onboarding.
