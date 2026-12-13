import pino from "pino";
import { AsyncLocalStorage } from "node:async_hooks";
import { describeError } from "./errorDetails.js";

// Carry only the server-generated ID, never the request object or its headers.
export const requestIds = new AsyncLocalStorage();
export const logDestination = pino.destination({ sync: false });

const privateFields = [
  "password",
  "currentPassword",
  "newPassword",
  "token",
  "accessToken",
  "access_token",
  "refresh_token",
  "api_key",
  "client_secret",
  "refreshToken",
  "apiKey",
  "secret",
  "authorization",
  "cookie",
  "headers",
  "body",
  "req",
  "res",
  "userId",
  "email",
  "idempotencyKey",
];

const buildLogger = (name = "LOG", prodRedactPaths = []) =>
  pino(
    {
      name,
      level: process.env.LOG_LEVEL || (process.env.NODE_ENV === "production" ? "info" : "debug"),
      redact: {
        paths: [
          ...new Set([
            ...privateFields,
            ...privateFields.map((field) => "*." + field),
            ...prodRedactPaths,
          ]),
        ],
        censor: "*******",
      },
      serializers: { err: describeError },
      mixin() {
        const requestId = requestIds.getStore();
        return requestId ? { requestId } : {};
      },
    },
    logDestination,
  );

export default buildLogger;
