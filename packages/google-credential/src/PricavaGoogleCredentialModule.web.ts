import { GoogleCredentialError, googleCredentialError } from "./errors";
import type {
  GoogleCredentialOptions,
  GoogleCredentialResult,
  PricavaGoogleCredentialNativeModule,
  ResolvedGoogleCredentialOptions,
} from "./types";

export type GoogleSignInButtonOptions = {
  type?: "standard" | "icon";
  theme?: "outline" | "filled_blue" | "filled_black";
  size?: "large" | "medium" | "small";
  text?: "signin_with" | "signup_with" | "continue_with" | "signin";
  shape?: "rectangular" | "pill" | "circle" | "square";
  logoAlignment?: "left" | "center";
  width?: number;
  locale?: string;
};

type CredentialResponse = { credential?: string };
type MomentNotification = {
  isNotDisplayed?(): boolean;
  isSkippedMoment?(): boolean;
  isDismissedMoment?(): boolean;
  getNotDisplayedReason?(): string;
  getSkippedReason?(): string;
  getDismissedReason?(): string;
};
type IdentityConfiguration = {
  client_id: string;
  nonce?: string;
  auto_select: boolean;
  cancel_on_tap_outside: boolean;
  use_fedcm_for_prompt: boolean;
  itp_support: boolean;
  ux_mode?: "popup" | "redirect";
  login_uri?: string;
  use_fedcm_for_button?: boolean;
  callback(response: CredentialResponse): void;
};
type GoogleIdentityService = {
  accounts: {
    id: {
      initialize(config: IdentityConfiguration): void;
      prompt(callback: (notification: MomentNotification) => void): void;
      renderButton(
        container: HTMLElement,
        options: Record<string, unknown>,
      ): void;
      cancel(): void;
      disableAutoSelect(): void;
    };
  };
};
declare global {
  interface Window {
    google?: GoogleIdentityService;
  }
}

const SCRIPT_ID = "google-identity-services-script";
const SCRIPT_SRC = "https://accounts.google.com/gsi/client";
const TIMEOUT_MS = 120_000;
const SCRIPT_TIMEOUT_MS = 15_000;
let scriptLoadPromise: Promise<void> | null = null;
let active: { cancel(): void } | null = null;

function requireBrowser() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new GoogleCredentialError(
      "unavailable",
      "Google web sign-in requires a browser. Use the native credential API on Android and iOS.",
    );
  }
}

function validateClient(clientId: string) {
  if (!clientId?.trim()) throw googleCredentialError("missing_client_id");
}

function loadScript(): Promise<void> {
  requireBrowser();
  if (window.google?.accounts?.id) return Promise.resolve();
  if (scriptLoadPromise) return scriptLoadPromise;
  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(
      SCRIPT_ID,
    ) as HTMLScriptElement | null;
    const script = existing ?? document.createElement("script");
    const timer = window.setTimeout(
      () =>
        finish(
          new GoogleCredentialError(
            "script_load_failed",
            "Google Identity Services did not load. Check your connection or content blocker.",
          ),
        ),
      SCRIPT_TIMEOUT_MS,
    );
    function cleanup() {
      window.clearTimeout(timer);
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
    }
    function finish(error?: Error) {
      cleanup();
      if (error) {
        scriptLoadPromise = null;
        // Only remove the library-owned script; never remove an application's script.
        if (!existing) script.remove();
        reject(error);
      } else resolve();
    }
    function onLoad() {
      finish(
        window.google?.accounts?.id
          ? undefined
          : new GoogleCredentialError(
              "script_load_failed",
              "Google Identity Services is not available.",
            ),
      );
    }
    function onError() {
      finish(
        new GoogleCredentialError(
          "script_load_failed",
          "Failed to load Google Identity Services.",
        ),
      );
    }
    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    if (!existing) {
      script.id = SCRIPT_ID;
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  });
  return scriptLoadPromise;
}

