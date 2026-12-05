# День 06: gRPC-кошелёк под нагрузкой

## Проблема
Переиспользуйте live-каналы и сравните unary-вызовы со стримингом баланса. Unary-вызовы деградируют, если каждая итерация заново открывает канал и загружает схему.

## Система
`API gateway → Wallet gRPC → Balance stream → Ledger → PostgreSQL`

## Baseline и целевые значения
| Метрика | Baseline | Инцидент | Цель |
| --- | --- | --- | --- |
| Unary RPS | 300 rps | 1,500 rps | 1,500 rps |
| Unary p95 | 80 ms | 940 ms | < 250 ms |
| Stream message p95 | 110 ms | 1,200 ms | < 400 ms |
| Тело ответа | balance + currency | UNAVAILABLE | accountId + числовой balance |

### Проверка body
Unary-ответ содержит `accountId`, числовой `balance` и `currency`. gRPC status должен быть `OK`; `UNAVAILABLE` недопустим.

## Профиль нагрузки
100 VU / 3 мин → 500 VU / 5 мин → 1,500 rps / 10 мин

## Что нужно сделать
1. Загрузите схему через reflection или `descriptor_set` и откройте live-канал через `std/grpc-connect@v1`.
2. Сравните unary и streaming через `std/grpc-call@v1` и stream actions.
3. Запустите baseline и challenge через `perfscale run -f <file> -c config.yaml`.
4. Изучите `results/run.json` и отправьте вывод через **Submit result**.

## Инцидент и приёмка
Включите **System Stats → Inject incident**, чтобы воспроизвести деградацию. Решение принимается только после прохождения всех проверок **GATE** на основе созданного `report@v1`.
