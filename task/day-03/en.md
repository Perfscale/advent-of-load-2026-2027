# Day 03: The silent payment failures

## Problem
Payment failures are hidden by healthy averages. Find the dependency responsible for tail latency.

## System
`Payment API → Risk engine → Acquirer adapter → Kafka → PostgreSQL`

## Baseline and target
| Metric | Baseline | Incident | Target |
| --- | --- | --- | --- |
| Payment throughput | 400 rps | 400 rps | 400 rps |
| Mean / p99 latency | 84 / 190 ms | 84 / 2,800 ms | p99 < 400 ms |
| Error rate | 0.05% | 4.30% | < 0.5% |
| Response body | paymentId + status | Empty body on timeout | paymentId + paid/pending |

### Body assertions
`POST /api/payments` contains `paymentId`, positive `amount`, `currency`, and `idempotencyKey`. A **201 Created** response contains the same `paymentId` and `status`. On risk engine timeout, `status: "pending"` is allowed, but an empty body is not.

## Load profile
Warm-up 100 rps / 3 min → steady 400 rps / 15 min

## Your mission
1. Complete `challenge.yaml` using the PerfScale schema.
2. Run baseline and challenge with `perfscale run -f <file> -c config.yaml`.
3. Inspect `results/run.json` and submit via **Submit result**.

## Incident and acceptance
Enable **System Stats → Inject incident** to reproduce the degradation. Your submission is accepted only after `challenge.yaml` passes every check in **GATE** using the generated `report@v1`.
