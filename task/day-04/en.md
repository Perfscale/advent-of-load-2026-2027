# Day 04: GraphQL search — errors behind HTTP 200

## Problem
Validate search operations and measure GraphQL errors separately from HTTP status.

## System
`CDN → GraphQL gateway → Search resolver → Inventory subgraph → Elasticsearch`

## Baseline and target
| Metric | Baseline | Incident | Target |
| --- | --- | --- | --- |
| Query rate | 90 rps | 450 rps | 450 rps |
| GraphQL errors | 0.1% | 7.0% | < 0.5% |
| Search p95 | 210 ms | 1,350 ms | < 500 ms |
| Response body | data.products[] | data=null + errors[] | Typed data, no unexpected errors |

### Body assertions
The response contains `data.products[]`. HTTP 200 with non-empty `errors[]` fails the challenge; assert `path` and `extensions.code`.

## Load profile
50 VUs / 3 min → 250 VUs / 5 min → 450 VUs / 10 min

## Your mission
1. Use `std/graphql@v1` in `challenge.yaml` and validate via introspection or `schema_file`.
2. Run baseline and challenge with `perfscale run -f <file> -c config.yaml`.
3. Inspect `results/run.json` and submit via **Submit result**.

## Incident and acceptance
Enable **System Stats → Inject incident** to reproduce the degradation. Your submission is accepted only after `challenge.yaml` passes every check in **GATE** using the generated `report@v1`.
