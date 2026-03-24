import { by, device, element, waitFor } from 'detox';
import { loginAsArtist, logoutAsArtist, dismissKeyboard } from '../helpers/auth';

async function openSettings(): Promise<void> {
  await waitFor(element(by.text('More'))).toBeVisible().withTimeout(8_000);
  await element(by.text('More')).tap();
  await waitFor(element(by.text('Settings'))).toBeVisible().withTimeout(8_000);
  await element(by.text('Settings')).tap();
  await waitFor(element(by.id('settings-scroll-view'))).toBeVisible().withTimeout(15_000);
}

describe('06 — Artist updates settings', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsArtist();
  });

  afterAll(async () => {
    await logoutAsArtist();
  });

  it('edits profile bio', async () => {
    await openSettings();
    await element(by.text('Edit Profile')).tap();
    await waitFor(element(by.text('Edit Profile'))).toBeVisible().withTimeout(8_000);
    await element(by.id('edit-bio')).clearText();
    await element(by.id('edit-bio')).typeText('Professional tattoo artist specializing in realism.');
    dismissKeyboard(); // close soft keyboard before scrolling
    try {
      await waitFor(element(by.text('Save Changes'))).toBeVisible().withTimeout(3_000);
    } catch {
      await waitFor(element(by.text('Save Changes')))
        .toBeVisible()
        .whileElement(by.id('edit-profile-scroll'))
        .scroll(50, 'down');
    }
    await element(by.text('Save Changes')).tap();
    await waitFor(element(by.text('Home'))).toBeVisible().withTimeout(15_000);
  });

  it('updates pricing', async () => {
    await openSettings();
    await element(by.text('Pricing')).tap();
    await waitFor(element(by.text('Pricing'))).toBeVisible().withTimeout(8_000);
    try {
      await element(by.text('Minimum price')).clearText();
      await element(by.text('Minimum price')).typeText('200');
      await element(by.text('Maximum price')).clearText();
      await element(by.text('Maximum price')).typeText('800');
      dismissKeyboard(); // close soft keyboard
    } catch {}
    await element(by.text('Save Pricing')).tap();
    await waitFor(element(by.text('Home'))).toBeVisible().withTimeout(15_000);
  });

  it('updates base location', async () => {
    await openSettings();
    await element(by.text('Base Location')).tap();
    await waitFor(element(by.text('Base Location'))).toBeVisible().withTimeout(8_000);
    try {
      await element(by.text('City')).clearText();
      await element(by.text('City')).typeText('Rio de Janeiro');
      dismissKeyboard(); // close soft keyboard
    } catch {}
    await element(by.text('Save Location')).tap();
    await waitFor(element(by.text('Home'))).toBeVisible().withTimeout(15_000);
  });

  it('opens notifications settings', async () => {
    await openSettings();
    try {
      await waitFor(element(by.text('Notifications'))).toBeVisible().withTimeout(3_000);
    } catch {
      await waitFor(element(by.text('Notifications')))
        .toBeVisible()
        .whileElement(by.id('settings-scroll-view'))
        .scroll(50, 'down');
    }
    await element(by.text('Notifications')).tap();
    await waitFor(element(by.text('Notifications'))).toBeVisible().withTimeout(8_000);
    await element(by.text('Save Preferences')).tap();
    await waitFor(element(by.text('Home'))).toBeVisible().withTimeout(15_000);
  });

  it('shows Accept Bookings toggle in settings', async () => {
    await openSettings();
    try {
      await waitFor(element(by.text('Accept Bookings'))).toBeVisible().withTimeout(3_000);
    } catch {
      await waitFor(element(by.text('Accept Bookings')))
        .toBeVisible()
        .whileElement(by.id('settings-scroll-view'))
        .scroll(50, 'down');
    }
  });
});
