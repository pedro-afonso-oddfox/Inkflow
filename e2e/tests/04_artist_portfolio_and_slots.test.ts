import { by, device, element, expect as detoxExpect, waitFor } from 'detox';
import { loginAsArtist, logoutAsArtist } from '../helpers/auth';

describe('04 — Artist manages portfolio and availability slots', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsArtist();
  });

  afterAll(async () => {
    await logoutAsArtist();
  });

  it('navigates to Portfolio via More tab', async () => {
    await waitFor(element(by.text('More'))).toBeVisible().withTimeout(8_000);
    await element(by.text('More')).tap();
    await waitFor(element(by.text('Portfolio'))).toBeVisible().withTimeout(8_000);
    await element(by.text('Portfolio')).tap();
    await waitFor(element(by.text('Portfolio'))).toBeVisible().withTimeout(10_000);
    await detoxExpect(element(by.text('+ Upload'))).toBeVisible();
  });

  it('navigates to Slots via More tab', async () => {
    await element(by.text('More')).tap();
    await waitFor(element(by.text('Slots'))).toBeVisible().withTimeout(10_000);
    await element(by.text('Slots')).tap();
    await waitFor(element(by.text('My Slots'))).toBeVisible().withTimeout(10_000);
  });

  it('creates a new availability slot', async () => {
    await waitFor(element(by.text('+ New Slot'))).toBeVisible().withTimeout(8_000);
    await element(by.text('+ New Slot')).tap();
    await waitFor(element(by.text('New Availability Slot'))).toBeVisible().withTimeout(8_000);
    // Open the date picker and confirm with the default (first available) date
    await element(by.id('slot-date')).tap();
    await waitFor(element(by.text('OK'))).toBeVisible().withTimeout(5_000);
    await element(by.text('OK')).tap();
    try {
      await waitFor(element(by.id('slot-submit'))).toBeVisible().withTimeout(3_000);
    } catch {
      await waitFor(element(by.id('slot-submit')))
        .toBeVisible()
        .whileElement(by.id('slot-scroll-view'))
        .scroll(50, 'down');
    }
    await element(by.id('slot-submit')).tap();
    await waitFor(element(by.text('Slot created! 📅'))).toBeVisible().withTimeout(30_000);
    await waitFor(element(by.text('OK'))).toBeVisible().withTimeout(5_000);
    await element(by.text('OK')).tap();
    await waitFor(element(by.text('+ New Slot'))).toBeVisible().withTimeout(20_000);
  });
});
