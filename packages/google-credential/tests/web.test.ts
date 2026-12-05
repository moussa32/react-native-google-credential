import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleCredentialError } from "../src/errors";
let api: typeof import("../src/PricavaGoogleCredentialModule.web");
let config: any, button: any, moment: any;
let id: any;
const options = {
  webClientId: "client",
  nonce: "hashed-nonce",
  androidFlow: "sign-in-button" as const,
  androidAccountFilter: "all" as const,
  androidAutoSelect: true,
  webAutoSelect: true,
  webUseFedCm: true,
};
const token =
  "header." +
  btoa(
    JSON.stringify({ sub: "123", name: "Example", email: "user@example.test" }),
  ) +
  ".signature";
function container() {
  const div = document.createElement("div");
  document.body.append(div);
  return div;
}
const tick = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  config = button = moment = undefined;
  id = {
    initialize: vi.fn((c) => (config = c)),
    prompt: vi.fn((cb) => (moment = cb)),
    renderButton: vi.fn((el, b) => {
      button = b;
      el.append(document.createElement("button"));
    }),
    cancel: vi.fn(),
    disableAutoSelect: vi.fn(),
  };
  window.google = { accounts: { id } };
  api = await import("../src/PricavaGoogleCredentialModule.web");
});
afterEach(async () => {
  await api.default.clearCredentialStateAsync();
  vi.useRealTimers();
  document.body.replaceChildren();
  document.head.querySelectorAll("script").forEach((s) => s.remove());
  delete window.google;
});

