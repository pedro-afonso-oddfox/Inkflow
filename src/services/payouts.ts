/**
 * Artist payouts (Stripe Connect). Thin wrappers around the Cloud Functions;
 * all Stripe calls happen server-side.
 */
import { httpsCallable } from "firebase/functions";
import { functions } from "@services/firebase/config";

export interface PayoutStatus {
  hasAccount: boolean;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
}

export async function getPayoutStatus(): Promise<PayoutStatus> {
  const fn = httpsCallable<void, PayoutStatus>(functions, "refreshConnectStatus");
  return (await fn()).data;
}

export async function createOnboardingLink(country: string): Promise<string> {
  const fn = httpsCallable<{ country: string }, { url: string }>(functions, "createConnectOnboardingLink");
  return (await fn({ country })).data.url;
}

export async function createDashboardLink(): Promise<string> {
  const fn = httpsCallable<void, { url: string }>(functions, "createConnectDashboardLink");
  return (await fn()).data.url;
}

/** Where the app stands with Stripe, for the payouts screen. */
export type PayoutStage = "none" | "incomplete" | "pending" | "ready";

export function payoutStage(s: PayoutStatus | undefined): PayoutStage {
  if (!s || !s.hasAccount) return "none";
  if (s.chargesEnabled) return "ready";
  if (s.detailsSubmitted) return "pending"; // Stripe is verifying
  return "incomplete";
}
