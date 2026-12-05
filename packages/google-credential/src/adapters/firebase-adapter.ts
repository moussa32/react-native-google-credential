import { nativeNonceCrypto } from "./native-nonce-crypto";
import { signInWithGoogleCredential } from "../index";
import { bindFirebase } from "./firebase-adapter-core";
export type * from "./firebase-adapter-core";
export const { createFirebaseGoogleAuthAdapter } = bindFirebase(
  signInWithGoogleCredential,
);
