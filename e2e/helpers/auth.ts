import { by, device, element, waitFor } from 'detox';
import { execSync } from 'child_process';

const ARTIST_EMAIL = 'test.artist@inkflow.test';
const ARTIST_PASSWORD = 'TestPass123!';
const CLIENT_EMAIL = 'test.client@inkflow.test';
const CLIENT_PASSWORD = 'TestPass123!';

// Firebase emulator uses long-lived streaming connections that never close.
// Blacklist them so Detox's NetworkIdlingResource doesn't block forever.
const EMULATOR_URL_BLACKLIST = [
  '.*10\\.0\\.2\\.2:8080.*',
  '.*10\\.0\\.2\\.2:9099.*',
];

const ADB = `${process.env.ANDROID_SDK_ROOT ?? `${process.env.HOME}/Library/Android/sdk`}/platform-tools/adb`;

function adb(cmd: string): void {
  try { execSync(`${ADB} ${cmd}`, { stdio: 'ignore' }); } catch {}
}

export async function applyNetworkBlacklist(): Promise<void> {
  // Dismiss system dialogs (ANR, IME picker) BEFORE Detox synchronizes.
  // These steal window focus causing all waitFor() calls to fail.
  // Raw ADB commands work without needing window focus.
  dismissSystemDialogs();
  // Give the system time to process the CLOSE_SYSTEM_DIALOGS broadcast
  await new Promise(r => setTimeout(r, 800));
  await device.setURLBlacklist(EMULATOR_URL_BLACKLIST);
}

/**
 * Dismisses the soft keyboard by sending a raw BACK keyevent via ADB.
 * Unlike device.pressBack(), this goes through the system layer:
 * when the soft keyboard is open, BACK closes it before reaching the app.
 * Safe to call right after typeText() on a multiline field.
 */
export function dismissKeyboard(): void {
  adb('shell input keyevent 4'); // KEYCODE_BACK — closes soft keyboard when visible
}

/**
 * Dismisses Android system dialogs (ANR, IME picker, etc.) via ADB.
 * Safe to call multiple times — does nothing if no dialog is present.
 */
export function dismissSystemDialogs(): void {
  // Broadcast CLOSE_SYSTEM_DIALOGS — dismisses ANR dialogs, IME picker, crash dialogs, etc.
  adb('shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS');
  // Disable Google Voice Input so only GBoard is enabled — prevents the "Select input method"
  // picker from appearing when Detox interacts with text fields (picker shows when >1 IME enabled).
  adb('shell ime disable com.google.android.tts/com.google.android.apps.speech.tts.googletts.settings.asr.voiceime.VoiceInputMethodService');
  // Ensure GBoard is set as the default IME
  adb('shell ime set com.google.android.inputmethod.latin/com.android.inputmethod.latin.LatinIME');
}

export async function loginAsArtist(): Promise<void> {
  await applyNetworkBlacklist();
  await waitFor(element(by.text("I'm a Tattoo Artist"))).toBeVisible().withTimeout(30_000);
  await element(by.text("I'm a Tattoo Artist")).tap();
  await waitFor(element(by.text('Welcome back'))).toBeVisible().withTimeout(15_000);
  await element(by.id('email-input')).replaceText(ARTIST_EMAIL);
  await element(by.id('password-input')).replaceText(ARTIST_PASSWORD);
  await element(by.text('Sign In')).tap();
  try {
    await waitFor(element(by.text('Enter as Artist'))).toBeVisible().withTimeout(3_000);
    await element(by.text('Enter as Artist')).tap();
  } catch {}
  await waitFor(element(by.text('Home'))).toBeVisible().withTimeout(30_000);
  // Dismiss any system permission dialogs (e.g. notification permission on Android 13+)
  try {
    await waitFor(element(by.text('Allow'))).toBeVisible().withTimeout(3_000);
    await element(by.text('Allow')).tap();
  } catch {}
}

export async function loginAsClient(): Promise<void> {
  await applyNetworkBlacklist();
  await waitFor(element(by.text("I'm Looking for an Artist"))).toBeVisible().withTimeout(30_000);
  await element(by.text("I'm Looking for an Artist")).tap();
  await waitFor(element(by.text('Welcome back'))).toBeVisible().withTimeout(15_000);
  await element(by.id('email-input')).replaceText(CLIENT_EMAIL);
  await element(by.id('password-input')).replaceText(CLIENT_PASSWORD);
  await element(by.text('Sign In')).tap();
  try {
    await waitFor(element(by.text('Enter as Client'))).toBeVisible().withTimeout(3_000);
    await element(by.text('Enter as Client')).tap();
  } catch {}
  await waitFor(element(by.text('Bookings'))).toBeVisible().withTimeout(30_000);
}

export async function logoutAsArtist(): Promise<void> {
  await waitFor(element(by.text('More'))).toBeVisible().withTimeout(8_000);
  await element(by.text('More')).tap();
  await waitFor(element(by.text('Settings'))).toBeVisible().withTimeout(8_000);
  await element(by.text('Settings')).tap();
  // Sign Out may be below the fold; scroll if needed
  try {
    await waitFor(element(by.id('sign-out-button'))).toBeVisible().withTimeout(3_000);
  } catch {
    await waitFor(element(by.id('sign-out-button')))
      .toBeVisible()
      .whileElement(by.id('settings-scroll-view'))
      .scroll(50, 'down');
  }
  await element(by.id('sign-out-button')).tap();
  // Confirmation dialog — atIndex(1) targets the button, not the dialog title
  await waitFor(element(by.text('Sign Out')).atIndex(1)).toBeVisible().withTimeout(5_000);
  await element(by.text('Sign Out')).atIndex(1).tap();
  await waitFor(element(by.text("I'm a Tattoo Artist"))).toBeVisible().withTimeout(30_000);
}

export async function logoutAsClient(): Promise<void> {
  await waitFor(element(by.text('Profile'))).toBeVisible().withTimeout(8_000);
  await element(by.text('Profile')).tap();
  try {
    await waitFor(element(by.text('Sign Out'))).toBeVisible().withTimeout(3_000);
  } catch {
    await waitFor(element(by.text('Sign Out')))
      .toBeVisible()
      .whileElement(by.id('profile-scroll-view'))
      .scroll(50, 'down');
  }
  await element(by.text('Sign Out')).tap();
  // Confirmation dialog — atIndex(1) targets the button, not the dialog title
  await waitFor(element(by.text('Sign Out')).atIndex(1)).toBeVisible().withTimeout(5_000);
  await element(by.text('Sign Out')).atIndex(1).tap();
  await waitFor(element(by.text("I'm a Tattoo Artist"))).toBeVisible().withTimeout(30_000);
}
