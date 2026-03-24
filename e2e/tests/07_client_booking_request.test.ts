import { by, device, element, waitFor } from 'detox';
import { loginAsClient, logoutAsClient, dismissKeyboard, dismissSystemDialogs } from '../helpers/auth';

describe('07 — Client submits a booking request', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsClient();
  });

  afterAll(async () => {
    await logoutAsClient();
  });

  it('navigates to Artists tab', async () => {
    await waitFor(element(by.text('Artists'))).toBeVisible().withTimeout(8_000);
    await element(by.text('Artists')).tap();
    await waitFor(element(by.text('Find Artists'))).toBeVisible().withTimeout(15_000);
  });

  it('finds an accepting artist', async () => {
    try {
      await element(by.text('All')).tap();
    } catch {}
    // Wait up to 45s — first load after login may need to fetch from Firestore
    await waitFor(element(by.text('Accepting bookings')).atIndex(0))
      .toBeVisible()
      .withTimeout(45_000);
    await element(by.text('Accepting bookings')).atIndex(0).tap();
  });

  it('navigates to Slots tab on artist profile', async () => {
    await waitFor(element(by.id('tab-slots'))).toBeVisible().withTimeout(30_000);
    await element(by.id('tab-slots')).tap();
    await waitFor(element(by.id('slot-book-card')).atIndex(0)).toBeVisible().withTimeout(15_000);
  });

  it('fills and submits booking request form', async () => {
    await element(by.id('slot-book-card')).atIndex(0).tap();
    await waitFor(element(by.text('Request Appointment'))).toBeVisible().withTimeout(10_000);
    try {
      await element(by.id('booking-description')).typeText(
        'A phoenix rising from flames on my forearm.'
      );
      dismissKeyboard(); // multiline field — dismiss keyboard before continuing
    } catch {}
    try {
      await element(by.id('booking-placement')).typeText('Left forearm');
      dismissKeyboard(); // close keyboard before tapping Send
    } catch {}
    dismissSystemDialogs(); // ensure no IME picker is blocking before tap
    // Scroll to submit button (it's below the fold) then tap
    try {
      await waitFor(element(by.id('booking-submit')))
        .toBeVisible()
        .whileElement(by.id('booking-scroll'))
        .scroll(200, 'down');
    } catch {}
    await element(by.id('booking-submit')).tap();
    // Assert booking succeeded — not in try/catch so failures surface clearly
    await waitFor(element(by.text('Request sent! 🎉'))).toBeVisible().withTimeout(15_000);
    await element(by.text('OK')).tap();
  });

  it('booking appears in Bookings tab', async () => {
    await waitFor(element(by.text('Bookings'))).toBeVisible().withTimeout(8_000);
    await element(by.text('Bookings')).tap();
    // Confirm we're on the appointments screen
    await waitFor(element(by.text('My Appointments'))).toBeVisible().withTimeout(10_000);
    // "Pending" status badge should be visible for the newly created booking
    await waitFor(element(by.text('Pending')).atIndex(0)).toBeVisible().withTimeout(15_000);
  });
});
