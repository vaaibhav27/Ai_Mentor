import { after, afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.AI_SERVICE_URL = "http://127.0.0.1:8000";
process.env.AI_SERVICE_KEY = "fake-test-service-key";

const { default: User } = await import("../models/User.js");
const { default: Preference } = await import("../models/Preference.js");
const { chatWithAssistant } = await import("../controllers/chatController.js");

const SECRET = "SECRET-PROMPT-TEXT-123";

const originals = {
  userFindByPk: User.findByPk,
  preferenceFindOne: Preference.findOne,
  fetch: globalThis.fetch,
};

const response = () => {
  const state = { statusCode: 200, body: undefined };

  return {
    state,
    res: {
      status(code) {
        state.statusCode = code;
        return this;
      },
      json(body) {
        state.body = body;
        return this;
      },
    },
  };
};

const stubAIService = (status, body) => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "http://127.0.0.1:8000/assistant/chat");
    assert.equal(options.headers["x-service-key"], "fake-test-service-key");

    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
};

const chat = async () => {
  const { res, state } = response();

  await chatWithAssistant(
    {
      id: "req-42",
      user: { id: 1 },
      body: { message: SECRET },
    },
    res,
  );

  return state;
};

beforeEach(() => {
  User.findByPk = async () => ({
    id: 1,
    name: "Sam",
    purchasedCourses: [],
    settings: {},
  });

  Preference.findOne = async () => null;
});

afterEach(() => {
  globalThis.fetch = originals.fetch;
});

after(() => {
  User.findByPk = originals.userFindByPk;
  Preference.findOne = originals.preferenceFindOne;
});

test("chat returns the AI service reply and validated route on success", async () => {
  stubAIService(200, {
    reply: "Open settings.",
    route: "/settings",
    error: null,
  });

  const { statusCode, body } = await chat();

  assert.equal(statusCode, 200);
  assert.deepEqual(body, {
    reply: "Open settings.",
    route: "/settings",
  });
});

const failures = [
  ["429", 429, "rate_limited"],
  ["500", 500, "unavailable"],
  ["503", 503, "unavailable"],
  ["401", 401, "generic"],
];

for (const [label, status, category] of failures) {
  test(`chat returns a translatable error category on AI service ${label}`, async () => {
    stubAIService(status, {
      detail: SECRET,
    });

    const { statusCode, body } = await chat();

    assert.equal(statusCode, 200);
    assert.equal(body.error, category);
    assert.equal(body.route, null);
    assert.equal(body.reply, undefined);
    assert.ok(!JSON.stringify(body).includes(SECRET));
  });
}

test("chat returns a translatable error category on AI service network failure", async () => {
  globalThis.fetch = async () => {
    throw new TypeError("fetch failed");
  };

  const { statusCode, body } = await chat();

  assert.equal(statusCode, 200);
  assert.equal(body.error, "network");
  assert.equal(body.reply, undefined);
});

test("chat handles malformed AI service responses safely", async () => {
  globalThis.fetch = async () =>
    new Response("invalid-json", {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

  const { statusCode, body } = await chat();

  assert.equal(statusCode, 200);
  assert.equal(body.error, "malformed_response");
  assert.equal(body.route, null);
  assert.equal(body.reply, undefined);
  assert.ok(!JSON.stringify(body).includes(SECRET));
});

test("AI refusals keep the scope flag and only return a localization key", async () => {
  stubAIService(200, { reply: "untranslated fallback", refused: true, route: "/settings" });
  const { body } = await chat();
  assert.deepEqual(body, {
    refused: true,
    replyKey: "assistant.responses.out_of_scope",
    replyParams: {},
    route: null,
  });
});

test("configured client credentials authenticate the assistant without forwarding a learner token", async (t) => {
  const env = {
    OAUTH_TOKEN_URL: "https://issuer.test/token",
    OAUTH_CLIENT_ID: "client",
    OAUTH_CLIENT_SECRET: "test-only",
  };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
    process.env[key] = value;
  }
  let seen = false;
  globalThis.fetch = async (url, options) => {
    if (url === env.OAUTH_TOKEN_URL)
      return Response.json({ access_token: "test-service-token", expires_in: 30 });
    assert.equal(options.headers.Authorization, "Bearer test-service-token");
    assert.equal(options.headers["x-service-key"], "fake-test-service-key");
    seen = true;
    return Response.json({ reply: "OK" });
  };
  const { body } = await chat();
  assert.equal(body.reply, "OK");
  assert.equal(seen, true);
});