function credentialResult(idToken: string): GoogleCredentialResult {
  let payload: Record<string, unknown> = {};
  try {
    const value = idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const decoded = window.atob(
      value.padEnd(value.length + ((4 - (value.length % 4)) % 4), "="),
    );
    const parsed: unknown = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(decoded, (c) => c.charCodeAt(0)),
      ),
    );
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
      payload = parsed as Record<string, unknown>;
  } catch {
    /* Profile data is optional and unverified; the backend verifies the token. */
  }
  const field = (name: string) =>
    typeof payload[name] === "string" ? (payload[name] as string) : null;
  return {
    idToken,
    displayName: field("name"),
    email: field("email"),
    familyName: field("family_name"),
    givenName: field("given_name"),
    id: field("sub") ?? field("email"),
    phoneNumber: field("phone_number"),
    profilePictureUri: field("picture"),
  };
}

function configuration(
  options: GoogleCredentialOptions,
  callback: (response: CredentialResponse) => void,
): IdentityConfiguration {
  return {
    client_id: options.webClientId,
    nonce: options.nonce ?? undefined,
    auto_select: options.web?.autoSelect ?? true,
    cancel_on_tap_outside: true,
    use_fedcm_for_prompt: options.web?.useFedCm ?? true,
    itp_support: options.web?.itpSupport ?? true,
    callback,
  };
}

/** GIS owns one client per page. Do not silently overwrite an active request's nonce. */
function reserve(cancel: () => void) {
  if (active)
    throw new GoogleCredentialError(
      "request_in_progress",
      "Another Google sign-in request is already active.",
    );
  const session = { cancel };
  active = session;
  return () => {
    if (active === session) active = null;
  };
}

export type RenderGoogleSignInButtonOptions = {
  credentialOptions: GoogleCredentialOptions;
  button?: GoogleSignInButtonOptions;
  useFedCmForButton?: boolean;
  onClick?: () => void;
  onError?: (error: GoogleCredentialError) => void;
  signal?: AbortSignal;
} & (
  | {
      uxMode?: "popup";
      onCredential: (credential: GoogleCredentialResult) => void;
      loginUri?: never;
    }
  | { uxMode: "redirect"; loginUri: string; onCredential?: never }
);

export type GoogleSignInButtonHandle = { destroy(): void };

/** Render Google's genuine button in an empty, application-owned container. Never starts One Tap. */
export async function renderGoogleSignInButton(
  container: HTMLElement,
  options: RenderGoogleSignInButtonOptions,
): Promise<GoogleSignInButtonHandle> {
  requireBrowser();
  validateClient(options.credentialOptions.webClientId);
  if (!container.isConnected || container.childNodes.length)
    throw googleCredentialError("invalid_options");
  const width = options.button?.width;
  if (
    width !== undefined &&
    (!Number.isFinite(width) || width <= 0 || width > 400)
  )
    throw googleCredentialError("invalid_options");
  if (options.uxMode === "redirect") {
    let uri: URL;
    try {
      uri = new URL(options.loginUri);
    } catch {
      throw googleCredentialError("invalid_options");
    }
    if (
      uri.protocol !== "https:" &&
      !(
        uri.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(uri.hostname)
      )
    )
      throw googleCredentialError("secure_http_required");
  }
  if (options.signal?.aborted) throw googleCredentialError("aborted");
  let closed = false;
  let timer: number | undefined;
  const release = reserve(() => destroy());
  function cleanup() {
    closed = true;
    window.clearTimeout(timer);
    options.signal?.removeEventListener("abort", abort);
    container.replaceChildren();
    release();
  }
  function fail(error: GoogleCredentialError) {
    if (closed) return;
    cleanup();
    options.onError?.(error);
  }
  function destroy() {
    fail(googleCredentialError("aborted"));
  }
  function abort() {
    destroy();
  }
  options.signal?.addEventListener("abort", abort, { once: true });
  try {
    await loadScript();
    if (closed) throw googleCredentialError("aborted");
    if (!container.isConnected) throw googleCredentialError("aborted");
    const id = window.google!.accounts.id;
    id.initialize({
      ...configuration(options.credentialOptions, (response) => {
        if (closed) return;
        if (!response.credential) {
          fail(googleCredentialError("missing credential"));
          return;
        }
        cleanup();
        options.onCredential?.(credentialResult(response.credential));
      }),
      ux_mode: options.uxMode ?? "popup",
      login_uri: options.loginUri,
      use_fedcm_for_button: options.useFedCmForButton ?? true,
      auto_select: false,
    });
    const {
      logoAlignment,
      width: buttonWidth,
      ...button
    } = options.button ?? {};
    id.renderButton(container, {
      type: "standard",
      theme: "outline",
      size: "large",
      ...button,
      logo_alignment: logoAlignment,
      width: buttonWidth?.toString(),
      click_listener: () => {
        if (closed) return;
        // Waiting for a user to click is not a failed authentication attempt.
        window.clearTimeout(timer);
        if (options.uxMode !== "redirect")
          timer = window.setTimeout(
            () => fail(googleCredentialError("request timed out")),
            TIMEOUT_MS,
          );
        options.onClick?.();
      },
    });
    return { destroy };
  } catch (error) {
    if (!closed) cleanup();
    throw error;
  }
}

