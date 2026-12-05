/** Browser-only entry point. Keep native applications on the package root API. */
export { GoogleSignInButton } from "./GoogleSignInButton";
export type { GoogleSignInButtonProps } from "./GoogleSignInButton";
export {
  renderGoogleSignInButton,
  requestGoogleCredentialFromButton,
} from "./PricavaGoogleCredentialModule.web";
export type {
  GoogleSignInButtonOptions,
  GoogleSignInButtonHandle,
  RenderGoogleSignInButtonOptions,
} from "./PricavaGoogleCredentialModule.web";
export { GoogleCredentialError } from "./errors";
export type { GoogleCredentialErrorCode } from "./errors";
export type {
  GoogleAuthRequestOptions,
  GoogleCredentialRequest,
} from "./adapters/google-auth-provider";

export {
  createSupabaseGoogleAuth,
  createSupabaseGoogleAuthAdapter,
  createClerkGoogleAuth,
  createClerkGoogleAuthAdapter,
  createFirebaseGoogleAuthAdapter,
  signInWithGoogleAuthProvider,
} from "./webAdapters";
