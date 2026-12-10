import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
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

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

// Validation helpers synchronized verbatim with firebase-blueprint.json & firestore.rules
export const PLAYER_CODE_REGEX = /^WG-[A-Z0-9]{4,9}$/;
export const PHOTO_URL_REGEX = /^(|https:\/\/.*)$/;
export const MAX_DISPLAY_NAME_LENGTH = 40;
export const MAX_PHOTO_URL_LENGTH = 512;
export const MAX_EMAIL_LENGTH = 160;
export const MAX_SCORE_VALUE = 10000000;
export const MAX_LEVEL_VALUE = 500;

export function derivePlayerCode(uid: string): string {
  const cleaned = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = (cleaned.slice(0, 6) || 'PLAYER').padEnd(6, '0');
  const candidate = `WG-${suffix}`;
  return PLAYER_CODE_REGEX.test(candidate) ? candidate : 'WG-000000';
}

export function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, MAX_DISPLAY_NAME_LENGTH);
  return cleaned.length > 0 ? cleaned : 'Player';
}

export function sanitizePhotoURL(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim().slice(0, MAX_PHOTO_URL_LENGTH);
  return PHOTO_URL_REGEX.test(trimmed) ? trimmed : '';
}

export function sanitizeEmail(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim().slice(0, MAX_EMAIL_LENGTH);
  return trimmed.length >= 3 ? trimmed : 'player@wasifgame.app';
}
