# День 03: Скрытые сбои платежей

## Проблема
Средняя задержка скрывает сбои платежей. Найдите зависимость, ответственную за tail latency.

## Система
`Payment API → Risk engine → Acquirer adapter → Kafka → PostgreSQL`

## Baseline и целевые значения
| Метрика | Baseline | Инцидент | Цель |
| --- | --- | --- | --- |
| RPS платежей | 400 rps | 400 rps | 400 rps |
| Средняя / p99 | 84 / 190 ms | 84 / 2,800 ms | p99 < 400 ms |
| Доля ошибок | 0.05% | 4.30% | < 0.5% |
| Тело ответа | paymentId + status | Пустое body при timeout | paymentId + paid/pending |

### Проверка body
`POST /api/payments` содержит `paymentId`, положительный `amount`, `currency` и `idempotencyKey`. Ответ **201 Created** содержит тот же `paymentId` и `status`. При timeout risk engine допустим `status: "pending"`, но не пустое тело.

## Профиль нагрузки
Прогрев 100 rps / 3 мин → постоянные 400 rps / 15 мин

## Что нужно сделать
1. Заполните `challenge.yaml` по схеме PerfScale.
2. Запустите baseline и challenge через `perfscale run -f <file> -c config.yaml`.
3. Изучите `results/run.json` и отправьте вывод через **Submit result**.

## Инцидент и приёмка
Включите **System Stats → Inject incident**, чтобы воспроизвести деградацию. Решение принимается только после прохождения всех проверок **GATE** на основе созданного `report@v1`.
