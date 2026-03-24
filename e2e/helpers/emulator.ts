/**
 * Helpers for interacting with the Firebase Auth Emulator REST API
 * from the test process (Node.js, localhost:9099).
 */

const AUTH_EMULATOR = 'http://localhost:9099';
const FAKE_KEY = 'fake-api-key';

/**
 * Deletes an account from the Auth emulator by signing in then deleting.
 * Silently skips if the account does not exist.
 */
export async function deleteEmulatorAccount(email: string, password: string): Promise<void> {
  // Sign in to obtain an idToken
  const signInRes = await fetch(
    `${AUTH_EMULATOR}/www.googleapis.com/identitytoolkit/v3/relyingparty/verifyPassword?key=${FAKE_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  if (!signInRes.ok) return; // account doesn't exist — nothing to do

  const { idToken } = (await signInRes.json()) as { idToken: string };

  // Delete the account
  await fetch(
    `${AUTH_EMULATOR}/www.googleapis.com/identitytoolkit/v3/relyingparty/deleteAccount?key=${FAKE_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
}
