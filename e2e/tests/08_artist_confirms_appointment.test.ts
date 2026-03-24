import { by, device, element, waitFor } from 'detox';
import { loginAsArtist, logoutAsArtist } from '../helpers/auth';

describe('08 — Artist confirms incoming booking request', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsArtist();
  });

  afterAll(async () => {
    await logoutAsArtist();
  });

  it('navigates to Appointments tab', async () => {
    await waitFor(element(by.text('Appointments'))).toBeVisible().withTimeout(8_000);
    await element(by.text('Appointments')).tap();
    // Wait for the filter row (unique to appointments list) instead of the ambiguous header
    await waitFor(element(by.text('All'))).toBeVisible().withTimeout(10_000);
  });

  it('opens the pending request', async () => {
    await waitFor(element(by.id('appointment-row')).atIndex(0)).toBeVisible().withTimeout(10_000);
    await element(by.id('appointment-row')).atIndex(0).tap();
  });

  it('confirms the appointment', async () => {
    // Scroll down to reveal the confirm button (it's below the fold)
    try {
      await waitFor(element(by.id('confirm-appointment-btn')))
        .toBeVisible()
        .whileElement(by.id('appointment-detail-scroll'))
        .scroll(300, 'down');
    } catch {}
    await waitFor(element(by.id('confirm-appointment-btn'))).toBeVisible().withTimeout(10_000);
    await element(by.id('confirm-appointment-btn')).tap();
    // Confirmation dialog — tap the "Confirm" action button
    await waitFor(element(by.text('Confirm'))).toBeVisible().withTimeout(5_000);
    await element(by.text('Confirm')).tap();
    // Wait for the success alert title — if this times out, the Firestore mutation failed
    await waitFor(element(by.text('✅ Confirmed!'))).toBeVisible().withTimeout(15_000);
    await element(by.text('OK')).tap();
    // After dismissing the alert the badge in the header should read "Confirmed"
    await waitFor(element(by.text('Confirmed'))).toBeVisible().withTimeout(8_000);
  });

  it('marks the appointment as complete', async () => {
    // After confirming, the "Mark as Complete" button should be visible
    try {
      await waitFor(element(by.id('complete-appointment-btn')))
        .toBeVisible()
        .whileElement(by.id('appointment-detail-scroll'))
        .scroll(300, 'down');
    } catch {}
    await waitFor(element(by.id('complete-appointment-btn'))).toBeVisible().withTimeout(10_000);
    await element(by.id('complete-appointment-btn')).tap();
    // Completion dialog — tap "Complete"
    await waitFor(element(by.text('Complete'))).toBeVisible().withTimeout(5_000);
    await element(by.text('Complete')).tap();
    // Session complete alert — includes XP awarded message
    await waitFor(element(by.text('🎨 Session Complete!'))).toBeVisible().withTimeout(15_000);
    await element(by.text('OK')).tap();
    // Status badge should now show "Done"
    await waitFor(element(by.text('Done'))).toBeVisible().withTimeout(8_000);
  });
});
