type ExpoCryptoModule = {
  CryptoDigestAlgorithm: {
    SHA256: string;
  };
  CryptoEncoding: {
    HEX: string;
  };
  digestStringAsync(
    algorithm: string,
    value: string,
    options: { encoding: string },
  ): Promise<string>;
  getRandomBytes(byteCount: number): Uint8Array;
};

type OptionalRequire = (id: string) => unknown;

declare const require: OptionalRequire | undefined;

function getExpoCrypto() {
  if (typeof require !== "function") {
    return null;
  }

  try {
    return require("expo-crypto") as ExpoCryptoModule;
  } catch {
    return null;
  }
}

function getRandomBytes(byteCount: number) {
  const bytes = new Uint8Array(byteCount);
  const webCrypto = globalThis.crypto;

  if (webCrypto?.getRandomValues) {
    webCrypto.getRandomValues(bytes);
    return bytes;
  }

  const expoCrypto = getExpoCrypto();

  if (expoCrypto) {
    return expoCrypto.getRandomBytes(byteCount);
  }

  throw new Error(
    "Google auth provider adapter requires crypto.getRandomValues or expo-crypto.",
  );
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Hex(value: string) {
  const subtle = globalThis.crypto?.subtle;

  if (subtle) {
    const encodedValue = new TextEncoder().encode(value);
    const digest = await subtle.digest("SHA-256", encodedValue);

    return toHex(new Uint8Array(digest));
  }

  const expoCrypto = getExpoCrypto();

  if (expoCrypto) {
    return expoCrypto.digestStringAsync(
      expoCrypto.CryptoDigestAlgorithm.SHA256,
      value,
      { encoding: expoCrypto.CryptoEncoding.HEX },
    );
  }

  throw new Error(
    "Google auth provider adapter requires crypto.subtle.digest or expo-crypto.",
  );
}

export const nativeNonceCrypto = { getRandomBytes, sha256Hex };
