import module from "./PricavaGoogleCredentialModule.web";
import type { GoogleCredentialOptions } from "./types";
import { bindSupabase } from "./adapters/supabase-core";
import { bindClerk } from "./adapters/clerk-core";
import { bindFirebase } from "./adapters/firebase-adapter-core";
import {
  signInWithGoogleAuthProvider as exchange,
  type SignInWithGoogleAuthProviderOptions,
} from "./adapters/google-auth-provider-core";
async function request(options: GoogleCredentialOptions) {
  return module.signInAsync({
    webClientId: options.webClientId,
    iosClientId: options.iosClientId,
    nonce: options.nonce,
    androidFlow: options.android?.flow ?? "sign-in-button",
    androidAccountFilter: options.android?.accountFilter ?? "authorized-first",
    androidAutoSelect: options.android?.autoSelect ?? true,
    webAutoSelect: options.web?.autoSelect ?? true,
    webUseFedCm: options.web?.useFedCm ?? true,
    webItpSupport: options.web?.itpSupport ?? true,
  });
}
export const { createSupabaseGoogleAuth, createSupabaseGoogleAuthAdapter } =
  bindSupabase(request);
export const { createClerkGoogleAuth, createClerkGoogleAuthAdapter } =
  bindClerk(request);
export const { createFirebaseGoogleAuthAdapter } = bindFirebase(request);
export function signInWithGoogleAuthProvider<T>(
  options: SignInWithGoogleAuthProviderOptions<T>,
) {
  return exchange({
    ...options,
    requestCredential: options.requestCredential ?? request,
  });
}
