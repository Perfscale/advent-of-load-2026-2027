# День 07: NATS — roundtrip событий заказа

## Проблема
Сравните memory и NATS драйверы, измерьте publish-to-consume latency без потери событий.

## Система
`Checkout → NATS orders.created → Inventory + Notification consumers`

## Baseline и целевые значения
| Метрика | Baseline | Инцидент | Цель |
| --- | --- | --- | --- |
| Скорость публикации | 500 msg/s | 3,000 msg/s | 3,000 msg/s |
| E2E p95 | 25 ms | 1,900 ms | < 200 ms |
| Получено событий | 100% | 80% | 100% |
| Тело сообщения | id + total | Missing events | Уникальный id + числовой total |

### Проверка body
Каждое событие содержит уникальный `id` и числовой `total`. Все сообщения должны прийти до timeout без дублей.

## Профиль нагрузки
500 msg/s / 3 мин → 3,000 msg/s / 5 мин → 2 consumers / 10 мин

## Что нужно сделать
1. Подпишитесь до публикации и используйте `std/pubsub@v1` для burst.
2. Сравните драйверы `memory` и `nats`.
3. Запустите baseline и challenge через `perfscale run -f <file> -c config.yaml`.
4. Изучите `results/run.json` и отправьте вывод через **Submit result**.

## Инцидент и приёмка
Включите **System Stats → Inject incident**, чтобы воспроизвести деградацию. Решение принимается только после прохождения всех проверок **GATE** на основе созданного `report@v1`.
