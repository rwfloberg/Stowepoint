# Privacy policy (draft)

*Draft for M1. Keep in sync with `mobile/src/app/legal/privacy.tsx`. Have it reviewed by a lawyer before the App Store release.*

**What stays on your phone.** Your places, zones, items, shopping list and scan history are stored only on your device. There is no account in this version, and we don't upload your inventory.

**What happens when you scan.** This happens only if you turn on AI scanning:

1. The photo is resized and re-encoded on your phone, which removes location and other metadata.
2. It's sent over an encrypted connection to our server.
3. Our server sends it to Anthropic (Claude) to identify the items, and returns the list to your phone.

We don't store the photo on our servers. We keep a scan record so we can enforce scan limits and prevent abuse. It holds:

- an anonymous device or user ID;
- the time of the scan;
- the item count;
- the processing cost.

**Third-party AI.** Anthropic processes scan photos under its commercial API terms. By default, those terms don't allow Anthropic to use API inputs to train its models. *Verify the current terms before publishing.* You can turn AI scanning off in Settings at any time.

**No tracking or ads.** No advertising, no third-party analytics, and no tracking across apps or websites.

**Your control.** You can export everything as CSV or JSON for free. "Delete all data" in Settings removes everything stored on the device.

**Contact.** privacy@example.com (replace before launch).
