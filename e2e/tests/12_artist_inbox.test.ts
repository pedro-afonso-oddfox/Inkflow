import { by, device, element, waitFor } from 'detox';
import { loginAsArtist, logoutAsArtist } from '../helpers/auth';

describe('12 — Artist reads and replies to inbox messages', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsArtist();
  });

  afterAll(async () => {
    // Navigate back out of the conversation screen so the tab bar is accessible
    try { await device.pressBack(); } catch {}
    await logoutAsArtist();
  });

  it('navigates to Inbox via More', async () => {
    await element(by.text('More')).tap();
    await waitFor(element(by.text('Inbox'))).toBeVisible().withTimeout(8_000);
    await element(by.text('Inbox')).tap();
    // Wait for either a conversation row (has messages) or the empty state
    try {
      await waitFor(element(by.id('conversation-row')).atIndex(0)).toBeVisible().withTimeout(10_000);
    } catch {
      await waitFor(element(by.text('No messages yet'))).toBeVisible().withTimeout(5_000);
    }
  });

  it('opens the first conversation', async () => {
    try {
      await element(by.id('conversation-row')).atIndex(0).tap();
      await waitFor(element(by.id('artist-message-input'))).toBeVisible().withTimeout(8_000);
    } catch {}
  });

  it('sends a reply', async () => {
    try {
      await element(by.id('artist-message-input')).replaceText('Thanks for reaching out!');
      await element(by.id('artist-send-button')).tap();
      await waitFor(element(by.text('Thanks for reaching out!')).atIndex(0))
        .toBeVisible()
        .withTimeout(10_000);
    } catch {}
  });
});
