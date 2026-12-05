import { createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  GoogleSignInButton,
  createSupabaseGoogleAuth,
  createClerkGoogleAuth,
  createFirebaseGoogleAuthAdapter,
} from "../src/web";
const clientId =
  new URLSearchParams(location.search).get("client") ?? "test-client";
const provider = new URLSearchParams(location.search).get("provider");
const result = (value: unknown) => {
  document.querySelector("#result")!.textContent = JSON.stringify(value);
};
const auth =
  provider === "clerk"
    ? createClerkGoogleAuth({
        webClientId: clientId,
        clerk: {
          authenticateWithGoogleOneTap: async (input) => input,
          handleGoogleOneTapCallback: async (input) => input,
        },
      })
    : provider === "firebase"
      ? createFirebaseGoogleAuthAdapter({
          credentialOptions: { webClientId: clientId },
          createGoogleCredential: (idToken) => ({ idToken }),
          signInWithCredential: async (credential) => credential,
        })
      : createSupabaseGoogleAuth({
          webClientId: clientId,
          supabase: {
            auth: {
              signInWithIdToken: async (input) => ({
                provider: input.provider,
                token: input.token,
                nonceLength: input.nonce.length,
              }),
            },
          },
        });
createRoot(document.getElementById("root")!).render(
  createElement(
    StrictMode,
    null,
    createElement("h1", null, "Sign in"),
    createElement(GoogleSignInButton, {
      authenticate: auth,
      onSuccess: result,
      onError: (error) => result({ error: String(error) }),
      button: { width: 280, shape: "pill" },
    }),
    createElement("output", { id: "result", "aria-live": "polite" }),
  ),
);
