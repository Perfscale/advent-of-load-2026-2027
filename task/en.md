# Day 01: The Black Friday checkout

## Problem

Checkout latency is degrading during a flash sale. Reproduce the incident, find the saturated component, and prove the root cause with metrics.

## System

`Storefront → Checkout API (2 replicas) → Redis → Payment adapter → PostgreSQL`

## Baseline

250 rps · p95 180 ms · errors 0.12%

| Metric | Baseline | Incident | Target |
| --- | --- | --- | --- |
| Checkout throughput | 250 rps | 1,200 rps | 1,200 rps |
| Checkout p95 | 180 ms | 842 ms | < 500 ms |
| Error rate | 0.12% | 2.41% | < 1% |
| Response body | orderId + transactionId | transactionId missing | orderId + paid + transactionId |

## Acceptance criteria

1,200 rps · p95 < 500 ms · errors < 1%

### Body assertions

Request for `POST /api/checkout`:

```json
{
  "customerId": "usr_1024",
  "items": [{ "sku": "SKU-42", "quantity": 1 }],
  "currency": "USD"
}
```

A successful **201 Created** response must contain non-empty `orderId`, `payment.transactionId`, `status: "paid"`, and a numeric `total`. Error responses must contain `code` and `message`, and must not expose `stack`.

## Load profile

Warm-up 250 rps / 3 min → ramp to 600 rps / 5 min → peak 1,200 rps / 10 min

## Your mission

1. Complete `challenge.yaml` using the PerfScale schema.
2. Run `perfscale run -f baseline.yaml -c config.yaml`.
3. Run `perfscale run -f challenge.yaml -c config.yaml`.
4. Inspect `results/run.json` and submit your findings via **Submit result**.

## Incident and acceptance
Enable **System Stats → Inject incident** to reproduce the degradation. Your submission is accepted only after `challenge.yaml` passes every check in **GATE** using the generated `report@v1`.
