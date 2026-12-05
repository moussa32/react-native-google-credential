// @vitest-environment node
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { GoogleSignInButton, renderGoogleSignInButton } from "../src/web";
it("imports the browser entry point and renders on a server without any native modules or DOM", () => {
  const authenticate = vi.fn();
  const html = renderToString(
    createElement(GoogleSignInButton, { authenticate, onSuccess: vi.fn() }),
  );
  expect(html).toContain("Loading Google sign-in");
  expect(authenticate).not.toHaveBeenCalled();
});
it("rejects browser credential acquisition on a server with a structured error", async () => {
  await expect(
    renderGoogleSignInButton({} as any, {
      credentialOptions: { webClientId: "client" },
      onCredential: vi.fn(),
    }),
  ).rejects.toMatchObject({ code: "unavailable" });
});
