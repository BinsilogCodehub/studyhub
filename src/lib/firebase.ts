import { getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

function requireFirebaseConfig(name: string, value: string | undefined): string {
  const configValue = value?.trim();
  if (!configValue || configValue === "replace-with-your-firebase-web-api-key") {
    throw new Error(
      `Missing Firebase configuration: set ${name} in the project-root .env.local file. ` +
        "Retrieve the Firebase Web API key from Firebase Console; do not use a placeholder.",
    );
  }
  return configValue;
}

const firebaseConfig = {
  apiKey: requireFirebaseConfig(
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  ),
  authDomain: requireFirebaseConfig(
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  ),
  projectId: requireFirebaseConfig(
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  ),
  storageBucket: requireFirebaseConfig(
    "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  ),
  messagingSenderId: requireFirebaseConfig(
    "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  ),
  appId: requireFirebaseConfig(
    "NEXT_PUBLIC_FIREBASE_APP_ID",
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  ),
};

export const app = getApps().find((firebaseApp) => firebaseApp.name === "[DEFAULT]") ??
  initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export function getFirebaseAuth() {
  return auth;
}

export function getFirebaseDb() {
  return db;
}
