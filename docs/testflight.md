# Put the demo build on TestFlight

The **demo build** is the real, installable app, not Expo Go. It uses the built-in sample scanner, so it needs no backend, no API key and costs nothing per scan. It goes to **TestFlight**, Apple's beta app, where you and up to 100 people on your App Store Connect team can install it. Internal testing needs no App Review.

## How it works

- **EAS Build** (Expo's cloud service) builds the iOS app on a Mac in the cloud. You don't need a Mac or Xcode.
- `--auto-submit` has **EAS Submit** upload the finished build to App Store Connect. Apple processes it, and it appears in TestFlight.
- Build numbers live on EAS and go up by one on every build. You never edit them.
- The `demo` profile is defined in `mobile/eas.json`. It sets `EXPO_PUBLIC_SCAN_MODE=mock`.

**You need:**

- Everything from Part 1 of [Testing on iPhone](testing-on-iphone.md): Node.js, the code and your Expo account.
- An **active** Apple Developer Program membership ($99/year).
- The free **TestFlight** app on your iPhone.
- About an hour the first time, mostly waiting. After that, it's one command.

> **Checked 2026-12-03 against eas-cli 27.11.0.** Newer versions may word the prompts differently.

---

## Part 1: One-time setup

### Step 1: Join the Apple Developer Program

1. Enroll at **https://developer.apple.com/programs/enroll/** with the Apple ID you want to own the app.
2. Wait for Apple's "Welcome to the Apple Developer Program" email. Approval can take a day or two. The next steps fail until it arrives.

### Step 2: Get the latest code

1. In GitHub Desktop, click **Fetch origin**, then **Pull**.
2. In a terminal, go to the `mobile` folder, as in [Step 3 of the iPhone guide](testing-on-iphone.md#step-3-install-the-apps-packages).
3. Install the packages:

   ```bash
   npm install
   ```

### Step 3: Sign in to EAS

Use the **same** Expo account as for Expo Go.

```bash
npx eas-cli@latest login
```

If it asks to install `eas-cli`, type `y`. Check that it worked:

```bash
npx eas-cli@latest whoami
```

### Step 4: Link the project to your Expo account

```bash
npx eas-cli@latest init
```

Confirm creating the project. EAS writes its **project ID** into `mobile/app.json`. That file holds only what EAS writes; the rest of the app config is in `app.config.ts`.

### Step 5: Build and upload, the first time

```bash
npm run testflight:demo
```

This first run asks questions, because EAS has to set up your Apple signing. Answer them like this:

| EAS asks | Answer |
|---|---|
| **Do you want to log in to your Apple account?** | **Yes.** Enter your Apple ID, password and the 6-digit code Apple sends to your devices. |
| Which Apple team to use | The team from your Developer Program membership. |
| Any **Generate a new …?** (distribution certificate, provisioning profile, App Store Connect API key) | **Yes.** EAS creates and stores them for you. |
| Any **Reuse this …?** | **Yes.** |

During this run EAS also:

- creates the app in **App Store Connect**, named from `brand.json`;
- creates an internal TestFlight group called **Team (Expo)** and adds you to it.

When it prints links to the **build** and the **submission**, the work continues on Expo's servers. You can close the terminal.

Free-plan builds wait in a queue. Expect anywhere from about 15 minutes to over an hour. Then Apple processes the upload, which usually takes another 5–30 minutes.

### Step 6: Save the App Store Connect app ID

This lets later builds, including the GitHub button, run with no questions.

1. Open **https://appstoreconnect.apple.com**, then **Apps**, then the app, then **App Information**.
2. Copy the **Apple ID** under General Information. It's a number, about 10 digits.
3. In `mobile/eas.json`, change `"demo": {}` under `"submit"` to:

   ```json
   "demo": { "ios": { "ascAppId": "1234567890" } },
   ```

   Use your number, in quotes.
4. Commit `mobile/app.json` and `mobile/eas.json` in GitHub Desktop and push. You can also paste the project ID and the app ID to Claude and ask it to commit them. They are identifiers, not secrets.

---

## Part 2: Install it on your iPhone

1. Install **TestFlight** from the App Store and sign in with the Apple ID that's on your developer account.
2. When Apple finishes processing, the build appears in TestFlight because you're in **Team (Expo)**. Apple also sends an invite email the first time; open it on the iPhone and tap **View in TestFlight**.
3. Tap **Install**.
4. Open the app and go to **Settings**. The version row should say **Demo scanner (no AI calls)**.
5. Run the [device checklist](testing-on-iphone.md#device-checklist-run-before-each-testflight-build).

**Add a tester:** in App Store Connect, open the app, then **TestFlight**, then **Team (Expo)**, and add them. They must first be a user on your App Store Connect team (**Users and Access**).

TestFlight builds expire after 90 days. Upload a new one before then.

---

## Part 3: Every later build

**From your computer.** In the `mobile` folder:

```bash
npm run testflight:demo
```

No questions this time. Close the terminal once it prints the links.

**From GitHub, no computer needed.**

One-time setup:

1. On **https://expo.dev**, open **Account settings**, then **Access tokens**, and create a token named `github-actions`. Copy it.
2. On GitHub, open the repository's **Settings**, then **Secrets and variables**, then **Actions**, then **New repository secret**. Name it `EXPO_TOKEN` and paste the token.

Each time:

1. On GitHub, open **Actions**, then **TestFlight (demo)**, then **Run workflow**.
2. Pick the branch and click **Run workflow**.

It runs every check from `npm run check` first, then starts the EAS build and exits. Follow the build at the expo.dev link in the log.

Each build counts toward your Expo plan's monthly build allowance. See **Billing** on expo.dev.

---

## Demo builds and production builds

- Both profiles use the same bundle ID, so they share one App Store Connect app, one TestFlight and one series of build numbers.
- The app's Settings screen says **Demo scanner** on every demo build. EAS can't set the TestFlight **What to Test** note on the free plan (it's Enterprise-only), so type it in App Store Connect under TestFlight if you want one.
- **Never send a demo build to App Review.** When you submit for review, pick a `production` build.
- The `production` profile isn't ready yet. It needs the deployed backend (M2) and `EXPO_PUBLIC_SCAN_ENDPOINT` set for that build.

---

## Troubleshooting

| Problem | What to do |
|---|---|
| EAS says you have no Apple team, or the Apple login fails | Your Developer Program membership isn't active yet. Wait for Apple's welcome email. |
| App Store Connect says the app name is already taken | Create the app yourself in App Store Connect: **Apps**, then **+**, then **New App**. Pick bundle ID `com.rwfloberg.stowpoint` and any free name. That name doesn't have to match the name under the icon. Then do Step 6 and run `npm run testflight:demo` again. |
| `App Store Connect API Keys cannot be set up in --non-interactive mode` | Run `npm run testflight:demo` once on your computer and answer **Yes** to creating the API key. |
| The GitHub run fails at **Check the one-time setup** | The error names the missing piece: the `EXPO_TOKEN` secret, the project ID in `app.json`, or `ascAppId` in `eas.json`. |
| The build fails on EAS | Open the build link and find the first red error in the log. Paste it to Claude. |
| `Failed to schedule iOS submission` … `changelog` … `Enterprise plan only` | An older script passed a What to Test note. Pull the latest code, then upload the finished build with `npx eas-cli@latest submit --platform ios --profile demo --latest`. |
| The build is stuck at **Missing Compliance** | It shouldn't be: the app declares that it uses no non-exempt encryption. If it happens, answer the question in App Store Connect under TestFlight. |
| Apple emails **ITMS-91053: Missing API declaration** | The app needs a privacy-manifest entry. Paste the email to Claude; the fix goes in `ios.privacyManifests` in `mobile/app.config.ts`. |
| No build in TestFlight after an hour | In App Store Connect, open the app, then **TestFlight**, then **iOS Builds**, and check its status. Apple emails you if processing failed. |
