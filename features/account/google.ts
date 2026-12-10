"use client";

import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { sessionFromFirebase } from "@/features/account/api";
import { getFirebaseAuth, isFirebaseWebConfigured } from "@/shared/firebase/client";
import { persistAuth, type StoredAccount } from "@/shared/api/storage";

/**
 * O Firebase só autentica e entrega o ID token. Nome, e-mail e papel vêm do `user`
 * devolvido pela API. Erros seguem crus para `googleLoginError`.
 */
export async function loginWithGoogle(): Promise<StoredAccount> {
  if (!isFirebaseWebConfigured()) {
    throw new Error("Entrada com Google indisponível neste ambiente.");
  }

  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  provider.addScope("email");
  provider.addScope("profile");

  try {
    const result = await signInWithPopup(auth, provider);
    const idToken = await result.user.getIdToken();
    const session = await sessionFromFirebase(idToken);
    return persistAuth(session, { provider: "google" });
  } catch (error) {
    try {
      await signOut(auth);
    } catch {
      // a sessão do Google não pode ficar aberta sem sessão na loja
    }
    throw error;
  }
}

export async function logoutFirebase(): Promise<void> {
  if (!isFirebaseWebConfigured()) return;
  try {
    await signOut(getFirebaseAuth());
  } catch {
    // ignore
  }
}
