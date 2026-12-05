# Day 07: NATS order events roundtrip

## Problem
Compare memory and NATS drivers and measure publish-to-consume latency without losing events.

## System
`Checkout → NATS orders.created → Inventory + Notification consumers`

## Baseline and target
| Metric | Baseline | Incident | Target |
| --- | --- | --- | --- |
| Publish rate | 500 msg/s | 3,000 msg/s | 3,000 msg/s |
| E2E p95 | 25 ms | 1,900 ms | < 200 ms |
| Events received | 100% | 80% | 100% |
| Message body | id + total | Missing events | Unique id + numeric total |

### Body assertions
Each event contains a unique `id` and numeric `total`. Every message must arrive before timeout without duplicates.

## Load profile
500 msg/s / 3 min → 3,000 msg/s / 5 min → 2 consumers / 10 min

## Your mission
1. Subscribe before publishing and use `std/pubsub@v1` for the burst.
2. Compare `memory` and `nats` drivers.
3. Run baseline and challenge with `perfscale run -f <file> -c config.yaml`.
4. Inspect `results/run.json` and submit via **Submit result**.

## Incident and acceptance
Enable **System Stats → Inject incident** to reproduce the degradation. Your submission is accepted only after `challenge.yaml` passes every check in **GATE** using the generated `report@v1`.
