# ANSWERS

## 1. What was your approach (thought process) to tackling this project?

I treated the "order splitter" as a small but real domain service and organised
the code in layers so each concern is isolated and independently testable:

- **Domain layer** (`src/domain`) holds the pure business logic with no framework
  dependencies:
  - `orderSplitter.ts` — turns `(amount, portfolio, orderType)` into per-stock
    legs (`targetAmount`, `quantity`, `filledAmount`). It is a pure function, so
    it is trivial to unit test and reason about.
  - `marketSchedule.ts` — decides *when* an order executes. `now` is an injected
    argument, making the "markets are open Mon–Fri" logic fully deterministic in
    tests.
- **Repository layer** (`src/repositories`) is an `OrderRepository` interface with
  an in-memory implementation, satisfying "data should not survive restart" while
  leaving a clean seam to drop in a database later.
- **Service layer** wires split + schedule + persistence together.
- **HTTP layer** (controllers/routes/middleware) is thin: validate with `zod`,
  call the service, serialise. `createApp()` is a factory that accepts injected
  config/repository, which is what the integration tests use.

I started from the worked example in the brief ($100 → 60% AAPL / 40% TSLA),
derived the formulae, then generalised for arbitrary portfolios, order types,
partner prices and configurable precision. RESTful design: orders are a resource
— `POST` to create, `GET` to read the collection and individual items.

Cross-cutting requirements were handled as middleware: a high-resolution
response-time timer that logs milliseconds to the console and sets an
`X-Response-Time` header, plus a centralised error handler that produces a single
consistent error shape.

## 2. What assumptions did you make?

- **Weights are percentages summing to 100** (±0.01 to absorb rounding like
  33.33/33.33/33.34). This is validated and rejected with a 400 otherwise.
- **Splitting is by amount, not by whole shares.** `targetAmount = amount × weight`,
  then `quantity = targetAmount / price` rounded to the configured decimals. As a
  result `allocatedAmount` (sum of `filledAmount`) may differ slightly from the
  requested amount when shares are rounded — this is surfaced explicitly rather
  than hidden.
- **BUY and SELL share identical maths;** only the recorded direction differs. The
  design keeps order type flexible so richer sell-specific rules can be added later.
- **Fixed price is $100** and any partner-supplied `price` per holding takes
  priority. Both the fixed price and decimal precision are configurable via env
  vars (and precision is also overridable per request).
- **Market hours** default to US Eastern 09:30–16:00, Mon–Fri, configurable via
  env. Exactly-at-open counts as open; exactly-at-close counts as closed. Public
  holidays are **not** modelled (out of scope for the PoC; noted below).
- **Rounding is half-up** for both share quantities and currency (2 dp for money).
- **Persistence is in-memory only**, by requirement.

## 3. What challenges did you face when creating your solution?

- **Timezones & market hours.** "Markets open Mon–Fri" is deceptively simple once
  you account for the caller's timezone, weekend roll-over and open/close
  boundaries. I used `luxon` and made `now` injectable so all these cases are
  covered deterministically by tests (pre-open, mid-session, post-close, Friday
  after close, Saturday → Monday, exact boundaries).
- **Floating-point rounding.** Naive `Math.round(x * 100) / 100` misrounds values
  like `1.005`. I implemented `roundTo` using exponential-notation re-scaling and
  covered the edge cases in tests.
- **Rounding residue.** Because quantities are rounded per leg, the filled total
  can drift from the requested amount. Rather than silently absorbing it, I report
  both `requestedAmount` and `allocatedAmount` so the discrepancy is transparent.
- **Setting the `X-Response-Time` header at the right time.** Headers must be set
  before they are flushed, so the middleware patches `writeHead` (fires just before
  flush) for the header while using the `finish` event for the console log.

## 4. Migrating to a fully functional production environment — changes & controls

- **Durable storage**: replace the in-memory repository with a real datastore
  (PostgreSQL/DynamoDB) behind the existing `OrderRepository` interface; add
  migrations, indexing on `createdAt`, and pagination for history.
- **Real pricing & execution**: integrate a live market-data provider and an
  execution/brokerage service, with idempotency keys on order creation to prevent
  duplicate trades on retries.
- **Security**: authentication (OAuth2/mTLS for partners) and authorization/scoping
  per partner; input hardening (already validated), rate limiting, `helmet`
  security headers, CORS allow-list, request-size limits, and secrets managed via a
  vault rather than env files.
- **Correctness of scheduling**: add an exchange holiday calendar and half-day
  handling; consider a job scheduler/queue to actually fire orders at `executeAt`.
- **Observability**: structured JSON logging with correlation IDs, metrics
  (latency, error rate, throughput) exported to Prometheus/OpenTelemetry, tracing,
  and alerting/SLOs. The current console timing becomes proper metrics.
- **Resilience & scale**: statelessness for horizontal scaling, graceful shutdown
  (already stubbed), health/readiness probes, retries with backoff and circuit
  breakers around downstream calls.
- **Data integrity & money**: use integer minor units or a decimal library for
  monetary math to fully avoid floating-point issues; enforce per-partner precision
  policies server-side.
- **Delivery**: CI running lint/typecheck/tests + coverage gates, containerisation,
  IaC, staged rollouts, and audit logging for every order (financial compliance).

## 5. If you've used LLMs to solve the challenge, describe how and where.

Yes. An LLM assistant was used as a pair-programming tool:

- **Scaffolding**: generating the initial TypeScript/Express/Jest project layout,
  `tsconfig`, ESLint config and `package.json` scripts, which I then reviewed and
  adjusted (e.g. coverage thresholds, strict compiler flags).
- **Edge-case brainstorming**: enumerating market-schedule cases (Friday-after-close
  → Monday, weekend roll-over, exact open/close boundaries) and rounding edge cases
  (`1.005`), which became concrete unit tests.
- **Boilerplate**: drafting the README tables, request/response examples and the
  structured error-handler middleware.

Every generated snippet was read, understood and verified against the running
app and test suite before being kept — for example, the response-time middleware
was corrected to patch `writeHead` (so the header is actually emitted) rather than
setting it in the `finish` handler, and the config loader was fixed to read from an
injected `env` object so it is unit-testable. The design decisions (layering,
injectable `now`, repository interface, reporting `allocatedAmount` vs
`requestedAmount`) are my own.
