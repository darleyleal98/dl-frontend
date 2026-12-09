"use client";

import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

/** App Web Firebase `DL.` — chaves públicas do client SDK. */
const firebaseWebConfig = {
  apiKey: "AIzaSyCNs0YOPev1VoDspgfaGurPqqgHalMbfNY",
  authDomain: "darleyleal.firebaseapp.com",
  projectId: "darleyleal",
  storageBucket: "darleyleal.firebasestorage.app",
  messagingSenderId: "908396789712",
  appId: "1:908396789712:web:0fc2857d930fe8d0cd03d5",
} as const;

export function isFirebaseWebConfigured(): boolean {
  return Boolean(
    firebaseWebConfig.apiKey &&
      firebaseWebConfig.authDomain &&
      firebaseWebConfig.projectId &&
      firebaseWebConfig.appId,
  );
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

export function getFirebaseAuth(): Auth {
  if (!isFirebaseWebConfigured()) {
    throw new Error("Firebase Web não configurado.");
  }
  if (!app) {
    app = getApps().length ? getApps()[0]! : initializeApp({ ...firebaseWebConfig });
  }
  if (!auth) {
    auth = getAuth(app);
  }
  return auth;
}
