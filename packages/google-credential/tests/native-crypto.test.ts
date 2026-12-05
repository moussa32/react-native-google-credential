// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createHash, webcrypto } from "node:crypto";
import { transpileModule, ModuleKind } from "typescript";
import { expect, it, vi } from "vitest";
const source = readFileSync(
  new URL("../src/adapters/native-nonce-crypto.ts", import.meta.url),
  "utf8",
);
const code = transpileModule(source, {
  compilerOptions: { module: ModuleKind.CommonJS },
}).outputText;
it("keeps Expo Crypto fallback for Hermes runtimes without Web Crypto", async () => {
  const expo = {
    getRandomBytes: vi.fn((n) => new Uint8Array(n).fill(42)),
    CryptoDigestAlgorithm: { SHA256: "SHA256" },
    CryptoEncoding: { HEX: "hex" },
    digestStringAsync: vi.fn(async (_algorithm, value) =>
      createHash("sha256").update(value).digest("hex"),
    ),
  };
  const exports: any = {};
  runInNewContext(code, { exports, Uint8Array, require: () => expo });
  const crypto = exports.nativeNonceCrypto;
  expect(crypto.getRandomBytes(32)).toHaveLength(32);
  expect(await crypto.sha256Hex("nonce")).toBe(
    createHash("sha256").update("nonce").digest("hex"),
  );
  expect(expo.getRandomBytes).toHaveBeenCalledTimes(1);
});
it("uses platform Web Crypto when available without loading Expo", async () => {
  const require = vi.fn();
  const exports: any = {};
  runInNewContext(code, {
    exports,
    Uint8Array,
    TextEncoder,
    crypto: webcrypto,
    require,
  });
  expect(exports.nativeNonceCrypto.getRandomBytes(32)).toHaveLength(32);
  expect(await exports.nativeNonceCrypto.sha256Hex("nonce")).toBe(
    createHash("sha256").update("nonce").digest("hex"),
  );
  expect(require).not.toHaveBeenCalled();
});
