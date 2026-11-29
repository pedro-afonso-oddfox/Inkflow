import { by, device, element, expect as detoxExpect, waitFor } from 'detox';
import { loginAsArtist, logoutAsArtist } from '../helpers/auth';

describe('05 — Artist creates a trip', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsArtist();
  });

  afterAll(async () => {
    await logoutAsArtist();
  });

  it('navigates to Trips via More tab', async () => {
    await element(by.text('More')).tap();
    await waitFor(element(by.text('Trips'))).toBeVisible().withTimeout(8_000);
    await element(by.text('Trips')).tap();
    await waitFor(element(by.text('My Trips'))).toBeVisible().withTimeout(10_000);
  });

  it('opens the new trip modal', async () => {
    await element(by.text('+ New Trip')).tap();
    await waitFor(element(by.text('New Trip'))).toBeVisible().withTimeout(8_000);
  });

  it('fills trip details and submits', async () => {
    await element(by.id('trip-title')).replaceText('Tokyo Guest Spot');
    await element(by.id('trip-city')).replaceText('Tokyo');
    await element(by.id('trip-country')).replaceText('Japan');
    // Open start date picker and confirm with the default date
    await element(by.id('trip-start-date')).tap();
    await waitFor(element(by.text('OK'))).toBeVisible().withTimeout(5_000);
    await element(by.text('OK')).tap();
    // Open end date picker and confirm with the default date
    await element(by.id('trip-end-date')).tap();
    await waitFor(element(by.text('OK'))).toBeVisible().withTimeout(5_000);
    await element(by.text('OK')).tap();
    try {
      await waitFor(element(by.id('trip-submit'))).toBeVisible().withTimeout(3_000);
    } catch {
      await waitFor(element(by.id('trip-submit')))
        .toBeVisible()
        .whileElement(by.id('trip-scroll-view'))
        .scroll(50, 'down');
    }
    await element(by.id('trip-submit')).tap();
    await waitFor(element(by.text('Trip added! ✈️'))).toBeVisible().withTimeout(30_000);
    await waitFor(element(by.text('OK'))).toBeVisible().withTimeout(5_000);
    await element(by.text('OK')).tap();
  });

  it('trip appears in list', async () => {
    await waitFor(element(by.text('Tokyo Guest Spot')).atIndex(0)).toBeVisible().withTimeout(10_000);
    await detoxExpect(element(by.text('Tokyo Guest Spot')).atIndex(0)).toBeVisible();
  });
});
