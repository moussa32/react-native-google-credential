import { nativeNonceCrypto } from "./native-nonce-crypto";
import { signInWithGoogleCredential } from "../index";
import { bindSupabase } from "./supabase-core";
export type * from "./supabase-core";
export const { createSupabaseGoogleAuthAdapter, createSupabaseGoogleAuth } =
  bindSupabase(signInWithGoogleCredential, nativeNonceCrypto);
