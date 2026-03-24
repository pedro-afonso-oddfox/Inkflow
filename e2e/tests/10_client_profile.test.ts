import { by, device, element, expect as detoxExpect, waitFor } from 'detox';
import { loginAsClient, logoutAsClient } from '../helpers/auth';

describe('10 — Client manages their profile', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsClient();
  });

  afterAll(async () => {
    await logoutAsClient();
  });

  it('navigates to My Profile', async () => {
    await waitFor(element(by.text('Profile'))).toBeVisible().withTimeout(8_000);
    await element(by.text('Profile')).tap();
    await waitFor(element(by.text('My Profile'))).toBeVisible().withTimeout(10_000);
  });

  it('edits display name', async () => {
    await element(by.id('edit-profile-row')).tap();
    await waitFor(element(by.text('Edit Profile'))).toBeVisible().withTimeout(8_000);
    await element(by.id('edit-display-name')).clearText();
    await element(by.id('edit-display-name')).typeText('Updated Client Name');
    try {
      await waitFor(element(by.text('Save Changes'))).toBeVisible().withTimeout(3_000);
    } catch {
      await waitFor(element(by.text('Save Changes')))
        .toBeVisible()
        .whileElement(by.id('edit-profile-scroll'))
        .scroll(50, 'down');
    }
    await element(by.text('Save Changes')).tap();
    // router.back() → Bookings tab
    await waitFor(element(by.text('My Appointments'))).toBeVisible().withTimeout(15_000);
  });

  it('navigates to notification preferences', async () => {
    await element(by.text('Profile')).tap();
    await waitFor(element(by.text('My Profile'))).toBeVisible().withTimeout(8_000);
    try {
      await waitFor(element(by.id('notifications-row'))).toBeVisible().withTimeout(3_000);
    } catch {
      await waitFor(element(by.id('notifications-row')))
        .toBeVisible()
        .whileElement(by.id('profile-scroll-view'))
        .scroll(50, 'down');
    }
    await element(by.id('notifications-row')).tap();
    await waitFor(element(by.text('Notifications'))).toBeVisible().withTimeout(8_000);
    await detoxExpect(element(by.text('Booking Confirmed'))).toBeVisible();
    await element(by.text('Save Preferences')).tap();
    await waitFor(element(by.text('My Appointments'))).toBeVisible().withTimeout(15_000);
  });

  it('navigates to Loyalty & Rewards', async () => {
    await element(by.text('Profile')).tap();
    await waitFor(element(by.text('My Profile'))).toBeVisible().withTimeout(8_000);
    try {
      await waitFor(element(by.id('loyalty-row'))).toBeVisible().withTimeout(3_000);
    } catch {
      await waitFor(element(by.id('loyalty-row')))
        .toBeVisible()
        .whileElement(by.id('profile-scroll-view'))
        .scroll(50, 'down');
    }
    await element(by.id('loyalty-row')).tap();
    await waitFor(element(by.text('My Rewards'))).toBeVisible().withTimeout(8_000);
  });
});
