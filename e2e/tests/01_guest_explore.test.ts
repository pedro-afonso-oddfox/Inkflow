import { applyNetworkBlacklist } from '../helpers/auth';
import { by, device, element, expect as detoxExpect, waitFor } from 'detox';

describe('01 — Guest explores without signing in', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true, delete: true });
    try {
      await applyNetworkBlacklist();
    } catch (error) {
      console.warn('Network blacklist failed:', error);
    }
  });

  it('shows welcome screen options', async () => {
    await waitFor(element(by.text("I'm a Tattoo Artist"))).toBeVisible().withTimeout(30_000);
    await detoxExpect(element(by.text("I'm Looking for an Artist"))).toBeVisible();
    await detoxExpect(element(by.text('Just browsing →'))).toBeVisible();
  });

  it('skips auth and loads explore feed', async () => {
    await element(by.text('Just browsing →')).tap();
    await waitFor(element(by.text('Explore'))).toBeVisible().withTimeout(30_000);
  });

  it('shows bottom tab navigation', async () => {
    await detoxExpect(element(by.text('Explore'))).toBeVisible();
    await detoxExpect(element(by.text('Map'))).toBeVisible();
    await detoxExpect(element(by.text('Search'))).toBeVisible();
  });
});
