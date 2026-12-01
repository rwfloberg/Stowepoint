# App Store Connect: App Privacy answers (draft for M1/M2)

| Data type | Collected? | Linked to the user? | Used for tracking? | Purpose |
|---|---|---|---|---|
| **Photos** (User Content → Photos or Videos) | Yes, only when AI scanning is on; processed and not retained | No | No | App Functionality |
| **Device ID** (Identifiers → User ID / Device ID) | Yes: anonymous install ID (M1) or anonymous Supabase user ID (M2) | No, until accounts exist | No | App Functionality (scan limits, abuse prevention) |
| **Usage data / diagnostics** | No (no analytics SDK) | — | — | — |
| **Contact info, location, health, financial** | No | — | — | — |

## Notes

- Declare photos as collected even though they aren't retained. Apple counts data sent off the device. A mismatch between the label and the actual behavior is a common reason for rejection.
- **Guideline 5.1.2(i):** the consent screen (`onboarding/ai-consent`) names Anthropic before the first upload.
- When Sign in with Apple and sharing ship, update this table: Contact Info (email) becomes linked, and User Content becomes linked if inventory syncs.
