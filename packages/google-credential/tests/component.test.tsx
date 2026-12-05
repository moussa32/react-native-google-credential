import { createElement, StrictMode } from "react";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GoogleSignInButton } from "../src/GoogleSignInButton";
import type { GoogleAuthRequestOptions } from "../src/adapters/google-auth-provider-core";
let config: any, id: any;
beforeEach(() => {
  id = {
    initialize: vi.fn((c) => (config = c)),
    renderButton: vi.fn((el, b) => {
      const button = document.createElement("button");
      button.textContent = "Sign in with Google";
      button.onclick = b.click_listener;
      el.append(button);
    }),
    cancel: vi.fn(),
    disableAutoSelect: vi.fn(),
    prompt: vi.fn(),
  };
  window.google = { accounts: { id } };
});
afterEach(() => {
  cleanup();
  delete window.google;
});
const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};
it("renders safely in Strict Mode and handles the official click once", async () => {
  const onSuccess = vi.fn(),
    onError = vi.fn();
  const authenticate = vi.fn(async (request: GoogleAuthRequestOptions) =>
    request.requestCredential!({ webClientId: "client", nonce: "nonce" }),
  );
  render(
    createElement(
      StrictMode,
      null,
      createElement(GoogleSignInButton, { authenticate, onSuccess, onError }),
    ),
  );
  await flush();
  expect(id.initialize).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Sign in with Google" }));
  expect(screen.getByRole("status").textContent).toContain("Connecting");
  await act(async () => {
    config.callback({ credential: "header.e30.signature" });
  });
  expect(onSuccess).toHaveBeenCalledTimes(1);
  expect(onError).not.toHaveBeenCalled();
  expect(id.prompt).not.toHaveBeenCalled();
});
it("cleans up on unmount and suppresses late callbacks", async () => {
  const onSuccess = vi.fn(),
    onError = vi.fn();
  const authenticate = async (request: GoogleAuthRequestOptions) =>
    request.requestCredential!({ webClientId: "client" });
  const view = render(
    createElement(GoogleSignInButton, { authenticate, onSuccess, onError }),
  );
  await flush();
  view.unmount();
  await flush();
  config.callback({ credential: "header.e30.signature" });
  expect(onSuccess).not.toHaveBeenCalled();
  expect(onError).not.toHaveBeenCalled();
});
it("offers an accessible retry for provider failures without a dialog", async () => {
  let calls = 0;
  const authenticate = async (request: GoogleAuthRequestOptions) => {
    if (!calls++) throw new Error("provider detail");
    return request.requestCredential!({ webClientId: "client" });
  };
  const onError = vi.fn();
  render(
    createElement(GoogleSignInButton, {
      authenticate,
      onSuccess: vi.fn(),
      onError,
    }),
  );
  await flush();
  expect(screen.getByRole("alert").textContent).toBe(
    "Could not continue with Google.",
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await flush();
  expect(
    screen.getByRole("button", { name: "Sign in with Google" }),
  ).toBeTruthy();
  expect(onError).toHaveBeenCalledTimes(1);
});
