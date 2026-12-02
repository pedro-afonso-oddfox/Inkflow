# Inkflow security

How Inkflow protects its users' data and money, and what has to be set up in
the consoles for it to hold. Keep this up to date when adding a collection,
a storage path or a Cloud Function.

## Principles

- **The server decides.** Anything about money, ratings, roles or another
  person's data is enforced in `firestore.rules`, `storage.rules` or Cloud
  Functions, never only in the app.
- **Least data.** Public docs (artist profiles, flash, healed proofs) hold only
  what strangers need. Secrets and contact handles go in private collections.
- **Deny by default.** Storage ends with a deny-all match; Firestore has no
  wildcard allow.

## Where private data lives

| Data | Location | Who can read |
| --- | --- | --- |
| Google Calendar OAuth tokens | `userSecrets/{uid}` | Cloud Functions only |
| Expo push tokens | `pushTokens/{uid}` | The owner |
| Stripe payout state | `artistPayouts/{uid}` | The owner (written by functions) |
| Rate-limit counters | `_rateLimits/…` | Cloud Functions only |
| Login email | Firebase Auth only (never on `users/{uid}`) | The owner, via Auth |

## Rules worth knowing

- Clients create appointments only as plain `requested` requests: deposit,
  Stripe ids, refund state and cancellation window are server-only.
- Clients can cancel only open bookings (`requested`, `confirmed`,
  `deposit_paid`). Artists can't mark a deposit paid, and can't change the
  deposit amount once it is paid.
- A slot goes to `pending` only in the same write as the booking request
  (`pendingRequestId`).
- Reviews: only the client of a `completed` appointment, once, with doc id
  `{clientId}_{appointmentId}`. Ratings on the artist are updated by the
  `onReviewCreated` function; artists can't edit `stats` or `isVerified`.
- Artist profiles can't gain an `email` (or `integrations.email.address`);
  the app removes old ones at sign-in and `stripPublicEmails` runs daily.
- `likeCount` moves by exactly one, together with the caller's own like doc.
- Uploads accept only JPEG/PNG/WebP/HEIC/GIF and MP4/MOV/WebM/3GP (no SVG).

Run the rules tests (needs Java and the Firebase CLI):

```
npm run test:rules
```

## Cloud Functions

- Every callable checks auth; role checks read the profile, not the token.
- `setRoleClaim` only grants a role the account has a profile for.
- Rate limits on Places, role claims, calendar, payments, flash claims and
  Stripe Connect links.
- Stripe: amounts come from Firestore, the webhook verifies the signature,
  matches the client, refunds duplicate payments and payments for bookings
  cancelled while paying, and ignores retries.
- App Check: set `ENFORCE_APP_CHECK=true` in `functions/.env` once the App
  Check console shows the app's requests as verified, then redeploy.

## In the app

- Crash reports (Sentry) send no IP, cookies, emails, tokens, request bodies or
  console logs; session replay is off.
- Deep-link parameters and links from Google Places are checked before use
  (`src/utils/safeUrl.ts`).
- Signing out removes the device's push token.

## Console checklist (once, before launch)

1. **App Check**: register iOS (App Attest) and Android (Play Integrity) apps,
   watch metrics for a few days, then enforce for Firestore, Storage and
   Functions, and set `ENFORCE_APP_CHECK=true`.
2. **API key restrictions** (Google Cloud → Credentials): restrict the Firebase
   API keys to the iOS bundle id / Android package + SHA-1 and to the Firebase
   APIs they need.
3. **Firebase Auth**: turn on email enumeration protection; set password policy
   (min 8, mixed); consider SMS/TOTP MFA for artists.
4. **Stripe**: restricted secret key for functions, webhook only for the events
   used, Radar rules on, 2FA on the Stripe account.
5. **Expo push**: turn on "Enhanced security for push notifications" and store
   the access token as a functions secret.
6. **Sentry**: turn on "Prevent storing of IP addresses" and data scrubbing in
   the project settings.
7. **Accounts**: 2FA on Google/Firebase, Apple, Google Play, Expo, Stripe,
   Sentry and GitHub.
8. **Backups**: enable Firestore point-in-time recovery and scheduled exports.
