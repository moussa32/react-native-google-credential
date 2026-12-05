import {
  GoogleAuthProvider,
  signInWithCredential,
} from "@react-native-firebase/auth";
import type { GoogleCredentialOptions } from "../types";

type FirebaseSignInWithCredential = typeof signInWithCredential;
type FirebaseAuth = Parameters<FirebaseSignInWithCredential>[0];
type FirebaseAuthCredential = Parameters<FirebaseSignInWithCredential>[1];
type FirebaseUserCredential = Awaited<ReturnType<FirebaseSignInWithCredential>>;

export * from "./firebase-adapter";
import { createFirebaseGoogleAuthAdapter } from "./firebase-adapter";

export type FirebaseGoogleAuthOptions = GoogleCredentialOptions & {
  auth: FirebaseAuth;
};

export function createFirebaseGoogleAuth({
  auth,
  ...credentialOptions
}: FirebaseGoogleAuthOptions) {
  return createFirebaseGoogleAuthAdapter<
    FirebaseAuthCredential,
    FirebaseUserCredential
  >({
    credentialOptions,
    createGoogleCredential: (idToken) => GoogleAuthProvider.credential(idToken),
    signInWithCredential: (credential) =>
      signInWithCredential(auth, credential),
  });
}
