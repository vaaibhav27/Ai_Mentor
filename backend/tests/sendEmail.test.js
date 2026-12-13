import { captureLogs } from "./helpers/captureLogs.js";
import { test, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import nodemailer from "nodemailer";
import sendEmail from "../utils/sendEmail.js";

const sensitive = {
  email: "recipient@example.com",
  host: "smtp.example.internal",
  user: "smtp-account@example.com",
  password: "smtp-super-secret",
  messageId: "<provider-message-id-123>",
  message: "Reset link https://example.com/reset/secret-token",
};

const setupEnv = () => {
  process.env.SMTP_HOST = sensitive.host;
  process.env.SMTP_PORT = "465";
  process.env.SMTP_USER = sensitive.user;
  process.env.SMTP_PASS = sensitive.password;
  process.env.FROM_NAME = "AI-Mentor";
  process.env.FROM_EMAIL = "from@example.com";
};

const assertSensitiveValuesAbsent = (loggedOutput) => {
  for (const value of Object.values(sensitive)) {
    assert.equal(loggedOutput.includes(value), false, `Sensitive value was logged: ${value}`);
  }
};

afterEach(() => {
  mock.restoreAll();
});

test("successful email logs only safe fields", async () => {
  setupEnv();

  const sendMail = mock.fn(async () => ({
    messageId: sensitive.messageId,
  }));

  mock.method(nodemailer, "createTransport", () => ({
    sendMail,
  }));

  const records = captureLogs(mock);

  await sendEmail({
    email: sensitive.email,
    subject: "Password Reset",
    message: sensitive.message,
    html: `<p>${sensitive.message}</p>`,
  });

  assert.equal(records.length, 1);
  const [{ time, pid, hostname, ...record }] = records;
  assert.equal(typeof time, "number");
  assert.equal(pid, process.pid);
  assert.equal(typeof hostname, "string");
  assert.deepEqual(record, {
    name: "EMAIL",
    level: 30,
    msg: "[email] send success",
    event: "email_send",
    outcome: "success",
  });
  const loggedOutput = JSON.stringify(records);
  assertSensitiveValuesAbsent(loggedOutput);
});

test("failed email logs only safe fields", async () => {
  setupEnv();

  const providerError = new Error(`SMTP rejected ${sensitive.email}`);
  providerError.response = `Provider diagnostic ${sensitive.messageId}`;

  const sendMail = mock.fn(async () => {
    throw providerError;
  });

  mock.method(nodemailer, "createTransport", () => ({
    sendMail,
  }));

  const records = captureLogs(mock);

  await assert.rejects(
    sendEmail({
      email: sensitive.email,
      subject: "Password Reset",
      message: sensitive.message,
      html: `<p>${sensitive.message}</p>`,
    }),
    providerError,
  );

  assert.equal(records.length, 1);
  const [{ time, pid, hostname, ...record }] = records;
  assert.equal(typeof time, "number");
  assert.equal(pid, process.pid);
  assert.equal(typeof hostname, "string");
  assert.deepEqual(record, {
    name: "EMAIL",
    level: 50,
    msg: "[email] send failed",
    event: "email_send",
    outcome: "failure",
  });
  const loggedOutput = JSON.stringify(records);
  assertSensitiveValuesAbsent(loggedOutput);
});
