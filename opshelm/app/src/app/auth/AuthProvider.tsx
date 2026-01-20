import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
} from 'firebase/auth';
import type { User, UserCredential } from 'firebase/auth';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { auth, firebaseInitError, firebaseReady } from '../firebase/firebase';

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  ready: boolean;
  initError: Error | null;
  signInWithGoogle: () => Promise<UserCredential>;
  signInWithEmail: (email: string, password: string) => Promise<UserCredential>;
  signUpWithEmail: (email: string, password: string) => Promise<UserCredential>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth) {
      setUser(null);
      setLoading(false);
      return;
    }
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      ready: firebaseReady,
      initError: firebaseInitError,
      signInWithGoogle: async () => {
        if (!auth) throw firebaseInitError ?? new Error('Firebase is not configured.');
        const provider = new GoogleAuthProvider();
        return await signInWithPopup(auth, provider);
      },
      signInWithEmail: async (email: string, password: string) => {
        if (!auth) throw firebaseInitError ?? new Error('Firebase is not configured.');
        return await signInWithEmailAndPassword(auth, email, password);
      },
      signUpWithEmail: async (email: string, password: string) => {
        if (!auth) throw firebaseInitError ?? new Error('Firebase is not configured.');
        return await createUserWithEmailAndPassword(auth, email, password);
      },
      signOut: async () => {
        if (!auth) return;
        await fbSignOut(auth);
      },
    }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

