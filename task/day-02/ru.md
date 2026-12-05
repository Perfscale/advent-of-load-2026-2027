# День 02: Зарплатный день в digital-банке

## Проблема
Найдите максимальную устойчивую ёмкость Balance API до нарушения latency SLO.

## Система
`API gateway → Balance API (2–6 реплик) → Account service → PostgreSQL`

## Baseline и целевые значения
| Метрика | Baseline | Инцидент | Цель |
| --- | --- | --- | --- |
| RPS баланса | 150 rps | 900 rps | ≥ 750 rps |
| P95 баланса | 95 ms | 1,140 ms | < 300 ms |
| Доля ошибок | 0.02% | 0.84% | < 0.5% |
| Тело ответа | accountId + balance + currency | Valid body | Обязательные поля + числовой balance |

### Проверка body
У `GET /api/balance?accountId=acc_1024` нет тела запроса. Ответ **200 OK** должен содержать `accountId`, числовой `balance` и трёхбуквенный `currency`. Ошибка содержит `code` и `message`.

## Профиль нагрузки
Baseline 150 rps / 5 мин → +150 rps каждые 3 мин → проверка ёмкости / 10 мин

## Что нужно сделать
1. Заполните `challenge.yaml` по схеме PerfScale.
2. Запустите `perfscale run -f baseline.yaml -c config.yaml`.
3. Запустите `perfscale run -f challenge.yaml -c config.yaml`.
4. Изучите `results/run.json` и отправьте вывод через **Submit result**.

## Инцидент и приёмка
Включите **System Stats → Inject incident**, чтобы воспроизвести деградацию. Решение принимается только после прохождения всех проверок **GATE** на основе созданного `report@v1`.
