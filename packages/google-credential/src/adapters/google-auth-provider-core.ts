import type { GoogleCredentialOptions, GoogleCredentialResult } from "../types";

const BASE64_URL_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export type NonceCrypto = {
  getRandomBytes(byteCount: number): Uint8Array;
  sha256Hex(value: string): Promise<string>;
};
const browserNonceCrypto: NonceCrypto = {
  getRandomBytes(byteCount) {
    if (!globalThis.crypto?.getRandomValues)
      throw new Error(
        "Google credential sign-in requires a secure context with Web Crypto.",
      );
    return globalThis.crypto.getRandomValues(new Uint8Array(byteCount));
  },
  async sha256Hex(value) {
    if (!globalThis.crypto?.subtle)
      throw new Error(
        "Google credential sign-in requires a secure context with Web Crypto.",
      );
    const digest = await globalThis.crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(value),
    );
    return Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  },
};

export type GoogleAuthProviderExchangeInput = {
  credential: GoogleCredentialResult;
  idToken: string;
  nonce: string;
};

export type GoogleAuthProviderExchange<TResult> = (
  input: GoogleAuthProviderExchangeInput,
) => Promise<TResult>;

export type SignInWithGoogleAuthProviderOptions<TResult> = {
  credentialOptions: GoogleCredentialOptions;
  exchangeCredential: GoogleAuthProviderExchange<TResult>;
  requestCredential?: GoogleCredentialRequest;
};

/** Optional acquisition strategy; the adapter still owns nonce generation. */
export type GoogleCredentialRequest = (
  options: GoogleCredentialOptions,
) => Promise<GoogleCredentialResult>;

export type GoogleAuthRequestOptions = {
  requestCredential?: GoogleCredentialRequest;
};

function toBase64Url(bytes: Uint8Array) {
  let output = "";

  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    const hasSecond = index + 1 < bytes.length;
    const hasThird = index + 2 < bytes.length;
    const chunk = (first << 16) | ((second ?? 0) << 8) | (third ?? 0);

    output += BASE64_URL_ALPHABET[(chunk >> 18) & 63];
    output += BASE64_URL_ALPHABET[(chunk >> 12) & 63];

    if (hasSecond) {
      output += BASE64_URL_ALPHABET[(chunk >> 6) & 63];
    }

    if (hasThird) {
      output += BASE64_URL_ALPHABET[chunk & 63];
    }
  }

  return output;
}

async function createOidcNoncePair(crypto: NonceCrypto) {
  const nonce = toBase64Url(crypto.getRandomBytes(32));
  const hashedNonce = await crypto.sha256Hex(nonce);

  return { nonce, hashedNonce };
}

export async function signInWithGoogleAuthProvider<TResult>(
  {
    credentialOptions,
    exchangeCredential,
    requestCredential,
  }: SignInWithGoogleAuthProviderOptions<TResult>,
  crypto: NonceCrypto = browserNonceCrypto,
) {
  if (!requestCredential)
    throw new Error("A Google credential request strategy is required.");
  const { nonce, hashedNonce } = await createOidcNoncePair(crypto);
  const credential = await requestCredential({
    ...credentialOptions,
    nonce: credentialOptions.nonce ?? hashedNonce,
  });

  return exchangeCredential({
    credential,
    idToken: credential.idToken,
    nonce,
  });
}
