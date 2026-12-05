# День 04: GraphQL — ошибки за статусом HTTP 200

## Проблема
Проверьте search-операции и измерьте GraphQL errors отдельно от HTTP-статуса.

## Система
`CDN → GraphQL gateway → Search resolver → Inventory subgraph → Elasticsearch`

## Baseline и целевые значения
| Метрика | Baseline | Инцидент | Цель |
| --- | --- | --- | --- |
| RPS запросов | 90 rps | 450 rps | 450 rps |
| GraphQL errors | 0.1% | 7.0% | < 0.5% |
| P95 поиска | 210 ms | 1,350 ms | < 500 ms |
| Тело ответа | data.products[] | data=null + errors[] | Типизированная data без unexpected errors |

### Проверка body
Ответ содержит `data.products[]`. HTTP 200 с непустым `errors[]` проваливает задание; проверьте `path` и `extensions.code`.

## Профиль нагрузки
50 VU / 3 мин → 250 VU / 5 мин → 450 VU / 10 мин

## Что нужно сделать
1. Используйте `std/graphql@v1` в `challenge.yaml` и проверьте схему через introspection или `schema_file`.
2. Запустите baseline и challenge через `perfscale run -f <file> -c config.yaml`.
3. Изучите `results/run.json` и отправьте вывод через **Submit result**.

## Инцидент и приёмка
Включите **System Stats → Inject incident**, чтобы воспроизвести деградацию. Решение принимается только после прохождения всех проверок **GATE** на основе созданного `report@v1`.
