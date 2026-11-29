import { by, device, element, waitFor } from 'detox';
import { applyNetworkBlacklist } from '../helpers/auth';
import { deleteEmulatorAccount } from '../helpers/emulator';

const NEW_CLIENT_EMAIL = 'test.client.new@inkflow.test';
const NEW_CLIENT_PASSWORD = 'TestPass123!';
const NEW_CLIENT_NAME = 'Test Client';

describe('03 — New client completes registration', () => {
  beforeAll(async () => {
    await deleteEmulatorAccount(NEW_CLIENT_EMAIL, NEW_CLIENT_PASSWORD);
    await device.launchApp({ newInstance: true, delete: true });
    await applyNetworkBlacklist();
  });

  it('navigates from welcome to client login', async () => {
    await waitFor(element(by.text("I'm Looking for an Artist"))).toBeVisible().withTimeout(30_000);
    await element(by.text("I'm Looking for an Artist")).tap();
    await waitFor(element(by.text('Welcome back'))).toBeVisible().withTimeout(15_000);
  });

  it('switches to registration form', async () => {
    await element(by.text('Sign up')).tap();
    await waitFor(element(by.text('Create your account'))).toBeVisible().withTimeout(10_000);
  });

  it('fills registration form', async () => {
    await element(by.id('reg-name')).replaceText(NEW_CLIENT_NAME);
    await element(by.id('reg-email')).replaceText(NEW_CLIENT_EMAIL);
    await element(by.id('reg-password')).replaceText(NEW_CLIENT_PASSWORD);
    await element(by.id('reg-confirm-password')).replaceText(NEW_CLIENT_PASSWORD);
    // Scroll to submit button (also dismisses keyboard)
    await waitFor(element(by.id('reg-submit')))
      .toBeVisible()
      .whileElement(by.id('registration-scroll'))
      .scroll(200, 'down');
    // 18+ confirmation is required before the account can be created
    await element(by.id('reg-age-confirm')).tap();
    await element(by.id('reg-submit')).tap();
  });

  it('lands on client tab bar', async () => {
    await waitFor(element(by.text('Bookings'))).toBeVisible().withTimeout(30_000);
  });
});
