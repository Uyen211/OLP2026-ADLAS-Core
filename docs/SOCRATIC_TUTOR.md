# Socratic course tutor

Apply `infra/database/init-scripts/09-learning-socratic-tutor.sql` to an existing volume
with `psql --single-transaction -v ON_ERROR_STOP=1` before deploying the backend.
Use an isolated copy first and review in-progress legacy examinations before applying it.

Run these commands in the backend container, or with its environment and upload
directory mounted:

```sh
python -m app.modules.learning.tutor_index_cli backfill --course-id COURSE_UUID
python -m app.modules.learning.tutor_index_cli refresh
python -m app.modules.learning.tutor_index_cli purge-expired
```

Schedule refresh every five minutes and purge daily. Add `--embed` to
backfill/refresh only for material approved for provider processing. Set
`TUTOR_EXTERNAL_AI=1` in the backend environment to enable live query embeddings
and evidence selection. Otherwise tutor retrieval uses keywords and deterministic
prompts based on eligible sources. Keep audio and course content out of logs.

The local demo keeps nginx on port 5174 and restricts Gemini egress with
`TUTOR_DEMO_QUESTIONS` and `TUTOR_DEMO_SOURCES`. Each is a JSON array.
Use exact synthetic questions for the first array and approved
`material-id:revision` pairs for the second. In demo mode, previous questions
are filtered against the same list and source revisions are filtered before
ranking. Leave both allowlists unset only when the deployment's data policy
already authorizes the configured provider.

## HTTP

- `GET /api/v1/examinations/ai-lock-status` returns the account-level
  `is_ai_locked` flag.
- Under `/api/v1/courses/{course_id}/learning/tutor`, use `POST /open` to
  open a course conversation, `GET /conversation` to read it,
  `DELETE /conversation` to clear it, and `POST /turns/stream` for a new turn.
- SSE emits `accepted`, optionally `result`, then `done` or an `error`.
  Each send needs a client request UUID and the conversation UUID returned by open.
- `E-13` can include `audit_recorded` on a blocked explicit action. Tutor
  returns `E-TUTOR-CONFLICT` on generation/in-flight conflicts and
  `E-TUTOR-QUOTA` after 20 accepted requests in 15 minutes.

Use the nginx frontend origin for the demo. Verify the initial SSE event
arrives before provider completion, run one start/submit exercise across
two browser contexts, and separately check Vietnamese microphone input in
the browser. Test with synthetic questions and sample materials.

For API timing checks, point `SOCRATIC_PROXY_TEST_URL` at an isolated nginx
instance. Set `SOCRATIC_PROXY_TEST_UPSTREAM_PORT` to a free localhost port and
route that instance's `/api/` requests to the test Uvicorn process at that port.
Run `tests/integration/test_socratic_tutor_api.py` against a disposable
PostgreSQL/pgvector instance using `DATABASE_URL`. The proxy fixture binds the
test server to loopback.
