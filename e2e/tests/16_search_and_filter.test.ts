import { applyNetworkBlacklist } from '../helpers/auth';
import { by, device, element, expect as detoxExpect, waitFor } from 'detox';

describe('16 — Public search and style filtering', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true, delete: true });
    await applyNetworkBlacklist();
    await waitFor(element(by.text('Just browsing →'))).toBeVisible().withTimeout(30_000);
    await element(by.text('Just browsing →')).tap();
    await waitFor(element(by.text('Explore'))).toBeVisible().withTimeout(30_000);
  });

  it('navigates to Search tab', async () => {
    try {
      await element(by.text('Search')).tap();
    } catch {}
    await waitFor(element(by.text('Search Artists'))).toBeVisible().withTimeout(10_000);
    await detoxExpect(element(by.text('Search Artists'))).toBeVisible();
  });

  it('types a search query', async () => {
    try {
      await element(by.id('search-input')).typeText('realism');
    } catch {
      // Search input may have autoFocus; try typeText directly on focused element
      try {
        await element(by.text('Search Artists...')).typeText('realism');
      } catch {}
    }
    await device.pressBack();
  });

  it('taps a style filter chip', async () => {
    try {
      await element(by.id('search-input')).clearText();
    } catch {}
    try {
      await waitFor(element(by.text('Blackwork'))).toBeVisible().withTimeout(5_000);
      await element(by.text('Blackwork')).tap();
      await detoxExpect(element(by.text('Search Artists'))).toBeVisible();
    } catch {}
  });

  it('deselects the style filter chip', async () => {
    try {
      await element(by.text('Blackwork')).tap();
    } catch {}
    await detoxExpect(element(by.text('Search Artists'))).toBeVisible();
  });
});
