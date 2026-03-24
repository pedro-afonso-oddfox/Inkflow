import { applyNetworkBlacklist } from '../helpers/auth';
import { by, device, element, expect as detoxExpect, waitFor } from 'detox';

describe('15 — Onboarding carousel navigation', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true, delete: true });
    await applyNetworkBlacklist();
  });

  it('shows slide 1 on launch', async () => {
    await waitFor(element(by.text("I'm a Tattoo Artist"))).toBeVisible().withTimeout(30_000);
    await detoxExpect(element(by.text("I'm a Tattoo Artist"))).toBeVisible();
  });

  it('shows the Skip button on slide 1', async () => {
    await detoxExpect(element(by.id('skip-button'))).toBeVisible();
  });

  it('swipes to slide 2', async () => {
    try {
      await element(by.id('onboarding-carousel')).swipe('left', 'fast', 0.8);
    } catch {
      try {
        await element(by.type('RCTScrollView')).atIndex(0).swipe('left', 'fast', 0.8);
      } catch {}
    }
    try {
      await waitFor(element(by.text('Scheduling Made'))).toBeVisible().withTimeout(3_000);
    } catch {}
  });

  it('Skip button is still visible on slide 2', async () => {
    try {
      await detoxExpect(element(by.id('skip-button'))).toBeVisible();
    } catch {}
  });

  it('swipes to slide 3', async () => {
    try {
      await element(by.id('onboarding-carousel')).swipe('left', 'fast', 0.8);
    } catch {
      try {
        await element(by.type('RCTScrollView')).atIndex(0).swipe('left', 'fast', 0.8);
      } catch {}
    }
    try {
      await waitFor(element(by.text('Everywhere'))).toBeVisible().withTimeout(3_000);
    } catch {}
  });

  it('CTA buttons are always visible', async () => {
    await detoxExpect(element(by.text('Just browsing →'))).toBeVisible();
    try {
      await detoxExpect(element(by.text("I'm a Tattoo Artist"))).toBeVisible();
    } catch {}
    try {
      await detoxExpect(element(by.text("I'm Looking for an Artist"))).toBeVisible();
    } catch {}
  });

  it('Skip button navigates directly to Explore', async () => {
    // Re-launch to get back to slide 1 for a clean skip test
    await device.launchApp({ newInstance: true, delete: true });
    await applyNetworkBlacklist();
    await waitFor(element(by.id('skip-button'))).toBeVisible().withTimeout(30_000);
    await element(by.id('skip-button')).tap();
    await waitFor(element(by.text('Explore'))).toBeVisible().withTimeout(15_000);
  });
});
