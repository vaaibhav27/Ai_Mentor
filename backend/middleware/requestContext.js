import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import buildLogger, { requestIds } from "../utils/logger.js";
import { routeOf } from "../utils/apiError.js";

const log = buildLogger("HTTP");

export default function requestContext(req, res, next) {
  // Server-generated, never taken from the client.
  const requestId = randomUUID();
  req.id = requestId;
  res.setHeader("X-Request-Id", requestId);
  const started = performance.now();
  const method = req.method;
  log.debug({ requestId, method, event: "request_started" }, "Request started");

  // close follows finish for a completed response and also covers disconnected clients.
  res.once("close", () => {
    log.info(
      {
        event: res.writableFinished ? "request_completed" : "request_aborted",
        requestId,
        method,
        route: routeOf(req),
        statusCode: res.headersSent ? res.statusCode : undefined,
        durationMs: Math.round(performance.now() - started),
      },
      "Request ended",
    );
  });

  requestIds.run(requestId, next);
}
