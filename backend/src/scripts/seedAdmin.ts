import { FieldValue } from 'firebase-admin/firestore';

// Loads backend/.env without overriding values already provided by the shell.
// ADMIN_EMAIL and ADMIN_PASSWORD are read only from process.env and never logged.
import '../config/env';
import { getFirebaseAdmin } from '../config/firebase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function safeError(error: unknown, secret: string): string {
  const message = error instanceof Error ? error.message : String(error);
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: unknown }).code ?? '')
    : '';
  const redacted = secret ? message.split(secret).join('[redacted]') : message;
  return code ? `${code}: ${redacted}` : redacted;
}

/**
 * Idempotent secret-free admin bootstrap:
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed:admin
 *
 * Creates or updates the Firebase Auth user named by ADMIN_EMAIL, grants the
 * trusted `admin` / `role: admin` custom claims, and marks its Firestore profile
 * as an admin while preserving all existing profile fields. Never deletes data,
 * never prints the password, and never exposes an admin registration route.
 */
async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim() ?? '';
  const password = process.env.ADMIN_PASSWORD ?? '';

  const missing = [
    !email ? 'ADMIN_EMAIL' : null,
    !password ? 'ADMIN_PASSWORD' : null,
  ].filter((key): key is string => key !== null);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  if (!EMAIL_PATTERN.test(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }
  if (password.length < 6) {
    throw new Error('ADMIN_PASSWORD must be at least 6 characters.');
  }

  const { auth, firestore } = getFirebaseAdmin();
  let user;
  try {
    user = await auth.getUserByEmail(email);
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
    if (code !== 'auth/user-not-found') throw error;
    user = await auth.createUser({ email, password, displayName: 'Administrator' });
  }

  // Keep the Auth password in sync with the operator-provided environment value
  // without deleting or replacing the existing account and its data.
  await auth.updateUser(user.uid, { password });

  await auth.setCustomUserClaims(user.uid, { admin: true, role: 'admin' });
  await firestore
    .collection('users')
    .doc(user.uid)
    .set(
      {
        uid: user.uid,
        email: user.email ?? email,
        role: 'admin',
        isVerified: true,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

  // Force a token refresh on the next sign-in so the new claims are present.
  await auth.revokeRefreshTokens(user.uid);

  console.log(`[agroconnect] admin seed complete (uid: ${user.uid})`);
}

main().catch((error: unknown) => {
  const password = process.env.ADMIN_PASSWORD ?? '';
  console.error(`[agroconnect] admin seed failed: ${safeError(error, password)}`);
  process.exitCode = 1;
});
