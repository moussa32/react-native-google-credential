"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { GoogleAuthRequestOptions } from "./adapters/google-auth-provider";
import {
  renderGoogleSignInButton,
  type GoogleSignInButtonOptions,
} from "./PricavaGoogleCredentialModule.web";

export type GoogleSignInButtonProps<TResult> = {
  /** Memoize the adapter factory so ordinary renders do not restart acquisition. */
  authenticate(request: GoogleAuthRequestOptions): Promise<TResult>;
  onSuccess(result: TResult): void;
  onError?(error: unknown): void;
  button?: GoogleSignInButtonOptions;
  className?: string;
  style?: CSSProperties;
  loadingLabel?: string;
  connectingLabel?: string;
  errorLabel?: string;
  retryLabel?: string;
};

/** Browser-only, SSR-safe wrapper around Google's rendered button; no dialog or One Tap fallback. */
export function GoogleSignInButton<TResult>({
  authenticate,
  onSuccess,
  onError,
  button,
  className,
  style,
  loadingLabel = "Loading Google sign-in…",
  connectingLabel = "Connecting to Google…",
  errorLabel = "Could not continue with Google.",
  retryLabel = "Try again",
}: GoogleSignInButtonProps<TResult>) {
  const container = useRef<HTMLDivElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const clicked = useRef(false);
  const callbacks = useRef({ onSuccess, onError });
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<
    "loading" | "ready" | "working" | "complete" | "error"
  >("loading");
  // Button options contain only primitive Google-supported presentation values.
  const buttonKey = JSON.stringify(button ?? {});
  useEffect(() => {
    callbacks.current = { onSuccess, onError };
  }, [onSuccess, onError]);
  useEffect(() => {
    if (
      phase === "error" &&
      clicked.current &&
      document.activeElement === document.body
    ) {
      retryButton.current?.focus();
    }
  }, [phase]);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let disposed = false;
    let credentialDelivered = false;
    const controller = new AbortController();
    clicked.current = false;
    setPhase("loading");
    // A microtask lets React Strict Mode finish its setup/cleanup probe before reserving GIS.
    void Promise.resolve()
      .then(async () => {
        if (disposed) return;
        const result = await authenticate({
          requestCredential: (credentialOptions) =>
            new Promise((resolve, reject) => {
              if (disposed) {
                reject(new DOMException("Request aborted", "AbortError"));
                return;
              }
              void renderGoogleSignInButton(element, {
                credentialOptions,
                button: JSON.parse(buttonKey) as GoogleSignInButtonOptions,
                signal: controller.signal,
                onClick: () => {
                  clicked.current = true;
                  if (!disposed) setPhase("working");
                },
                onCredential: (credential) => {
                  credentialDelivered = true;
                  resolve(credential);
                },
                onError: reject,
              })
                .then(() => {
                  if (!disposed && !credentialDelivered) setPhase("ready");
                })
                .catch(reject);
            }),
        });
        if (!disposed) {
          setPhase("complete");
          callbacks.current.onSuccess(result);
        }
      })
      .catch((error) => {
        if (!disposed) {
          setPhase("error");
          callbacks.current.onError?.(error);
        }
      });
    return () => {
      disposed = true;
      controller.abort();
    };
  }, [authenticate, buttonKey, attempt]);

  return (
    <div className={className} style={style}>
      <div
        ref={container}
        style={{ minHeight: 44 }}
        aria-busy={phase === "loading" || phase === "working"}
      />
      <span
        role="status"
        aria-live="polite"
        style={{ display: "block", minHeight: "1.25em" }}
      >
        {phase === "loading"
          ? loadingLabel
          : phase === "working"
            ? connectingLabel
            : ""}
      </span>
      {phase === "error" ? (
        <div>
          <span role="alert">{errorLabel}</span>{" "}
          <button
            ref={retryButton}
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
          >
            {retryLabel}
          </button>
        </div>
      ) : null}
    </div>
  );
}
