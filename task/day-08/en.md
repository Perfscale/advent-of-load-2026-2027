# Day 08: LLM support copilot — first token

## Problem
Measure streaming completions using TTFT, tokens/sec, and token usage. At 120 concurrent completions, TTFT exceeds four seconds.

## System
`Support widget → LLM gateway → vLLM → GPU workers`

## Baseline and target
| Metric | Baseline | Incident | Target |
| --- | --- | --- | --- |
| Concurrent completions | 20 | 120 | ≤ 120 |
| TTFT p95 | 420 ms | 4,200 ms | < 1,000 ms |
| Generation | 85 tok/s | 38 tok/s | > 60 tok/s |
| Response body | SSE deltas + usage | Missing final usage | Content + token usage |

### Body assertions
The SSE stream contains text deltas and final `usage` with `prompt_tokens` and `completion_tokens`. Empty `content` fails the challenge.

## Load profile
20 VUs → +20 VUs every 2 min → 120 streaming completions / 10 min

## Your mission
1. Use `std/llm@v1` with `stream: true` in `challenge.yaml`.
2. Measure TTFT, tokens/sec, and model-server saturation concurrency.
3. Run baseline and challenge with `perfscale run -f <file> -c config.yaml`.
4. Inspect `results/run.json` and submit via **Submit result**.

## Incident and acceptance
Enable **System Stats → Inject incident** to reproduce the degradation. Your submission is accepted only after `challenge.yaml` passes every check in **GATE** using the generated `report@v1`.
