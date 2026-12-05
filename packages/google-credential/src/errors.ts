export type GoogleCredentialErrorCode =
  | "prompt_unavailable"
  | "cancelled"
  | "configuration_error"
  | "script_load_failed"
  | "timeout"
  | "request_in_progress"
  | "missing_credential"
  | "unavailable"
  | "unknown";

/** A credential acquisition failure. Provider exchange errors are left intact. */
export class GoogleCredentialError extends Error {
  readonly name = "GoogleCredentialError";

  constructor(
    readonly code: GoogleCredentialErrorCode,
    message: string,
    readonly reason?: string,
  ) {
    super(message);
  }
}

export function googleCredentialError(reason: string): GoogleCredentialError {
  let code: GoogleCredentialErrorCode = "unknown";
  if (
    [
      "opt_out_or_no_session",
      "suppressed_by_user",
      "browser_not_supported",
    ].includes(reason)
  ) {
    code = "prompt_unavailable";
  } else if (
    [
      "user_cancel",
      "tap_outside",
      "cancel_called",
      "auto_cancel",
      "aborted",
      "flow_restarted",
    ].includes(reason)
  ) {
    code = "cancelled";
  } else if (
    [
      "unregistered_origin",
      "invalid_client",
      "missing_client_id",
      "secure_http_required",
      "invalid_options",
    ].includes(reason)
  ) {
    code = "configuration_error";
  } else if (reason === "request timed out") {
    code = "timeout";
  } else if (reason === "missing credential") {
    code = "missing_credential";
  }
  return new GoogleCredentialError(
    code,
    `Google sign-in was not completed: ${reason}.`,
    reason,
  );
}
