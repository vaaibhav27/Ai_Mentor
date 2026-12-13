# FastAPI Assistant & RAG Retrieval Endpoints

This document describes the assistant endpoint currently implemented and registered in `ai_service/backend/api/v1/`.

## Current Status

| Capability                                   | Status                                                        |
|----------------------------------------------|---------------------------------------------------------------|
| `POST /assistant/chat`                       | Implemented and registered                                    |
| Dedicated RAG retrieval routes               | Not yet registered in `ai_service/backend/api/v1/router.py`   |
| Structured citation fields                   | Not present in `AssistantResponse`                            |
| Server-side course-scoped retrieval          | Not implemented                                               |

> **Note:** Course-specific grounding is currently supplied by the caller through the `context` field of `POST /assistant/chat`. This document will be extended when the RAG answer and citations implementation is merged.

---

## `POST /assistant/chat`

Service-authenticated endpoint for generating AI Mentor responses grounded in the caller-supplied `context` and conversation `history`.

- **Authentication:** Requires a valid service key (`Depends(verify_service_key)`).
- **Handler:** `ai_service/backend/api/v1/endpoints/assistant.py` (`assistant_chat`)
- **Service:** `ai_service/backend/services/assistant_service.py` (`generate_assistant_response`)

### Request Schema (`AssistantRequest`)

| Field     | Type                     | Constraints                          | Description                          |
|-----------|--------------------------|--------------------------------------|--------------------------------------|
| `message` | `string`                 | Required, 1..4000 chars              | Current user message.                |
| `history` | `AssistantHistoryTurn[]` | Optional, default `[]`, max 20 items | Prior conversation turns.            |
| `context` | `string`                 | Required, 1..10000 chars             | Caller-supplied user/course context. |

Each `AssistantHistoryTurn` contains:

- `role`: `"user"` or `"model"` (`^(user|model)$`). Note: `"model"`, not `"assistant"`.
- `text`: `string` (1..2000 chars)

### Response Schema (`AssistantResponse`)

| Field   | Type             | Description                                                                                                                                  |
|---------|------------------|----------------------------------------------------------------------------------------------------------------------------------------------|
| `reply` | `string`         | Assistant reply text (non-empty).                                                                                                            |
| `route` | `string \| null` | Optional navigation route extracted from `ROUTE:/page-name`.                                                                                 |
| `error` | `string \| null` | Error classification key when a fallback response is returned: `config`, `rate_limited`, `unavailable`, `timeout`, `network`, or `generic`.  |

There are no citation or source fields in the response.

### Course Scoping and Context

The endpoint does not retrieve course content itself. It grounds the reply only in the `context` string supplied by the caller, so selecting and limiting course content to the correct course or user is the caller's responsibility.

`context` is required (minimum 1 character), so there is no empty-context request. A request with a missing or empty `context` fails validation.

### Request-Size and Rate Limits

| Limit                          | Value        |
|--------------------------------|--------------|
| `message`                      | 4000 chars   |
| `context`                      | 10000 chars  |
| `history` items                | 20           |
| `history[].text`               | 2000 chars   |

When a rate limit is hit while generating a response, the endpoint returns a fallback response with `error: "rate_limited"` (see the example below).

### Status Codes and Errors

- **`200 OK`**: returned for successful responses and for fallback responses. For a fallback, `reply` holds a user-facing message and `error` is set, so clients must check `error` rather than relying on the HTTP status code.
- **`422 Unprocessable Entity`**: returned when the request fails schema validation (for example, `message` over 4000 chars, `history` over 20 items, or an invalid `role`), per FastAPI's default behavior.
- **`401` / `403`**: returned when the service key is missing or invalid.

### Examples

Values below are placeholders.

#### Success Example

```json
// Request
{
  "message": "Where can I find my enrolled courses?",
  "history": [
    { "role": "user", "text": "Hi!" },
    { "role": "model", "text": "Hello! How can I help you today?" }
  ],
  "context": "Enrolled courses: Intro to Python. Experience level: beginner."
}

// Response (200 OK)
{
  "reply": "You can view your enrolled courses on the Courses page.",
  "route": "/courses",
  "error": null
}
```

#### Empty History / No Route Example

```json
// Request
{
  "message": "How should I study Python?",
  "history": [],
  "context": "Experience level: beginner."
}

// Response (200 OK)
{
  "reply": "Start with short daily practice sessions and build small scripts.",
  "route": null,
  "error": null
}
```

#### Fallback / Rate-Limited Error Example

```json
// Response (200 OK with fallback message and error key)
{
  "reply": "I am receiving too many requests right now. Please wait a moment and ask me again!",
  "route": null,
  "error": "rate_limited"
}
```
