import { by, device, element, waitFor } from 'detox';
import { loginAsArtist, logoutAsArtist } from '../helpers/auth';

describe('17 — Gamification badges and leaderboard', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsArtist();
  });

  afterAll(async () => {
    await logoutAsArtist();
  });

  it('navigates to More tab', async () => {
    await waitFor(element(by.text('More'))).toBeVisible().withTimeout(8_000);
    await element(by.text('More')).tap();
    await waitFor(element(by.text('Badges'))).toBeVisible().withTimeout(10_000);
  });

  it('opens the Badges screen', async () => {
    await element(by.text('Badges')).tap();
    // Streaks section is unique to the badges screen and visible near the top
    await waitFor(element(by.text('🔥 Streaks'))).toBeVisible().withTimeout(10_000);
  });

  it('shows the XP Leaderboard entry', async () => {
    // The card is below the fold — scroll down to reveal it
    try {
      await waitFor(element(by.text('XP Leaderboard')))
        .toBeVisible()
        .whileElement(by.id('badges-scroll'))
        .scroll(400, 'down');
    } catch {}
    await waitFor(element(by.text('XP Leaderboard'))).toBeVisible().withTimeout(8_000);
  });

  it('opens the leaderboard screen', async () => {
    await element(by.text('XP Leaderboard')).tap();
    await waitFor(element(by.text('🏆 XP Leaderboard'))).toBeVisible().withTimeout(10_000);
  });

  it('shows the leaderboard subtitle', async () => {
    await waitFor(
      element(by.text('Top artists by total experience points'))
    ).toBeVisible().withTimeout(8_000);
  });

  it('navigates back to badges screen', async () => {
    await element(by.text('← Back')).tap();
    // "Fresh Ink" is the level title for Level 1 — visible at the top of the badges level card.
    // It's unique to the badges screen and appears without needing to scroll.
    await waitFor(element(by.text('Fresh Ink'))).toBeVisible().withTimeout(8_000);
  });
});
