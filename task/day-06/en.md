# Day 06: gRPC wallet under load

## Problem
Reuse live channels and compare unary calls with streaming balance updates. Unary calls degrade when every iteration reconnects and reloads the schema.

## System
`API gateway → Wallet gRPC → Balance stream → Ledger → PostgreSQL`

## Baseline and target
| Metric | Baseline | Incident | Target |
| --- | --- | --- | --- |
| Unary rate | 300 rps | 1,500 rps | 1,500 rps |
| Unary p95 | 80 ms | 940 ms | < 250 ms |
| Stream message p95 | 110 ms | 1,200 ms | < 400 ms |
| Response body | balance + currency | UNAVAILABLE | accountId + numeric balance |

### Body assertions
The unary response contains `accountId`, numeric `balance`, and `currency`. gRPC status must be `OK`; `UNAVAILABLE` fails the challenge.

## Load profile
100 VUs / 3 min → 500 VUs / 5 min → 1,500 rps / 10 min

## Your mission
1. Load the schema using reflection or `descriptor_set` and open a live channel with `std/grpc-connect@v1`.
2. Compare unary and streaming with `std/grpc-call@v1` and stream actions.
3. Run baseline and challenge with `perfscale run -f <file> -c config.yaml`.
4. Inspect `results/run.json` and submit via **Submit result**.

## Incident and acceptance
Enable **System Stats → Inject incident** to reproduce the degradation. Your submission is accepted only after `challenge.yaml` passes every check in **GATE** using the generated `report@v1`.
