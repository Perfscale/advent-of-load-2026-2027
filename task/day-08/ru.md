# День 08: LLM-копилот — время первого токена

## Проблема
Измерьте streaming completion через TTFT, tokens/sec и token usage. При 120 конкурентных completion TTFT превышает четыре секунды.

## Система
`Support widget → LLM gateway → vLLM → GPU workers`

## Baseline и целевые значения
| Метрика | Baseline | Инцидент | Цель |
| --- | --- | --- | --- |
| Конкурентные completion | 20 | 120 | ≤ 120 |
| TTFT p95 | 420 ms | 4,200 ms | < 1,000 ms |
| Генерация | 85 tok/s | 38 tok/s | > 60 tok/s |
| Тело ответа | SSE deltas + usage | Missing final usage | Content + token usage |

### Проверка body
SSE-поток содержит текстовые deltas и финальный `usage` с `prompt_tokens` и `completion_tokens`. Пустой `content` считается ошибкой.

## Профиль нагрузки
20 VU → +20 VU каждые 2 мин → 120 streaming completion / 10 мин

## Что нужно сделать
1. Используйте `std/llm@v1` со `stream: true` в `challenge.yaml`.
2. Измерьте TTFT, tokens/sec и concurrency насыщения model server.
3. Запустите baseline и challenge через `perfscale run -f <file> -c config.yaml`.
4. Изучите `results/run.json` и отправьте вывод через **Submit result**.

## Инцидент и приёмка
Включите **System Stats → Inject incident**, чтобы воспроизвести деградацию. Решение принимается только после прохождения всех проверок **GATE** на основе созданного `report@v1`.
