# Day 05: WebSocket market data fan-out

## Problem
Measure trade delivery to concurrent subscribers and find when fan-out increases message RTT.

## System
`Market data gateway → WebSocket fan-out → Ticker plant → Redis pub/sub → Trading UI`

## Baseline and target
| Metric | Baseline | Incident | Target |
| --- | --- | --- | --- |
| Concurrent feeds | 1,000 | 10,000 | 10,000 |
| Message RTT p95 | 45 ms | 2,800 ms | < 250 ms |
| Handshake success | 99.99% | 99.90% | > 99.95% |
| Message body | type=trade + price | Delayed trade | symbol + price + sequence |

### Body assertions
Each trade contains `type: "trade"`, `symbol`, numeric `price`, and monotonic `sequence`. A sequence gap counts as message loss.

## Load profile
1,000 connections → +2,000/min → hold 10,000 for 10 min

## Your mission
1. Use `std/ws-connect@v1`, `std/ws-send@v1`, and `std/ws-recv@v1`.
2. Run baseline and challenge with `perfscale run -f <file> -c config.yaml`.
3. Measure handshake and message RTT, then submit via **Submit result**.

## Incident and acceptance
Enable **System Stats → Inject incident** to reproduce the degradation. Your submission is accepted only after `challenge.yaml` passes every check in **GATE** using the generated `report@v1`.
