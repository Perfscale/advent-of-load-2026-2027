# День 01: Black Friday — оплата заказа

## Проблема

Во время распродажи растёт задержка оплаты. Воспроизведите инцидент, найдите насыщенный компонент и подтвердите причину метриками.

## Система

`Storefront → Checkout API (2 реплики) → Redis → Payment adapter → PostgreSQL`

## Baseline

250 rps · p95 180 мс · ошибки 0,12%

| Метрика | Baseline | Инцидент | Цель |
| --- | --- | --- | --- |
| RPS оплаты | 250 rps | 1,200 rps | 1,200 rps |
| P95 оплаты | 180 ms | 842 ms | < 500 ms |
| Доля ошибок | 0.12% | 2.41% | < 1% |
| Тело ответа | orderId + transactionId | transactionId missing | orderId + paid + transactionId |

## Критерии приёма

1 200 rps · p95 < 500 мс · ошибки < 1%

### Проверка body

Запрос `POST /api/checkout`:

```json
{
  "customerId": "usr_1024",
  "items": [{ "sku": "SKU-42", "quantity": 1 }],
  "currency": "USD"
}
```

Успешный ответ **201 Created** должен содержать непустые `orderId`, `payment.transactionId`, поле `status: "paid"` и числовой `total`. Для ответа с ошибкой проверьте `code` и `message`; поле `stack` возвращаться не должно.

## Профиль нагрузки

Прогрев 250 rps / 3 мин → рост до 600 rps / 5 мин → пик 1 200 rps / 10 мин

## Что нужно сделать

1. Заполните `challenge.yaml` по схеме PerfScale.
2. Запустите `perfscale run -f baseline.yaml -c config.yaml`.
3. Запустите `perfscale run -f challenge.yaml -c config.yaml`.
4. Изучите `results/run.json` и отправьте вывод через **Submit result**.

## Инцидент и приёмка
Включите **System Stats → Inject incident**, чтобы воспроизвести деградацию. Решение принимается только после прохождения всех проверок **GATE** на основе созданного `report@v1`.
