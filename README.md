# Order Splitter API

A RESTful API that splits a total investment amount across a **model portfolio**,
returning the amount and number of shares to trade for each stock, and **when**
the order should be executed (markets trade Monday–Friday). It also stores and
returns **historic orders**.

Built for the *Ionixx Backend Developer Technical Challenge* in **Node.js +
TypeScript**.

---

## Features

- `POST /api/orders` — split a BUY/SELL order across a model portfolio and persist it.
- `GET /api/orders` — return historic orders (most recent first).
- `GET /api/orders/:id` — return a single historic order.
- `GET /health` — liveness probe.
- Partner-supplied **market price overrides** the configured fixed price ($100).
- **Configurable decimal places** for share quantities (env var, plus optional per-request override).
- **Execution scheduling**: immediate when the market is open, otherwise the next market open (weekends skipped).
- **Response time instrumentation**: printed to the console in milliseconds and returned in the `X-Response-Time` header.
- **In-memory storage** — data does not survive a restart (per the spec).
- Input validation, structured error responses and a full unit + integration test suite.

---

## Requirements

- Node.js >= 18
- npm

## Install & Run

```bash
npm install

# Development (auto-reload)
npm run dev

# Production
npm run build
npm start
```

The server listens on `http://localhost:3000` by default.

## Configuration

Copy `.env.example` to `.env` (or export the variables). All values have sensible defaults.

| Variable              | Default            | Description                                                      |
| --------------------- | ------------------ | ---------------------------------------------------------------- |
| `PORT`                | `3000`             | HTTP port.                                                       |
| `DEFAULT_STOCK_PRICE` | `100`              | Fallback price used when a holding has no partner price.         |
| `SHARE_DECIMAL_PLACES`| `3`                | Decimal places allowed for share quantities.                    |
| `MARKET_TIMEZONE`     | `America/New_York` | IANA timezone the market trades in.                             |
| `MARKET_OPEN`         | `09:30`            | Market open time (`HH:mm`, market timezone).                    |
| `MARKET_CLOSE`        | `16:00`            | Market close time (`HH:mm`, market timezone).                   |

---

## API

### `POST /api/orders`

Split and persist an order.

**Request body**

```json
{
  "orderType": "BUY",
  "amount": 100,
  "portfolio": {
    "name": "Aggressive Growth",
    "holdings": [
      { "symbol": "AAPL", "weight": 60 },
      { "symbol": "TSLA", "weight": 40, "price": 250 }
    ]
  },
  "decimalPlaces": 3
}
```

| Field                    | Type              | Required | Notes                                                            |
| ------------------------ | ----------------- | -------- | ---------------------------------------------------------------- |
| `orderType`              | `"BUY" \| "SELL"` | yes      |                                                                  |
| `amount`                 | number > 0        | yes      | Total amount to buy/sell (USD).                                  |
| `portfolio.name`         | string            | no       |                                                                  |
| `portfolio.holdings`     | array (1–100)     | yes      | Weights must sum to 100 (±0.01 tolerance).                       |
| `holdings[].symbol`      | string            | yes      | Ticker; normalised to upper case.                               |
| `holdings[].weight`      | number (0–100]    | yes      | Percentage of the portfolio.                                     |
| `holdings[].price`       | number > 0        | no       | Partner market price; **overrides** `DEFAULT_STOCK_PRICE`.       |
| `decimalPlaces`          | integer (0–12)    | no       | Per-request override of `SHARE_DECIMAL_PLACES`.                  |

**Response `201`**

