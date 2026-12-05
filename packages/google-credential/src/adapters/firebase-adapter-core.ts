import type { GoogleCredentialOptions } from "../types";
import {
  signInWithGoogleAuthProvider,
  type GoogleAuthRequestOptions,
  type GoogleCredentialRequest,
  type NonceCrypto,
} from "./google-auth-provider-core";

export type FirebaseGoogleCredentialFactory<TCredential> = (
  idToken: string,
) => TCredential;

export type FirebaseCredentialSignIn<TCredential, TResult> = (
  credential: TCredential,
) => Promise<TResult>;

export type FirebaseGoogleAuthAdapterOptions<TCredential, TResult> = {
  credentialOptions: GoogleCredentialOptions;
  createGoogleCredential: FirebaseGoogleCredentialFactory<TCredential>;
  signInWithCredential: FirebaseCredentialSignIn<TCredential, TResult>;
};

export function bindFirebase(
  defaultRequest: GoogleCredentialRequest,
  nonceCrypto?: NonceCrypto,
) {
  function createFirebaseGoogleAuthAdapter<TCredential, TResult>({
    credentialOptions,
    createGoogleCredential,
    signInWithCredential,
  }: FirebaseGoogleAuthAdapterOptions<TCredential, TResult>) {
    return function signInWithGoogleUsingFirebase(
      request?: GoogleAuthRequestOptions,
    ) {
      return signInWithGoogleAuthProvider(
        {
          credentialOptions,
          requestCredential: request?.requestCredential ?? defaultRequest,
          exchangeCredential: ({ idToken }) => {
            const googleCredential = createGoogleCredential(idToken);

            return signInWithCredential(googleCredential);
          },
        },
        nonceCrypto,
      );
    };
  }

  return { createFirebaseGoogleAuthAdapter };
}
