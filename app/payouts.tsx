/**
 * Deep link target for inkflow://payouts — Stripe sends the artist back here
 * after onboarding. Usually the in-app browser catches it first; if the OS
 * opens the app instead, forward to the payouts screen.
 */
import { Redirect } from "expo-router";

export default function PayoutsDeepLink() {
  return <Redirect href={"/(artist)/settings/payouts" as any} />;
}
