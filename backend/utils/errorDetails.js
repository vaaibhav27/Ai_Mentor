// Only these values may ever appear as a log category
const CATEGORIES = new Set([
  "database",
  "database_connection",
  "dependency_unreachable",
  "dependency_failure",
  "validation",
  "auth_token",
  "programming",
  "unknown",
]);

const CONNECTION_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
]);

// Strict shapes per field. A value that does not match is dropped, never logged.
const NAME_RE = /^(?:[A-Za-z][A-Za-z0-9]{0,54})?Error$/; // e.g. SequelizeDatabaseError
const SAFE_ERROR_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  "11000",
  "AI_SERVICE_ERROR_PAYLOAD",
]);

const safeErrorCode = (value) => {
  if (typeof value !== "string" && typeof value !== "number") {
    return undefined;
  }

  const code = String(value);
  return SAFE_ERROR_CODES.has(code) ? code : undefined;
};

const DB_CODE_RE = /^[A-Z0-9]{5}$/; // e.g. 42P01

const pick = (re, value) => {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const text = String(value);
  return re.test(text) ? text : undefined;
};

export function classifyError(err) {
  if (CATEGORIES.has(err?.category)) return err.category;
  const name = typeof err?.name === "string" ? err.name : "";
  const code = err?.code ?? err?.cause?.code;
  if (CONNECTION_CODES.has(code)) return "dependency_unreachable";
  if (/^Sequelize(Connection|Host|AccessDenied)/.test(name)) return "database_connection";
  if (name.startsWith("Sequelize")) return "database";
  if (name === "ZodError") return "validation";
  if (name === "JsonWebTokenError" || name === "TokenExpiredError") return "auth_token";
  if (["TypeError", "ReferenceError", "RangeError", "SyntaxError"].includes(name))
    return "programming";
  return "unknown";
}

// File name and line only (no folders, no message text).
// The first lines of err.stack are the message, so they are skipped.
function errorOrigin(err) {
  if (typeof err?.stack !== "string") return undefined;
  const headerLines = `${err.name}: ${err.message}`.split("\n").length;
  const frame = err.stack
    .split("\n")
    .slice(headerLines)
    .find((l) => /^\s+at /.test(l) && !l.includes("node_modules") && !l.includes("node:"));
  const match = frame?.match(/([\w.-]{1,64}\.[cm]?js):(\d+):\d+\)?$/);
  return match ? `${match[1]}:${match[2]}` : undefined;
}

// Safe description of an error. Never includes message, stack text, sql or config.
export function describeError(err) {
  return {
    category: classifyError(err),
    errorName: pick(NAME_RE, err?.name),
    errorCode: safeErrorCode(err?.code),
    dbCode: pick(DB_CODE_RE, err?.parent?.code ?? err?.original?.code),
    upstreamStatus: Number.isInteger(err?.upstreamStatus) ? err.upstreamStatus : undefined,
    origin: errorOrigin(err),
  };
}
