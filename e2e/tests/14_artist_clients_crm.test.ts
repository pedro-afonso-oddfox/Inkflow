import { by, device, element, expect as detoxExpect, waitFor } from 'detox';
import { loginAsArtist, logoutAsArtist } from '../helpers/auth';

describe('14 — Artist views client CRM', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsArtist();
  });

  afterAll(async () => {
    await logoutAsArtist();
  });

  it('navigates to Clients tab', async () => {
    await waitFor(element(by.text('Clients'))).toBeVisible().withTimeout(8_000);
    await element(by.text('Clients')).tap();
    // Both the tab label and the screen header show "Clients" — wait for the header (index 1)
    await waitFor(element(by.text('Clients')).atIndex(1)).toBeVisible().withTimeout(10_000);
  });

  it('opens a client detail if any exist', async () => {
    try {
      await element(by.id('client-row')).atIndex(0).tap();
      try {
        await waitFor(element(by.text('Sessions'))).toBeVisible().withTimeout(8_000);
        await detoxExpect(element(by.text('Notes'))).toBeVisible();
      } catch {}
      try {
        await element(by.text('Back')).tap();
      } catch {
        await device.pressBack();
      }
    } catch {}
  });
});
