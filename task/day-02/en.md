# Day 02: Payday at the digital bank

## Problem
Find the maximum sustainable capacity of the balance API before latency breaches the SLO.

## System
`API gateway → Balance API (2–6 replicas) → Account service → PostgreSQL`

## Baseline and target
| Metric | Baseline | Incident | Target |
| --- | --- | --- | --- |
| Balance throughput | 150 rps | 900 rps | ≥ 750 rps |
| Balance p95 | 95 ms | 1,140 ms | < 300 ms |
| Error rate | 0.02% | 0.84% | < 0.5% |
| Response body | accountId + balance + currency | Valid body | Required fields + numeric balance |

### Body assertions
`GET /api/balance?accountId=acc_1024` has no request body. A **200 OK** response must contain `accountId`, numeric `balance`, and three-letter `currency`. Errors contain `code` and `message`.

## Load profile
Baseline 150 rps / 5 min → +150 rps every 3 min → capacity hold / 10 min

## Your mission
1. Complete `challenge.yaml` using the PerfScale schema.
2. Run `perfscale run -f baseline.yaml -c config.yaml`.
3. Run `perfscale run -f challenge.yaml -c config.yaml`.
4. Inspect `results/run.json` and submit your findings via **Submit result**.

## Incident and acceptance
Enable **System Stats → Inject incident** to reproduce the degradation. Your submission is accepted only after `challenge.yaml` passes every check in **GATE** using the generated `report@v1`.
