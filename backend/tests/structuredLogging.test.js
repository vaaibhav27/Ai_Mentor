import { test } from "node:test";
import assert from "node:assert/strict";
import { once, EventEmitter } from "node:events";
import { execFileSync } from "node:child_process";
import express from "express";
import requestContext from "../middleware/requestContext.js";
import { errorHandler } from "../middleware/errorMiddleware.js";
import buildLogger from "../utils/logger.js";
import { AppError, forwardError } from "../utils/error.js";
import { captureLogs } from "./helpers/captureLogs.js";

const log = buildLogger("TEST");

test("concurrent request IDs stay isolated and URLs, headers and bodies never enter logs", async (t) => {
  const records = captureLogs(t.mock);
  const app = express();
  app.use(requestContext);
  app.use(express.json());
  app.post("/reset/:token", async (req, res) => {
    await new Promise((resolve) => setImmediate(resolve));
    log.info("Processing request");
    res.sendStatus(204);
  });
  app.get("/failure", (req, res, next) => {
    const cause = Object.assign(new Error("db-canary"), {
      name: "SequelizeDatabaseError",
      parent: { code: "42P01" },
    });
    return forwardError(next, res, new AppError("Internal Server Error"), cause);
  });
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const responses = await Promise.all(
    [1, 2].map((i) =>
      fetch(base + "/reset/path-canary-" + i + "?token=query-canary", {
        method: "POST",
        headers: {
          "X-Request-Id": "forged-canary",
          Authorization: "Bearer header-canary",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password: "body-canary" }),
      }),
    ),
  );
  const ids = responses.map((r) => r.headers.get("x-request-id"));
  assert.notEqual(ids[0], ids[1]);
  for (const id of ids) {
    const entries = records.filter((r) => r.requestId === id);
    assert.equal(entries.filter((r) => r.msg === "Processing request").length, 1);
    const completed = entries.filter((r) => r.event === "request_completed");
    assert.equal(completed.length, 1);
    assert.equal(completed[0].method, "POST");
    assert.equal(completed[0].statusCode, 204);
    assert.equal(completed[0].route, "/reset/:token");
    assert.ok(completed[0].durationMs >= 0);
  }
  const failure = await fetch(base + "/failure");
  assert.equal(failure.status, 500);
  const body = await failure.json();
  assert.equal(body.requestId, failure.headers.get("x-request-id"));
  assert.doesNotMatch(JSON.stringify(body), /canary|42P01/);
  const errors = records.filter((row) => row.level === 50);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].requestId, body.requestId);
  assert.equal(errors[0].category, "database");
  assert.equal(errors[0].dbCode, "42P01");
  log.info("Outside request");
  assert.equal(records.at(-1).requestId, undefined);
  assert.doesNotMatch(JSON.stringify(records), /canary/);
});

test("a disconnected request logs one abort, without a misleading status or raw URL", (t) => {
  const records = captureLogs(t.mock);
  const res = Object.assign(new EventEmitter(), { setHeader() {}, statusCode: 200 });
  const req = { method: "GET", originalUrl: "/canary" };
  requestContext(req, res, () => {});
  res.emit("close");
  res.emit("close");
  const aborted = records.filter((r) => r.event === "request_aborted");
  assert.equal(aborted.length, 1);
  assert.equal(aborted[0].requestId, req.id);
  assert.equal(aborted[0].statusCode, undefined);
  assert.equal(aborted[0].route, "[unmatched]");
  assert.doesNotMatch(JSON.stringify(records), /canary/);
});

for (const mode of ["production", "development"]) {
  test(mode + " logger redacts private fields and keeps safe error metadata", () => {
    const script = [
      'import buildLogger from "./utils/logger.js";',
      'const log=buildLogger("PAYMENT",["paymentKey"]);',
      'const err=Object.assign(new Error("message-canary"), {name:"PrivateCanary",code:"ECONNRESET",config:{password:"nested-canary"},sql:"sql-canary"});',
      'log.error({err,password:"password-canary",token:"token-canary",authorization:"header-canary",paymentKey:"key-canary",data:{email:"email-canary"},body:{note:"body-canary"}},"Failed");',
    ].join("\n");
    const out = execFileSync(process.execPath, ["--input-type=module", "-e", script], {
      cwd: new URL("../", import.meta.url),
      encoding: "utf8",
      env: { ...process.env, NODE_ENV: mode, LOG_LEVEL: "info" },
    });
    assert.doesNotMatch(out, /canary|\.stack/);
    const record = JSON.parse(out);
    assert.equal(record.level, 50);
    assert.equal(record.err.category, "dependency_unreachable");
    assert.equal(record.err.errorCode, "ECONNRESET");
    assert.equal(record.err.errorName, undefined);
    assert.equal(record.err.stack, undefined);
    assert.equal(record.err.message, undefined);
    assert.equal(record.paymentKey, "*******");
  });
}
