import { createHash, webcrypto } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.stubGlobal("crypto", webcrypto);
const native = vi.hoisted(() => ({
  isAvailableAsync: vi.fn(async () => true),
  signInAsync: vi.fn(async () => ({ idToken: "google-token" })),
  clearCredentialStateAsync: vi.fn(async () => {}),
}));
vi.mock("../src/PricavaGoogleCredentialModule", () => ({ default: native }));
vi.mock("@react-native-firebase/auth", () => ({
  GoogleAuthProvider: { credential: vi.fn((token) => ({ token })) },
  signInWithCredential: vi.fn(async (auth, credential) => ({
    auth,
    credential,
  })),
}));
import {
  signInWithGoogleCredential,
  resolveGoogleCredentialOptions,
} from "../src/index";
import {
  createSupabaseGoogleAuth,
  createSupabaseGoogleAuthAdapter,
} from "../src/adapters/supabase";
import {
  createFirebaseGoogleAuth,
  createFirebaseGoogleAuthAdapter,
} from "../src/adapters/firebase";
import {
  createClerkGoogleAuth,
  createClerkGoogleAuthAdapter,
} from "../src/adapters/clerk";
import { signInWithGoogleAuthProvider } from "../src/adapters/google-auth-provider";
const credentialOptions = {
  webClientId: "web-client",
  iosClientId: "ios-client",
  android: { flow: "credential" as const },
  web: { itpSupport: false },
};
beforeEach(() => {
  vi.clearAllMocks();
});
describe("native API compatibility", () => {
  it("preserves platform options and existing no-argument calls", async () => {
    await signInWithGoogleCredential(credentialOptions);
    expect(native.signInAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        webClientId: "web-client",
        iosClientId: "ios-client",
        androidFlow: "credential",
        webItpSupport: false,
      }),
    );
    expect(
      resolveGoogleCredentialOptions({ webClientId: "client" }),
    ).toMatchObject({
      androidFlow: "sign-in-button",
      androidAccountFilter: "authorized-first",
      androidAutoSelect: true,
      webAutoSelect: true,
      webUseFedCm: true,
      webItpSupport: true,
    });
  });
  it("preserves native acquisition errors", async () => {
    const error = Object.assign(new Error("Native failure"), {
      code: "ERR_GOOGLE_CREDENTIAL_REQUEST",
    });
    native.signInAsync.mockRejectedValueOnce(error);
    await expect(signInWithGoogleCredential(credentialOptions)).rejects.toBe(
      error,
    );
  });
});
describe("all adapters", () => {
  it("keeps Supabase's default exchange and matching nonce pair", async () => {
    const exchange = vi.fn(async (input) => input);
    const auth = createSupabaseGoogleAuth({
      supabase: { auth: { signInWithIdToken: exchange } },
      ...credentialOptions,
    });
    const result = await auth();
    expect(result.provider).toBe("google");
    expect(result.token).toBe("google-token");
    expect(native.signInAsync.mock.calls[0][0].nonce).toBe(
      createHash("sha256").update(result.nonce).digest("hex"),
    );
  });
  it("uses requested acquisition strategy while keeping nonce generation inside Supabase adapter", async () => {
    const exchange = vi.fn(async (input) => input);
    const requestCredential = vi.fn(async (options) => ({
      idToken: "button-token",
      ...options,
    }));
    const auth = createSupabaseGoogleAuthAdapter({
      credentialOptions,
      exchangeGoogleIdToken: exchange,
    });
    const result = await auth({ requestCredential });
    expect(result.idToken).toBe("button-token");
    expect(requestCredential.mock.calls[0][0].nonce).toBe(
      createHash("sha256").update(result.nonce).digest("hex"),
    );
    expect(native.signInAsync).not.toHaveBeenCalled();
  });
  it("preserves Firebase SDK and generic factory behavior", async () => {
    const sdkAuth = await createFirebaseGoogleAuth({
      auth: {} as any,
      ...credentialOptions,
    })();
    expect(sdkAuth).toMatchObject({ credential: { token: "google-token" } });
    const factory = vi.fn((idToken) => ({ idToken }));
    const exchange = vi.fn(async (credential) => credential);
    const auth = createFirebaseGoogleAuthAdapter({
      credentialOptions,
      createGoogleCredential: factory,
      signInWithCredential: exchange,
    });
    expect(
      await auth({
        requestCredential: async () => ({ idToken: "button-token" }) as any,
      }),
    ).toEqual({ idToken: "button-token" });
  });
  it("preserves Clerk method binding and callback options", async () => {
    const clerk = {
      prefix: "bound",
      async authenticateWithGoogleOneTap({ token }: { token: string }) {
        return this.prefix + token;
      },
      async handleGoogleOneTapCallback(
        result: string,
        options?: { returnTo: string },
      ) {
        return { result, options };
      },
    };
    const auth = createClerkGoogleAuth({
      clerk,
      callbackOptions: { returnTo: "/library" },
      ...credentialOptions,
    });
    expect(
      await auth({
        requestCredential: async () => ({ idToken: "button-token" }) as any,
      }),
    ).toEqual({
      result: "boundbutton-token",
      options: { returnTo: "/library" },
    });
    const generic = createClerkGoogleAuthAdapter({
      credentialOptions,
      authenticateWithGoogleOneTap: async (input) => input.token,
    });
    expect(await generic()).toBe("google-token");
  });
  it("leaves provider errors intact and never exchanges a failed credential", async () => {
    const providerError = new Error("provider failure");
    await expect(
      signInWithGoogleAuthProvider({
        credentialOptions,
        requestCredential: async () => ({ idToken: "token" }) as any,
        exchangeCredential: async () => {
          throw providerError;
        },
      }),
    ).rejects.toBe(providerError);
    const exchange = vi.fn();
    const acquisitionError = new Error("acquisition failure");
    await expect(
      signInWithGoogleAuthProvider({
        credentialOptions,
        requestCredential: async () => {
          throw acquisitionError;
        },
        exchangeCredential: exchange,
      }),
    ).rejects.toBe(acquisitionError);
    expect(exchange).not.toHaveBeenCalled();
  });
  it("creates a fresh nonce for each attempt", async () => {
    const acquire = vi.fn(async () => ({ idToken: "token" }) as any);
    const auth = createSupabaseGoogleAuthAdapter({
      credentialOptions,
      exchangeGoogleIdToken: async (input) => input,
    });
    await auth({ requestCredential: acquire });
    await auth({ requestCredential: acquire });
    expect(acquire.mock.calls[0][0].nonce).not.toEqual(
      acquire.mock.calls[1][0].nonce,
    );
  });
});
