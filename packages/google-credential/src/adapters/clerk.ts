import { nativeNonceCrypto } from "./native-nonce-crypto";
import { signInWithGoogleCredential } from "../index";
import { bindClerk } from "./clerk-core";
export type * from "./clerk-core";
export const { createClerkGoogleAuthAdapter, createClerkGoogleAuth } =
  bindClerk(signInWithGoogleCredential, nativeNonceCrypto);
