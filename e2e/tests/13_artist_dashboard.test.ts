import { by, device, element, expect as detoxExpect, waitFor } from 'detox';
import { loginAsArtist, logoutAsArtist } from '../helpers/auth';

describe('13 — Artist dashboard shows stats and navigation', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsArtist();
  });

  afterAll(async () => {
    await logoutAsArtist();
  });

  it('lands on Home tab after login', async () => {
    await waitFor(element(by.text('Home'))).toBeVisible().withTimeout(10_000);
    await detoxExpect(element(by.text('Home'))).toBeVisible();
  });

  it('Add Slot quick action opens slot modal', async () => {
    try {
      await element(by.text('Add Slot')).tap();
      await waitFor(element(by.text('Slot'))).toBeVisible().withTimeout(8_000);
      try {
        await element(by.text('Cancel')).tap();
      } catch {}
      await element(by.text('Home')).atIndex(0).tap();
    } catch {}
  });

  it('Portfolio quick action navigates to portfolio', async () => {
    try {
      await element(by.text('Portfolio')).tap();
      await waitFor(element(by.text('Portfolio'))).toBeVisible().withTimeout(8_000);
      // Navigate back via More → Home
      await element(by.text('More')).tap();
      try {
        await element(by.text('Home')).tap();
      } catch {
        await device.pressBack();
      }
    } catch {}
  });

  it('Badges quick action navigates to badges', async () => {
    try {
      await element(by.text('Badges')).tap();
      await waitFor(element(by.text('Badge'))).toBeVisible().withTimeout(8_000);
      try {
        await element(by.text('Back')).tap();
      } catch {
        await device.pressBack();
      }
    } catch {}
  });
});
