import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';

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

const envApiKey = (import.meta.env.VITE_FIREBASE_API_KEY || '').trim();
const envDatabaseId = (import.meta.env.VITE_FIREBASE_DATABASE_ID || '').trim();

export const firebaseConfig = {
  apiKey: envApiKey,
  authDomain: 'smart-site-inspector.firebaseapp.com',
  projectId: 'smart-site-inspector',
  storageBucket: 'smart-site-inspector.firebasestorage.app',
  messagingSenderId: '125761592240',
  appId: '1:125761592240:web:8d983a58d093de41469475',
  measurementId: 'G-YQCM0350BW',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.apiKey !== 'YOUR_FIREBASE_API_KEY' &&
    firebaseConfig.projectId
);

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;

if (isFirebaseConfigured) {
  try {
    appInstance = initializeApp(firebaseConfig);
    try {
      dbInstance = envDatabaseId
        ? initializeFirestore(
            appInstance,
            { experimentalAutoDetectLongPolling: true },
            envDatabaseId
          )
        : initializeFirestore(appInstance, {
            experimentalAutoDetectLongPolling: true,
          });
    } catch {
      dbInstance = envDatabaseId
        ? getFirestore(appInstance, envDatabaseId)
        : getFirestore(appInstance);
    }
    authInstance = getAuth(appInstance);
  } catch (error) {
    console.warn('Firebase initialization notice:', error);
    appInstance = null;
    dbInstance = null;
    authInstance = null;
  }
}

export const app: FirebaseApp | null = appInstance;
export const db: Firestore | null = dbInstance;
export const auth: Auth | null = authInstance;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn('Firestore Operation Notice:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!isFirebaseConfigured || !db) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn(
        'Firestore connectivity notice: unable to reach Firestore for smart-site-inspector (verify Firestore Database is created and reachable).'
      );
    }
  }
}

if (typeof window !== 'undefined' && isFirebaseConfigured) {
  void testConnection();
}
