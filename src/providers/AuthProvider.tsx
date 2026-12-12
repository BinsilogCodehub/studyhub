"use client";

import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "error";

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    switch (error.code) {
      case "auth/email-already-in-use":
        return "An account with this email already exists. Try signing in instead.";
      case "auth/invalid-credential":
      case "auth/user-not-found":
      case "auth/wrong-password":
        return "The email or password is incorrect.";
      case "auth/invalid-email":
        return "Enter a valid email address.";
      case "auth/weak-password":
        return "Choose a password with at least 6 characters.";
      case "auth/too-many-requests":
        return "Too many attempts. Wait a little and try again.";
      case "auth/operation-not-allowed":
        return "Email/password sign-in is disabled. Enable it in Firebase Authentication settings.";
      case "auth/network-request-failed":
        return "A network error interrupted the request. Check your connection and try again.";
    }
  }
  return error instanceof Error ? error.message : "Authentication failed. Please try again.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    void Promise.resolve().then(() => {
      if (!active) return;
      try {
        unsubscribe = onAuthStateChanged(
          getFirebaseAuth(),
          (nextUser) => {
            if (!active) return;
            setUser(nextUser);
            setStatus(nextUser ? "authenticated" : "unauthenticated");
            setError(null);
          },
          (authError) => {
            if (!active) return;
            setError(getErrorMessage(authError));
            setStatus("error");
          },
        );
      } catch (authError) {
        if (!active) return;
        setError(getErrorMessage(authError));
        setStatus("error");
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    await setPersistence(auth, browserLocalPersistence);
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const register = useCallback(async (fullName: string, email: string, password: string) => {
    const auth = getFirebaseAuth();
    await setPersistence(auth, browserLocalPersistence);
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const name = fullName.trim();
    try {
      await setDoc(doc(getFirebaseDb(), "users", credential.user.uid), {
        uid: credential.user.uid,
        fullName: name,
        email: credential.user.email ?? email.trim(),
        createdAt: new Date().toISOString(),
      });
    } catch (profileError) {
      throw new Error(
        `Your account was created, but its profile could not be saved: ${getErrorMessage(profileError)}`,
      );
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(getFirebaseAuth());
  }, []);

  const value = useMemo(
    () => ({ user, status, error, signIn, register, signOutUser }),
    [user, status, error, signIn, register, signOutUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider.");
  return context;
}
