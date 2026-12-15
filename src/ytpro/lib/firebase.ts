import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  getRedirectResult,
  signInWithPopup,
  signOut,
  type UserCredential,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../../firebase-applet-config.json';
import {
  getCachedAccessToken,
  setCachedAccessToken,
  signOutGoogleYouTube,
} from '../../services/googleYouTubeAuth';
import {
  classifyGoogleAuthError,
  type ClassifiedGoogleAuthError,
} from './googleAuthHelpers';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const firestoreDatabaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const db = firestoreDatabaseId ? getFirestore(app, firestoreDatabaseId) : getFirestore(app);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('https://www.googleapis.com/auth/youtube.readonly');
googleProvider.addScope('profile');
googleProvider.addScope('email');
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface RealGoogleSignInOutcome {
  uid: string;
  name: string;
  email: string;
  photoURL?: string;
  accessToken: string | null;
  source: 'firebase';
}

export function extractGoogleAccessToken(cred: UserCredential | null): string | null {
  if (!cred) return null;
  const oauth = GoogleAuthProvider.credentialFromResult(cred);
  return oauth?.accessToken ?? null;
}

export function getInMemoryGoogleAccessToken(): string | null {
  return getCachedAccessToken();
}

export async function checkGoogleRedirectSignIn(): Promise<RealGoogleSignInOutcome | null> {
  try {
    const res = await getRedirectResult(auth);
    if (!res?.user) return null;
    const accessToken = extractGoogleAccessToken(res);
    if (accessToken) {
      setCachedAccessToken(accessToken);
    }
    return {
      uid: res.user.uid,
      name: res.user.displayName || 'Google User',
      email: res.user.email || '',
      photoURL: res.user.photoURL || undefined,
      accessToken,
      source: 'firebase',
    };
  } catch {
    return null;
  }
}

/**
 * 100% Real Google Account + YouTube Sign-In.
 * CRITICAL: Calls signInWithPopup synchronously on the click gesture with ZERO
 * preceding await statements so browsers and mobile Chrome do not block the popup.
 * Never triggers signInWithRedirect inside embedded preview frames.
 */
export function signInWithGoogleAccount(): Promise<RealGoogleSignInOutcome> {
  const popupPromise = signInWithPopup(auth, googleProvider);
  return popupPromise.then((cred) => {
    const accessToken = extractGoogleAccessToken(cred);
    if (accessToken) {
      setCachedAccessToken(accessToken);
    }
    return {
      uid: cred.user.uid,
      name: cred.user.displayName || 'Google User',
      email: cred.user.email || '',
      photoURL: cred.user.photoURL || undefined,
      accessToken,
      source: 'firebase',
    };
  });
}

export async function signOutGoogleAccount() {
  setCachedAccessToken(null);
  await Promise.allSettled([signOut(auth), signOutGoogleYouTube()]);
}

export function getGoogleAuthErrorDetails(err: unknown): ClassifiedGoogleAuthError {
  return classifyGoogleAuthError(err);
}

export function formatGoogleAuthError(err: unknown): string {
  return classifyGoogleAuthError(err).message;
}
