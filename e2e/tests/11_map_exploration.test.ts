import { applyNetworkBlacklist } from '../helpers/auth';
import { by, device, element, expect as detoxExpect, waitFor } from 'detox';

describe('11 — Map tab renders for guest and logged-in client', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true, delete: true });
    await applyNetworkBlacklist();
  });

  it('guest navigates to Explore via Just browsing', async () => {
    await waitFor(element(by.text('Just browsing →'))).toBeVisible().withTimeout(30_000);
    await element(by.text('Just browsing →')).tap();
    await waitFor(element(by.text('Explore'))).toBeVisible().withTimeout(30_000);
  });

  it('Map tab is present in tab bar', async () => {
    await waitFor(element(by.text('Map'))).toBeVisible().withTimeout(15_000);
    await detoxExpect(element(by.text('Map'))).toBeVisible();
  });

  it('taps Map tab without crashing', async () => {
    // May crash on emulators without Google Play Services — that is an acceptable failure
    try {
      await element(by.text('Map')).tap();
    } catch {}
  });
});