/** Acquisition strategy for all auth adapters. Nonces are provided by the adapter. */
export function requestGoogleCredentialFromButton(
  options: GoogleCredentialOptions,
  container: HTMLElement,
  button?: GoogleSignInButtonOptions,
  signal?: AbortSignal,
): Promise<GoogleCredentialResult> {
  return new Promise((resolve, reject) => {
    void renderGoogleSignInButton(container, {
      credentialOptions: options,
      button,
      signal,
      onCredential: resolve,
      onError: reject,
    }).catch(reject);
  });
}

const module: PricavaGoogleCredentialNativeModule = {
  async isAvailableAsync() {
    return typeof window !== "undefined" && typeof document !== "undefined";
  },
  async signInAsync(options: ResolvedGoogleCredentialOptions) {
    requireBrowser();
    validateClient(options.webClientId);
    return new Promise<GoogleCredentialResult>((resolve, reject) => {
      let closed = false;
      let timer: number | undefined;
      let release: () => void;
      function finish(error?: Error, token?: string) {
        if (closed) return;
        closed = true;
        window.clearTimeout(timer);
        release?.();
        window.google?.accounts.id.cancel();
        if (error) reject(error);
        else resolve(credentialResult(token!));
      }
      try {
        release = reserve(() => finish(googleCredentialError("aborted")));
      } catch (error) {
        reject(error);
        return;
      }
      timer = window.setTimeout(
        () => finish(googleCredentialError("request timed out")),
        TIMEOUT_MS,
      );
      void loadScript()
        .then(() => {
          if (closed) return;
          const id = window.google!.accounts.id;
          id.initialize(
            configuration(
              {
                webClientId: options.webClientId,
                nonce: options.nonce,
                web: {
                  autoSelect: options.webAutoSelect,
                  useFedCm: options.webUseFedCm,
                  itpSupport: options.webItpSupport,
                },
              },
              (response) => {
                if (response.credential) finish(undefined, response.credential);
                else finish(googleCredentialError("missing credential"));
              },
            ),
          );
          id.prompt((notification) => {
            if (closed) return;
            if (notification.isNotDisplayed?.())
              finish(
                googleCredentialError(
                  notification.getNotDisplayedReason?.() ?? "unknown_reason",
                ),
              );
            else if (notification.isSkippedMoment?.())
              finish(
                googleCredentialError(
                  notification.getSkippedReason?.() ?? "unknown_reason",
                ),
              );
            else if (notification.isDismissedMoment?.()) {
              const reason = notification.getDismissedReason?.();
              // Google can notify dismissal before delivering the credential callback.
              if (reason !== "credential_returned")
                finish(googleCredentialError(reason ?? "unknown_reason"));
            }
          });
        })
        .catch((error) => finish(error));
    });
  },
  async clearCredentialStateAsync() {
    active?.cancel();
    if (typeof window !== "undefined")
      window.google?.accounts.id.disableAutoSelect();
  },
};
export default module;