describe("One Tap", () => {
  it("enables ITP by default and preserves token and nonce", async () => {
    const pending = api.default.signInAsync(options);
    await tick();
    expect(config).toMatchObject({
      nonce: "hashed-nonce",
      itp_support: true,
      use_fedcm_for_prompt: true,
    });
    config.callback({ credential: token });
    await expect(pending).resolves.toMatchObject({ idToken: token, id: "123" });
    expect(vi.getTimerCount()).toBe(0);
  });
  it.each([
    ["opt_out_or_no_session", "prompt_unavailable"],
    ["suppressed_by_user", "prompt_unavailable"],
    ["unregistered_origin", "configuration_error"],
    ["user_cancel", "cancelled"],
  ])("classifies %s without rendering fallback UI", async (reason, code) => {
    const pending = api.default.signInAsync(options);
    const result = pending.catch((e) => e);
    await tick();
    moment({ isNotDisplayed: () => true, getNotDisplayedReason: () => reason });
    expect(await result).toMatchObject({ code, reason });
    expect(document.body.childNodes.length).toBe(0);
    expect(id.renderButton).not.toHaveBeenCalled();
  });
  it("allows opting out of ITP support", async () => {
    const pending = api.default.signInAsync({
      ...options,
      webItpSupport: false,
    });
    const result = pending.catch((e) => e);
    await tick();
    expect(config.itp_support).toBe(false);
    await api.default.clearCredentialStateAsync();
    expect(await result).toMatchObject({ code: "cancelled" });
  });
  it("waits for credential callback after credential_returned dismissal, including partial FedCM notifications", async () => {
    const pending = api.default.signInAsync(options);
    await tick();
    moment({});
    moment({
      isDismissedMoment: () => true,
      getDismissedReason: () => "credential_returned",
    });
    config.callback({ credential: token });
    await expect(pending).resolves.toMatchObject({ idToken: token });
  });
  it("does not overwrite an active request's client or nonce", async () => {
    const pending = api.default.signInAsync(options);
    await tick();
    await expect(
      api.default.signInAsync({ ...options, nonce: "different" }),
    ).rejects.toMatchObject({ code: "request_in_progress" });
    expect(id.initialize).toHaveBeenCalledTimes(1);
    config.callback({ credential: token });
    await pending;
  });
  it("times out and ignores late callbacks", async () => {
    const result = api.default.signInAsync(options).catch((e) => e);
    await tick();
    await vi.advanceTimersByTimeAsync(120000);
    expect(await result).toMatchObject({ code: "timeout" });
    config.callback({ credential: token });
    expect(vi.getTimerCount()).toBe(0);
  });
});
describe("official Google button", () => {
  it("renders an explicit button without One Tap and starts timeout only after click", async () => {
    const el = container();
    const result = api.requestGoogleCredentialFromButton(
      { webClientId: "client", nonce: "nonce" },
      el,
      { theme: "filled_black", width: 320 },
    );
    await tick();
    expect(config).toMatchObject({
      nonce: "nonce",
      auto_select: false,
      use_fedcm_for_button: true,
      ux_mode: "popup",
    });
    expect(button).toMatchObject({
      theme: "filled_black",
      width: "320",
      size: "large",
    });
    expect(id.prompt).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(240000);
    expect(vi.getTimerCount()).toBe(0);
    button.click_listener();
    expect(vi.getTimerCount()).toBe(1);
    config.callback({ credential: token });
    await expect(result).resolves.toMatchObject({ idToken: token });
    expect(el.childNodes.length).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("aborts and removes button and listeners without cancelling other requests", async () => {
    const signal = new AbortController();
    const el = container();
    const result = api
      .requestGoogleCredentialFromButton(
        { webClientId: "client" },
        el,
        undefined,
        signal.signal,
      )
      .catch((e) => e);
    await tick();
    signal.abort();
    expect(await result).toMatchObject({ code: "cancelled" });
    expect(el.childNodes.length).toBe(0);
    config.callback({ credential: token });
    expect(vi.getTimerCount()).toBe(0);
  });
  it("reports a clicked button timeout", async () => {
    const result = api
      .requestGoogleCredentialFromButton({ webClientId: "client" }, container())
      .catch((e) => e);
    await tick();
    button.click_listener();
    await vi.advanceTimersByTimeAsync(120000);
    expect(await result).toMatchObject({ code: "timeout" });
  });
  it("rejects invalid presentation options before initializing Google", async () => {
    await expect(
      api.renderGoogleSignInButton(container(), {
        credentialOptions: { webClientId: "client" },
        button: { width: 401 },
        onCredential: vi.fn(),
      }),
    ).rejects.toMatchObject({ code: "configuration_error" });
    expect(id.initialize).not.toHaveBeenCalled();
  });
  it("supports Google's redirect mode with explicit secure server endpoint", async () => {
    const handle = await api.renderGoogleSignInButton(container(), {
      credentialOptions: { webClientId: "client", nonce: "nonce" },
      uxMode: "redirect",
      loginUri: "https://example.test/auth/google",
    });
    expect(config).toMatchObject({
      ux_mode: "redirect",
      login_uri: "https://example.test/auth/google",
      nonce: "nonce",
    });
    handle.destroy();
    await expect(
      api.renderGoogleSignInButton(container(), {
        credentialOptions: { webClientId: "client" },
        uxMode: "redirect",
        loginUri: "http://example.test/auth/google",
      }),
    ).rejects.toMatchObject({ code: "configuration_error" });
  });
});
describe("script lifecycle", () => {
  it("retries a failed library-owned script without a stale promise", async () => {
    delete window.google;
    const first = api
      .requestGoogleCredentialFromButton({ webClientId: "client" }, container())
      .catch((e) => e);
    document
      .getElementById("google-identity-services-script")!
      .dispatchEvent(new Event("error"));
    await expect(first).resolves.toMatchObject({ code: "script_load_failed" });
    const el = container();
    const second = api.requestGoogleCredentialFromButton(
      { webClientId: "client" },
      el,
    );
    window.google = { accounts: { id } };
    document
      .getElementById("google-identity-services-script")!
      .dispatchEvent(new Event("load"));
    await tick();
    config.callback({ credential: token });
    await second;
  });
  it("bounds script load time and releases the active reservation", async () => {
    delete window.google;
    const result = api.default.signInAsync(options).catch((e) => e);
    await vi.advanceTimersByTimeAsync(15000);
    expect(await result).toMatchObject({ code: "script_load_failed" });
    expect(vi.getTimerCount()).toBe(0);
    window.google = { accounts: { id } };
    const next = api.default.signInAsync(options);
    await tick();
    config.callback({ credential: token });
    await next;
  });
});
