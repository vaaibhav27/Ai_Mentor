import buildLogger from "./logger.js";
import { describeError } from "./errorDetails.js";

export { classifyError, describeError } from "./errorDetails.js";
export const GENERIC_500_MESSAGE = "Internal server error";
const log = buildLogger("API_ERROR");

// For failures of another service (AI, Stripe): record the kind and status, never their text
export function dependencyFailure(code, upstreamStatus) {
  return Object.assign(new Error("dependency failure"), {
    name: "DependencyError",
    code,
    category: "dependency_failure",
    upstreamStatus,
  });
}

// What gets forwarded to Express when the response has already started.
// Express's default handler prints err.stack (unless NODE_ENV=test), so it must be harmless.
export function safeForwardError() {
  const e = new Error("Response failed after headers were sent");
  e.status = 500;
  e.sanitized = true; // already logged with full classification by the caller
  e.stack = e.message;
  return e;
}

// Log the route pattern, not the URL: URLs can contain tokens and user input
export const routeOf = (req) =>
  typeof req.route?.path === "string" ? `${req.baseUrl || ""}${req.route.path}` : "[unmatched]";

export function logServerError(req, err, context) {
  try {
    log.error(
      {
        requestId: req.id,
        context: String(context)
          .replace(/[^\w.:-]/g, "_")
          .slice(0, 80),
        method: req.method,
        route: routeOf(req),
        ...describeError(err?.isOperational && err.cause ? err.cause : err),
      },
      "Server error",
    );
  } catch {
    // Logging must never stop the response from being sent
    log.error("error logging failed");
  }
}

// Consistent body for intentional (non-5xx) errors
export function sendApiError(req, res, status, message) {
  return res.status(status).json({ success: false, message, requestId: req.id });
}

export function sendServerError(req, res, err, context, next) {
  logServerError(req, err, context);
  if (res.headersSent) {
    // Cannot send JSON any more: hand a safe error to Express (closes the connection)
    return typeof next === "function" ? next(safeForwardError()) : res.destroy();
  }
  return res.status(500).json({
    success: false,
    message: GENERIC_500_MESSAGE,
    error: GENERIC_500_MESSAGE, // deprecated mirror of `message` for existing clients (Option A)
    requestId: req.id,
  });
}
