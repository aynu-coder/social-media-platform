import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type UserCredential,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

// Ensure auth session persists across reloads in all browsers & standalone PWAs
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Ignore persistence errors in restricted private browsing modes
});

function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function formatFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window closed before completing. You can also register or sign in with email above.';
  }
  if (code === 'auth/unauthorized-domain') {
    return `Google Sign-In is not enabled for ${hostname} yet. Please use Email & Password above, or add ${hostname} to Firebase Authorized Domains.`;
  }
  if (code === 'auth/web-storage-unsupported' || code === 'auth/operation-not-supported-in-this-environment') {
    return 'This browser blocked Google Sign-In storage. Please use Email & Password above instead.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error reaching Google Sign-In. Please check your connection or use Email & Password above.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the Google popup. Please allow popups or use Email & Password above.';
  }
  return `Google Sign-In could not complete${code ? ` (${code})` : ''}. Please use Email & Password above or try again.`;
}

export async function signInWithGoogle() {
  if (isStandalonePWA()) {
    await signInWithRedirect(auth, googleAuthProvider);
    return null;
  }

  try {
    return await signInWithPopup(auth, googleAuthProvider);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/cancelled-popup-request'
    ) {
      await signInWithRedirect(auth, googleAuthProvider);
      return null;
    }
    throw err;
  }
}

export async function completeGoogleRedirectSignIn(): Promise<{
  result: UserCredential | null;
  error: string | null;
}> {
  try {
    const result = await getRedirectResult(auth);
    return { result, error: null };
  } catch (err) {
    return { result: null, error: formatFirebaseAuthError(err) };
  }
}

export const logOut = () => signOut(auth);

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('X-Requested-With', 'HerCircle');
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers, credentials: 'include' });
}
