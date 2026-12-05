# День 05: WebSocket — fan-out рыночных данных

## Проблема
Измерьте доставку сделок подписчикам и найдите рост message RTT при fan-out.

## Система
`Market data gateway → WebSocket fan-out → Ticker plant → Redis pub/sub → Trading UI`

## Baseline и целевые значения
| Метрика | Baseline | Инцидент | Цель |
| --- | --- | --- | --- |
| Одновременные ленты | 1,000 | 10,000 | 10,000 |
| Message RTT p95 | 45 ms | 2,800 ms | < 250 ms |
| Успешные handshake | 99.99% | 99.90% | > 99.95% |
| Тело сообщения | type=trade + price | Delayed trade | symbol + price + sequence |

### Проверка body
Сообщение trade содержит `type: "trade"`, `symbol`, числовой `price` и монотонный `sequence`. Пропуск sequence считается потерей.

## Профиль нагрузки
1,000 соединений → +2,000/мин → 10,000 соединений в течение 10 мин

## Что нужно сделать
1. Используйте `std/ws-connect@v1`, `std/ws-send@v1` и `std/ws-recv@v1`.
2. Запустите baseline и challenge через `perfscale run -f <file> -c config.yaml`.
3. Измерьте handshake и message RTT, затем отправьте вывод через **Submit result**.

## Инцидент и приёмка
Включите **System Stats → Inject incident**, чтобы воспроизвести деградацию. Решение принимается только после прохождения всех проверок **GATE** на основе созданного `report@v1`.
