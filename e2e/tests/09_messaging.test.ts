import { by, device, element, waitFor } from 'detox';
import { loginAsClient, logoutAsClient } from '../helpers/auth';

describe('09 — Client and artist exchange messages', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsClient();
  });

  afterAll(async () => {
    await logoutAsClient();
  });

  it('opens an artist profile from Artists tab', async () => {
    await waitFor(element(by.text('Artists'))).toBeVisible().withTimeout(8_000);
    await element(by.text('Artists')).tap();
    await waitFor(element(by.text('Find Artists'))).toBeVisible().withTimeout(15_000);
    try { await element(by.text('All')).tap(); } catch {}
    // Use same strategy as test 07 — tap the "Accepting bookings" badge on a card
    await waitFor(element(by.text('Accepting bookings')).atIndex(0)).toBeVisible().withTimeout(30_000);
    await element(by.text('Accepting bookings')).atIndex(0).tap();
  });

  it('taps Message button', async () => {
    await waitFor(element(by.text('Message'))).toBeVisible().withTimeout(10_000);
    await element(by.text('Message')).tap();
  });

  it('sends a message', async () => {
    // Seeded message should be visible — confirms the conversation loaded
    await waitFor(element(by.text('Looking forward to our session!')))
      .toBeVisible()
      .withTimeout(8_000);
    // replaceText is more reliable than typeText for multiline inputs on Android
    await element(by.id('message-input')).replaceText('Hello, interested in booking.');
    await element(by.id('send-button')).tap();
    await waitFor(element(by.text('Hello, interested in booking.')).atIndex(0))
      .toBeVisible()
      .withTimeout(15_000);
  });

  it('shows conversation in Messages tab', async () => {
    await waitFor(element(by.text('Messages'))).toBeVisible().withTimeout(8_000);
    await element(by.text('Messages')).tap();
    // Verify we're on the conversations list — artist name appears in the conversation row
    await waitFor(element(by.text('Alex Reyes'))).toBeVisible().withTimeout(10_000);
  });
});
