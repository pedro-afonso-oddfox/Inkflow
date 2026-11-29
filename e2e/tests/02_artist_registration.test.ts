import { by, device, element, expect as detoxExpect, waitFor } from 'detox';
import { applyNetworkBlacklist } from '../helpers/auth';
import { deleteEmulatorAccount } from '../helpers/emulator';

const NEW_ARTIST_EMAIL = 'test.artist.new@inkflow.test';
const NEW_ARTIST_PASSWORD = 'TestPass123!';
const NEW_ARTIST_NAME = 'Test Artist';

describe('02 — New artist completes registration', () => {
  beforeAll(async () => {
    await deleteEmulatorAccount(NEW_ARTIST_EMAIL, NEW_ARTIST_PASSWORD);
    await device.launchApp({ newInstance: true, delete: true });
    await applyNetworkBlacklist();
  });

  it('navigates from welcome to artist login', async () => {
    await waitFor(element(by.text("I'm a Tattoo Artist"))).toBeVisible().withTimeout(30_000);
    await element(by.text("I'm a Tattoo Artist")).tap();
    await waitFor(element(by.text('Welcome back'))).toBeVisible().withTimeout(15_000);
  });

  it('switches to registration form', async () => {
    await element(by.text('Sign up')).tap();
    await waitFor(element(by.text('Create your artist profile'))).toBeVisible().withTimeout(10_000);
  });

  it('fills step 1 — account details', async () => {
    await element(by.id('reg-display-name')).replaceText(NEW_ARTIST_NAME);
    await element(by.id('reg-email')).replaceText(NEW_ARTIST_EMAIL);
    await element(by.id('reg-password')).replaceText(NEW_ARTIST_PASSWORD);
    await element(by.id('reg-confirm-password')).replaceText(NEW_ARTIST_PASSWORD);
    // Scroll down to reveal the Continue button (also dismisses keyboard)
    await waitFor(element(by.id('reg-continue')))
      .toBeVisible()
      .whileElement(by.id('registration-scroll'))
      .scroll(200, 'down');
    await element(by.id('reg-continue')).tap();
  });

  it('fills step 2 — location and styles', async () => {
    await waitFor(element(by.text('Tell us about your work'))).toBeVisible().withTimeout(10_000);
    await element(by.id('reg-city')).replaceText('Tokyo');
    await element(by.id('reg-country')).replaceText('Japan');
    try {
      await element(by.text('Traditional')).tap();
    } catch {}
    // Scroll to submit button (also dismisses keyboard)
    await waitFor(element(by.id('reg-submit')))
      .toBeVisible()
      .whileElement(by.id('registration-scroll'))
      .scroll(200, 'down');
    // 18+ confirmation is required before the account can be created
    await element(by.id('reg-age-confirm')).tap();
    await element(by.id('reg-submit')).tap();
  });

  it('lands on artist dashboard', async () => {
    await waitFor(element(by.text('Home'))).toBeVisible().withTimeout(30_000);
  });
});
