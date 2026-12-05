import { signInWithGoogleCredential } from "../index";
import {
  signInWithGoogleAuthProvider as exchange,
  type SignInWithGoogleAuthProviderOptions,
} from "./google-auth-provider-core";
import { nativeNonceCrypto } from "./native-nonce-crypto";
export * from "./google-auth-provider-core";
export function signInWithGoogleAuthProvider<TResult>(
  options: SignInWithGoogleAuthProviderOptions<TResult>,
) {
  return exchange(
    {
      ...options,
      requestCredential:
        options.requestCredential ?? signInWithGoogleCredential,
    },
    nativeNonceCrypto,
  );
}
