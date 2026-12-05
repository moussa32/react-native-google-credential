import type { GoogleCredentialOptions } from "../types";
import {
  signInWithGoogleAuthProvider,
  type GoogleAuthRequestOptions,
  type GoogleCredentialRequest,
  type NonceCrypto,
} from "./google-auth-provider-core";

export type SupabaseGoogleIdTokenExchange<TResult> = (input: {
  idToken: string;
  nonce: string;
}) => Promise<TResult>;

export type SupabaseGoogleAuthAdapterOptions<TResult> = {
  credentialOptions: GoogleCredentialOptions;
  exchangeGoogleIdToken: SupabaseGoogleIdTokenExchange<TResult>;
};

export type SupabaseAuthClient<TResult> = {
  auth: {
    signInWithIdToken(input: {
      provider: "google";
      token: string;
      nonce: string;
    }): Promise<TResult>;
  };
};

export type SupabaseGoogleAuthOptions<TResult> = GoogleCredentialOptions & {
  supabase: SupabaseAuthClient<TResult>;
};

export function bindSupabase(
  defaultRequest: GoogleCredentialRequest,
  nonceCrypto?: NonceCrypto,
) {
  function createSupabaseGoogleAuthAdapter<TResult>({
    credentialOptions,
    exchangeGoogleIdToken,
  }: SupabaseGoogleAuthAdapterOptions<TResult>) {
    return function signInWithGoogleUsingSupabase(
      request?: GoogleAuthRequestOptions,
    ) {
      return signInWithGoogleAuthProvider(
        {
          credentialOptions,
          requestCredential: request?.requestCredential ?? defaultRequest,
          exchangeCredential: ({ idToken, nonce }) =>
            exchangeGoogleIdToken({
              idToken,
              nonce,
            }),
        },
        nonceCrypto,
      );
    };
  }

  function createSupabaseGoogleAuth<TResult>({
    supabase,
    ...credentialOptions
  }: SupabaseGoogleAuthOptions<TResult>) {
    return createSupabaseGoogleAuthAdapter({
      credentialOptions,
      exchangeGoogleIdToken: ({ idToken, nonce }) =>
        supabase.auth.signInWithIdToken({
          provider: "google",
          token: idToken,
          nonce,
        }),
    });
  }

  return { createSupabaseGoogleAuthAdapter, createSupabaseGoogleAuth };
}
