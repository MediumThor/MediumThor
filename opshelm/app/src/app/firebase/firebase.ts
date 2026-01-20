import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

function readEnv(key: string): string | undefined {
  const value = (import.meta.env as Record<string, unknown>)[key];
  if (typeof value === 'string' && value.trim()) return value;
  return undefined;
}

const requiredKeys = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

const missing = requiredKeys.filter((k) => !readEnv(k));

export const firebaseInitError =
  missing.length > 0
    ? new Error(`Missing Firebase env vars: ${missing.join(', ')}. Add them to .env.local (see env.example).`)
    : null;

export const firebaseReady = firebaseInitError === null;

const app = firebaseReady
  ? initializeApp({
      apiKey: readEnv('VITE_FIREBASE_API_KEY')!,
      authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN')!,
      projectId: readEnv('VITE_FIREBASE_PROJECT_ID')!,
      storageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET')!,
      messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID')!,
      appId: readEnv('VITE_FIREBASE_APP_ID')!,
      measurementId: readEnv('VITE_FIREBASE_MEASUREMENT_ID'),
    })
  : null;

export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

