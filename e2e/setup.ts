/**
 * Global Detox setup — runs before every test suite.
 *
 * The Firebase Emulator (and production Firebase) uses long-lived streaming
 * connections for Firestore listeners (/Listen/channel) and Auth token refresh.
 * These connections never close, so Detox's NetworkIdlingResource blocks forever
 * waiting for them to become idle.
 *
 * Blacklisting the emulator host URLs tells Detox to ignore those connections
 * when deciding whether the app is idle, which unblocks all interactions.
 */
import { device } from 'detox';

beforeAll(async () => {
  await device.setURLBlacklist([
    '.*10\\.0\\.2\\.2:8080.*',  // Firestore emulator
    '.*10\\.0\\.2\\.2:9099.*',  // Auth emulator
    '.*firebaseio\\.com.*',     // Production Realtime DB (if used)
    '.*firestore\\.googleapis\\.com.*',
  ]);
});
