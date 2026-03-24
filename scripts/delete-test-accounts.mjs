/**
 * Delete ephemeral E2E test accounts before running Maestro flows.
 * Run with: node scripts/delete-test-accounts.mjs
 *
 * Deletes test.artist.new@inkflow.test and test.client.new@inkflow.test
 * so that flows 02 and 03 can register fresh accounts each run.
 *
 * Uses firebase-tools (firebase CLI) under the hood via REST API with
 * the project's Identity Toolkit admin endpoint.
 */

import { initializeApp } from "firebase/app";
import {
  getAuth,
  signInWithEmailAndPassword,
  deleteUser,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCSuw6wO4aKPQya_vcquaGRKLUNEmjOKec",
  authDomain: "inkflow-55568.firebaseapp.com",
  projectId: "inkflow-55568",
  storageBucket: "inkflow-55568.firebasestorage.app",
  messagingSenderId: "723265387955",
  appId: "1:723265387955:web:561ea76345e4ac3454dfc6",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const TEST_ACCOUNTS = [
  { email: "test.artist.new@inkflow.test", password: "TestPass123!" },
  { email: "test.client.new@inkflow.test", password: "TestPass123!" },
];

for (const { email, password } of TEST_ACCOUNTS) {
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    await deleteUser(cred.user);
    console.log(`✅ Deleted: ${email}`);
  } catch (err) {
    if (err.code === "auth/user-not-found" || err.code === "auth/invalid-credential") {
      console.log(`⏭️  Not found (OK): ${email}`);
    } else {
      console.error(`❌ Error deleting ${email}:`, err.message);
    }
  }
}

console.log("Done. Run maestro tests now.");
process.exit(0);