```json
{
  "id": "bd8d198a-a7a9-4c53-afe7-5a5dca1e6d4a",
  "orderType": "BUY",
  "currency": "USD",
  "portfolioName": "Aggressive Growth",
  "requestedAmount": 100,
  "allocatedAmount": 100,
  "decimalPlaces": 3,
  "legs": [
    { "symbol": "AAPL", "weight": 60, "price": 100, "priceSource": "DEFAULT", "targetAmount": 60, "quantity": 0.6, "filledAmount": 60 },
    { "symbol": "TSLA", "weight": 40, "price": 250, "priceSource": "PARTNER", "targetAmount": 40, "quantity": 0.16, "filledAmount": 40 }
  ],
  "execution": {
    "marketStatus": "CLOSED",
    "executeAt": "2026-07-06T13:30:00.000Z",
    "reason": "Market is closed; order will be executed at the next market open."
  },
  "createdAt": "2026-07-06T11:41:24.941Z"
}
```

`curl`:

```bash
curl -X POST http://localhost:3000/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"orderType":"BUY","amount":100,"portfolio":{"name":"POC","holdings":[{"symbol":"AAPL","weight":60},{"symbol":"TSLA","weight":40}]}}'
```

### `GET /api/orders`

```bash
curl http://localhost:3000/api/orders
```

```json
{ "count": 1, "orders": [ { "id": "…", "…": "…" } ] }
```

### `GET /api/orders/:id`

```bash
curl http://localhost:3000/api/orders/<id>
```

Returns the order, or `404` with `{ "error": { "code": "NOT_FOUND", ... } }`.

### Error format

All errors share one shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Request validation failed", "details": [ { "path": "orderType", "message": "orderType must be either 'BUY' or 'SELL'" } ] } }
```

---

## How amounts and quantities are computed

For each holding:

```
targetAmount = round2(amount * weight / 100)
price        = holding.price ?? DEFAULT_STOCK_PRICE
quantity     = round(targetAmount / price, decimalPlaces)
filledAmount = round2(quantity * price)
```

`allocatedAmount` is the sum of `filledAmount` across legs; it can differ slightly
from `requestedAmount` because share quantities are rounded to the configured
decimal places. BUY and SELL use identical maths — only the recorded direction differs.

---

## Execution scheduling

- **Market open** (a weekday between `MARKET_OPEN` and `MARKET_CLOSE`): `executeAt = now`, `marketStatus = OPEN`.
- **Otherwise**: `executeAt` = the next market open, skipping weekends; `marketStatus = CLOSED`.

Times are computed in `MARKET_TIMEZONE` (default US Eastern) using
[`luxon`](https://moment.github.io/luxon/) and returned as UTC ISO-8601.

---

## Testing & quality

```bash
npm test              # run the suite
npm run test:coverage # with coverage (thresholds enforced)
npm run lint          # eslint
npm run typecheck     # tsc --noEmit
```

The suite covers the splitter maths (default/partner price, rounding, decimal
config, BUY/SELL, weight validation, duplicates), the market schedule (open,
pre-open, post-close, weekends, boundaries), the service/repository, config
parsing, and the HTTP API (happy paths, validation errors, 404s,
`X-Response-Time`).

---

## Dependencies

**Runtime**

- [`express`](https://expressjs.com/) — HTTP framework / routing.
- [`zod`](https://zod.dev/) — request validation and type inference.
- [`luxon`](https://moment.github.io/luxon/) — timezone-aware market-schedule maths.
- [`uuid`](https://github.com/uuidjs/uuid) — order identifiers.

**Dev**

- `typescript`, `ts-node-dev` — build / dev server.
- `jest`, `ts-jest`, `supertest` — unit and integration testing.
- `eslint` + `@typescript-eslint/*` — linting.

---

## Project structure

```
src/
  config/          env-driven configuration
  domain/          types, order-splitter maths, market schedule
  repositories/    in-memory order store (swappable interface)
  services/        orchestration (split + schedule + persist)
  controllers/     HTTP request/response handling
  routes/          route wiring
  middleware/      response-time instrumentation, error handling
  utils/           rounding helpers, error types
  app.ts           express app factory (DI-friendly)
  index.ts         server bootstrap
tests/             unit + integration tests
```
