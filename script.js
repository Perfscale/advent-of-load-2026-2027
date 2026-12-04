const challenges = [
  { day: 1, title: "The Black Friday checkout", titleRu: "Black Friday: оплата заказа", industry: "E-commerce", industryRu: "E-commerce", category: "load", tag: "Load profile", tagRu: "Профиль нагрузки", time: 20, available: true },
  { day: 2, title: "Payday at the digital bank", titleRu: "Зарплатный день в digital-банке", industry: "FinTech", industryRu: "Финтех", category: "scale", tag: "Capacity", tagRu: "Ёмкость", time: 25, available: true },
  { day: 3, title: "The silent payment failures", titleRu: "Скрытые сбои платежей", industry: "Banking", industryRu: "Банкинг", category: "sre", tag: "Observability", tagRu: "Наблюдаемость", time: 30, available: true },
  { day: 4, title: "GraphQL search: errors behind HTTP 200", titleRu: "GraphQL: ошибки за статусом HTTP 200", industry: "Marketplace · GraphQL", industryRu: "Маркетплейс · GraphQL", category: "load", tag: "Schema & errors", tagRu: "Схема и ошибки", time: 25, available: true },
  { day: 5, title: "WebSocket market data fan-out", titleRu: "WebSocket: fan-out рыночных данных", industry: "Trading · WebSocket", industryRu: "Трейдинг · WebSocket", category: "scale", tag: "Message RTT", tagRu: "Message RTT", time: 30, available: true },
  { day: 6, title: "gRPC wallet under load", titleRu: "gRPC-кошелёк под нагрузкой", industry: "Banking · gRPC", industryRu: "Банкинг · gRPC", category: "scale", tag: "Channels & streams", tagRu: "Каналы и стримы", time: 30, available: true },
  { day: 7, title: "NATS order events roundtrip", titleRu: "NATS: roundtrip событий заказа", industry: "Logistics · Pub/Sub", industryRu: "Логистика · Pub/Sub", category: "sre", tag: "E2E latency", tagRu: "E2E latency", time: 25, available: true },
  { day: 8, title: "LLM support copilot: first token", titleRu: "LLM-копилот: время первого токена", industry: "AI Support · LLM", industryRu: "AI Support · LLM", category: "scale", tag: "TTFT & tokens/sec", tagRu: "TTFT и tokens/sec", time: 30, available: true },
  { day: 9, title: "Generate FIX IDs with a WASM library", titleRu: "Генератор FIX ID на WASM-библиотеке", industry: "Trading · WASM", industryRu: "Трейдинг · WASM", category: "load", tag: "Custom generator", tagRu: "Свой генератор", time: 35 },
  { day: 10, title: "Write a WASM reporter for Apache Arrow", titleRu: "WASM-репортер для Apache Arrow", industry: "Data Platform · WASM", industryRu: "Data Platform · WASM", category: "sre", tag: "Custom reporter", tagRu: "Свой репортер", time: 40 },
  { day: 11, title: "Database connection leak", titleRu: "Утечка соединений с БД", industry: "Banking · SQL", industryRu: "Банкинг · SQL", category: "sre", tag: "DB pool", tagRu: "Пул соединений", time: 30 },
  { day: 12, title: "WebRTC call quality at peak", titleRu: "WebRTC: качество звонков на пике", industry: "HealthTech · WebRTC", industryRu: "HealthTech · WebRTC", category: "load", tag: "Media quality", tagRu: "Качество медиа", time: 35 },
  { day: 13, title: "gRPC bidi stream backpressure", titleRu: "Backpressure в gRPC bidi stream", industry: "IoT · gRPC", industryRu: "IoT · gRPC", category: "sre", tag: "Bidi streaming", tagRu: "Bidi streaming", time: 30 },
  { day: 14, title: "GraphQL federation: the slow resolver", titleRu: "GraphQL Federation: медленный resolver", industry: "Retail · GraphQL", industryRu: "Ритейл · GraphQL", category: "scale", tag: "Federation", tagRu: "Федерация", time: 25 },
  { day: 15, title: "ISO 20022 payloads with a custom step", titleRu: "ISO 20022: кастомный WASM-шаг", industry: "Banking · WASM", industryRu: "Банкинг · WASM", category: "load", tag: "Experimental WASM step", tagRu: "Экспериментальный WASM-шаг", time: 40 },
  { day: 16, title: "FIX session over raw TCP", titleRu: "FIX-сессия через raw TCP", industry: "Trading · TCP", industryRu: "Трейдинг · TCP", category: "sre", tag: "Session stability", tagRu: "Стабильность сессии", time: 30 },
  { day: 17, title: "UDP telemetry without packet loss", titleRu: "UDP-телеметрия без потери пакетов", industry: "IoT · UDP", industryRu: "IoT · UDP", category: "load", tag: "Packet loss", tagRu: "Потеря пакетов", time: 25 },
  { day: 18, title: "Kafka consumer lag during a flash sale", titleRu: "Kafka consumer lag на распродаже", industry: "E-commerce · Kafka", industryRu: "E-commerce · Kafka", category: "sre", tag: "Consumer lag", tagRu: "Consumer lag", time: 30 },
  { day: 19, title: "One region is down", titleRu: "Один регион недоступен", industry: "Cloud · Multi-region", industryRu: "Облако · Multi-region", category: "sre", tag: "Failover", tagRu: "Failover", time: 30 },
  { day: 20, title: "Capacity forecast with real traffic mix", titleRu: "Ёмкость системы с реальным traffic mix", industry: "Retail · Capacity", industryRu: "Ритейл · Ёмкость", category: "scale", tag: "Capacity model", tagRu: "Модель ёмкости", time: 25 },
  { day: 21, title: "Catch a performance regression in CI", titleRu: "Найди performance regression в CI", industry: "SaaS · CI/CD", industryRu: "SaaS · CI/CD", category: "sre", tag: "Threshold gates", tagRu: "Threshold gates", time: 20 },
  { day: 22, title: "Alerts worth waking for", titleRu: "Алерты, ради которых стоит проснуться", industry: "SRE · Observability", industryRu: "SRE · Наблюдаемость", category: "sre", tag: "SLO alerting", tagRu: "SLO-алертинг", time: 20 },
  { day: 23, title: "Mixed-protocol endurance run", titleRu: "Soak-тест со смешанными протоколами", industry: "Delivery · Polyglot", industryRu: "Доставка · Polyglot", category: "load", tag: "Soak test", tagRu: "Soak-тест", time: 45 },
  { day: 24, title: "The polyglot production finale", titleRu: "Большой polyglot production-финал", industry: "All systems", industryRu: "Все системы", category: "scale", tag: "Final incident", tagRu: "Финальный инцидент", time: 45 },
];

const challengeDetails = {
  1: {
    en: { description: "A flash sale is live and checkout latency is climbing. Reproduce the exact traffic pattern, find the saturated component, and prove your diagnosis with metrics.", incident: "At 14:32 UTC, conversion dropped by 18%. Checkout p95 crossed 800 ms while catalog endpoints remained healthy. The payment provider reports no incidents.", objectives: ["Build a browse-to-checkout traffic model with 10% checkout conversion", "Reproduce the incident using the required stepped profile", "Identify the first component that breaches its latency SLO"], architecture: ["Storefront · Node.js", "Checkout API · 2 replicas", "Redis · cart sessions", "Payment adapter", "PostgreSQL · orders"], baseline: [["Checkout throughput", "250 rps", "1,200 rps", "1,200 rps"], ["Checkout p95", "180 ms", "842 ms", "< 500 ms"], ["Error rate", "0.12%", "2.41%", "< 1.00%"], ["CPU / checkout pod", "34%", "96%", "< 80%"], ["Response body", "orderId + transactionId", "transactionId missing", "orderId + status=paid + transactionId"]], profile: ["Warm-up · 250 rps · 3 min", "Ramp · 250 → 600 rps · 5 min", "Sale peak · 1,200 rps · 10 min"] },
    ru: { description: "Распродажа началась, а задержка оплаты растёт. Воспроизведите точный профиль трафика, найдите насыщенный компонент и подтвердите диагноз метриками.", incident: "В 14:32 UTC конверсия упала на 18%. P95 оплаты превысил 800 мс, хотя каталог работал нормально. Платёжный провайдер не сообщает об инцидентах.", objectives: ["Смоделируйте путь от каталога до оплаты с конверсией 10%", "Воспроизведите инцидент требуемым ступенчатым профилем", "Найдите первый компонент, нарушивший latency SLO"], architecture: ["Storefront · Node.js", "Checkout API · 2 реплики", "Redis · сессии корзины", "Платёжный адаптер", "PostgreSQL · заказы"], baseline: [["RPS оплаты", "250 rps", "1 200 rps", "1 200 rps"], ["P95 оплаты", "180 мс", "842 мс", "< 500 мс"], ["Доля ошибок", "0,12%", "2,41%", "< 1,00%"], ["CPU / под checkout", "34%", "96%", "< 80%"], ["Тело ответа", "orderId + transactionId", "Нет transactionId", "orderId + status=paid + transactionId"]], profile: ["Прогрев · 250 rps · 3 мин", "Рост · 250 → 600 rps · 5 мин", "Пик распродажи · 1 200 rps · 10 мин"] },
  },
  2: {
    en: { description: "Salary day has arrived and thousands of customers are checking balances at once. Establish the bank API's sustainable capacity before latency degrades.", incident: "Balance requests tripled between 08:00 and 08:15. Autoscaling is enabled, but new pods start after the traffic has already arrived.", objectives: ["Establish a clean 150 rps baseline", "Find maximum sustainable throughput without an SLO breach", "Correlate application saturation with scaling events"], architecture: ["API gateway", "Balance API · 2–6 replicas", "Account service", "PostgreSQL · primary", "HPA · CPU target 70%"], baseline: [["Balance throughput", "150 rps", "900 rps", "≥ 750 rps"], ["Balance p95", "95 ms", "1,140 ms", "< 300 ms"], ["Error rate", "0.02%", "0.84%", "< 0.50%"], ["Ready replicas", "2", "6", "Scale before breach"], ["Response body", "accountId + balance + currency", "accountId + balance + currency", "Required fields + numeric balance"]], profile: ["Baseline · 150 rps · 5 min", "Steps · +150 rps every 3 min", "Capacity hold · 10 min"] },
    ru: { description: "В день зарплаты тысячи клиентов одновременно проверяют баланс. Определите устойчивую ёмкость API банка до начала деградации.", incident: "С 08:00 до 08:15 запросы баланса выросли втрое. Автомасштабирование включено, но новые поды запускаются уже после прихода трафика.", objectives: ["Получите чистый baseline на 150 rps", "Найдите максимальный RPS без нарушения SLO", "Свяжите насыщение приложения с событиями масштабирования"], architecture: ["API gateway", "Balance API · 2–6 реплик", "Account service", "PostgreSQL · primary", "HPA · CPU target 70%"], baseline: [["RPS баланса", "150 rps", "900 rps", "≥ 750 rps"], ["P95 баланса", "95 мс", "1 140 мс", "< 300 мс"], ["Доля ошибок", "0,02%", "0,84%", "< 0,50%"], ["Готовые реплики", "2", "6", "Рост до нарушения SLO"], ["Тело ответа", "accountId + balance + currency", "accountId + balance + currency", "Обязательные поля + числовой balance"]], profile: ["Baseline · 150 rps · 5 мин", "Ступени · +150 rps каждые 3 мин", "Проверка ёмкости · 10 мин"] },
  },
  3: {
    en: { description: "Payments are failing, but average latency looks normal. Slice the data by endpoint and percentile to uncover what averages are hiding.", incident: "Support received 43 failed payment reports in ten minutes. The service dashboard still shows a healthy mean response time of 84 ms.", objectives: ["Create a dashboard for p50, p95, p99, and errors", "Correlate p99 latency with failed payments", "Isolate the dependency responsible for tail latency"], architecture: ["Payment API · 3 replicas", "Risk engine", "Acquirer adapter", "Kafka · payment events", "PostgreSQL · transactions"], baseline: [["Payment throughput", "400 rps", "400 rps", "400 rps"], ["Mean / p99 latency", "84 / 190 ms", "84 / 2,800 ms", "p99 < 400 ms"], ["Error rate", "0.05%", "4.30%", "< 0.50%"], ["Risk engine timeouts", "0 / min", "37 / min", "< 2 / min"], ["Response body", "paymentId + status", "Empty body on timeout", "Same paymentId + paid/pending"]], profile: ["Warm-up · 100 rps · 3 min", "Steady load · 400 rps · 15 min", "Keep request mix constant"] },
    ru: { description: "Платежи падают, хотя средняя задержка выглядит нормально. Разделите данные по endpoint и перцентилям, чтобы увидеть скрытую проблему.", incident: "За десять минут поддержка получила 43 жалобы на платежи. Дашборд всё ещё показывает здоровое среднее время ответа — 84 мс.", objectives: ["Создайте дашборд с p50, p95, p99 и ошибками", "Свяжите p99 latency с неуспешными платежами", "Найдите зависимость, ответственную за tail latency"], architecture: ["Payment API · 3 реплики", "Risk engine", "Acquirer adapter", "Kafka · события платежей", "PostgreSQL · транзакции"], baseline: [["RPS платежей", "400 rps", "400 rps", "400 rps"], ["Средняя / p99", "84 / 190 мс", "84 / 2 800 мс", "p99 < 400 мс"], ["Доля ошибок", "0,05%", "4,30%", "< 0,50%"], ["Таймауты risk engine", "0 / мин", "37 / мин", "< 2 / мин"], ["Тело ответа", "paymentId + status", "Пустое body при таймауте", "Тот же paymentId + paid/pending"]], profile: ["Прогрев · 100 rps · 3 мин", "Постоянная нагрузка · 400 rps · 15 мин", "Сохраняйте request mix неизменным"] },
  },
};

Object.assign(challengeDetails, {
  4: {
    en: { description: "Product search returns HTTP 200 while customers see empty results. Validate GraphQL operations against the schema and measure application-level errors separately from transport status.", incident: "During peak search traffic, 7% of responses contain errors while the gateway reports zero HTTP failures.", objectives: ["Run a parameterized search query with std/graphql@v1", "Validate the query using introspection or schema_file", "Track GraphQL errors and resolver latency"], architecture: ["CDN", "GraphQL gateway", "Search resolver", "Inventory subgraph", "Elasticsearch"], baseline: [["Query rate", "90 rps", "450 rps", "450 rps"], ["GraphQL errors", "0.1%", "7.0%", "< 0.5%"], ["Search p95", "210 ms", "1,350 ms", "< 500 ms"], ["Response body", "data.products[]", "data=null + errors[]", "Typed data, no unexpected errors"]], profile: ["Warm-up · 50 VUs · 3 min", "Ramp · 250 VUs · 5 min", "Search peak · 450 VUs · 10 min"] },
    ru: { description: "Поиск возвращает HTTP 200, хотя покупатели видят пустые результаты. Проверьте GraphQL-операции схемой и измерьте ошибки приложения отдельно от транспорта.", incident: "На пике поиска 7% ответов содержат errors, а gateway не фиксирует HTTP-сбоев.", objectives: ["Запустите параметризованный search через std/graphql@v1", "Проверьте запрос через introspection или schema_file", "Измерьте GraphQL errors и latency resolver"], architecture: ["CDN", "GraphQL gateway", "Search resolver", "Inventory subgraph", "Elasticsearch"], baseline: [["RPS запросов", "90 rps", "450 rps", "450 rps"], ["GraphQL errors", "0,1%", "7,0%", "< 0,5%"], ["P95 поиска", "210 мс", "1 350 мс", "< 500 мс"], ["Тело ответа", "data.products[]", "data=null + errors[]", "Типизированная data без неожиданных errors"]], profile: ["Прогрев · 50 VU · 3 мин", "Рост · 250 VU · 5 мин", "Пик поиска · 450 VU · 10 мин"] },
  },
  5: {
    en: { description: "A market-data feed must deliver trades to thousands of concurrent subscribers with bounded message RTT. Find when fan-out starts delaying updates.", incident: "At market open, prices in the UI fall behind the feed by 2.8 seconds although WebSocket handshakes succeed.", objectives: ["Hold concurrent connections with std/ws-connect@v1", "Subscribe and await trades with std/ws-send@v1 and std/ws-recv@v1", "Measure handshake and message RTT during fan-out"], architecture: ["Market data gateway", "WebSocket fan-out", "Ticker plant", "Redis pub/sub", "Trading UI"], baseline: [["Concurrent feeds", "1,000", "10,000", "10,000"], ["Message RTT p95", "45 ms", "2,800 ms", "< 250 ms"], ["Handshake success", "99.99%", "99.90%", "> 99.95%"], ["Message body", "type=trade + price", "Delayed type=trade", "symbol + price + sequence"]], profile: ["Warm-up · 1,000 connections · 3 min", "Ramp · +2,000 connections / min", "Market open · 10,000 connections · 10 min"] },
    ru: { description: "Лента рыночных данных должна доставлять сделки тысячам подписчиков с ограниченным message RTT. Найдите момент деградации fan-out.", incident: "На открытии биржи цены в UI отстают от ленты на 2,8 секунды, хотя WebSocket handshake успешен.", objectives: ["Удерживайте соединения через std/ws-connect@v1", "Подпишитесь и ждите trades через std/ws-send@v1 и std/ws-recv@v1", "Измерьте handshake и message RTT при fan-out"], architecture: ["Market data gateway", "WebSocket fan-out", "Ticker plant", "Redis pub/sub", "Trading UI"], baseline: [["Одновременные ленты", "1 000", "10 000", "10 000"], ["Message RTT p95", "45 мс", "2 800 мс", "< 250 мс"], ["Успешные handshake", "99,99%", "99,90%", "> 99,95%"], ["Тело сообщения", "type=trade + price", "Задержанный type=trade", "symbol + price + sequence"]], profile: ["Прогрев · 1 000 соединений · 3 мин", "Рост · +2 000 соединений / мин", "Открытие биржи · 10 000 соединений · 10 мин"] },
  },
  6: {
    en: { description: "Measure a wallet gRPC service without protobuf codegen. Reuse live channels and compare unary calls with streaming balance updates.", incident: "Unary wallet calls degrade when every iteration reconnects and reloads the schema instead of reusing a channel.", objectives: ["Load the schema using reflection or descriptor_set", "Open a live channel with std/grpc-connect@v1", "Compare unary and streaming message latency"], architecture: ["API gateway", "Wallet gRPC service", "Balance stream", "Ledger service", "PostgreSQL"], baseline: [["Unary rate", "300 rps", "1,500 rps", "1,500 rps"], ["Unary p95", "80 ms", "940 ms", "< 250 ms"], ["Stream message p95", "110 ms", "1,200 ms", "< 400 ms"], ["Response body", "balance + currency", "UNAVAILABLE", "accountId + numeric balance"]], profile: ["Warm-up · 100 VUs · 3 min", "Live channels · 500 VUs · 5 min", "Peak · 1,500 rps · 10 min"] },
    ru: { description: "Измерьте gRPC-кошелёк без protobuf codegen. Переиспользуйте live-каналы и сравните unary-вызовы со стримингом баланса.", incident: "Unary-вызовы деградируют, когда каждая итерация заново открывает канал и загружает схему.", objectives: ["Загрузите схему через reflection или descriptor_set", "Откройте live-канал через std/grpc-connect@v1", "Сравните unary и streaming message latency"], architecture: ["API gateway", "Wallet gRPC service", "Balance stream", "Ledger service", "PostgreSQL"], baseline: [["Unary RPS", "300 rps", "1 500 rps", "1 500 rps"], ["Unary p95", "80 мс", "940 мс", "< 250 мс"], ["Stream message p95", "110 мс", "1 200 мс", "< 400 мс"], ["Тело ответа", "balance + currency", "UNAVAILABLE", "accountId + числовой balance"]], profile: ["Прогрев · 100 VU · 3 мин", "Live-каналы · 500 VU · 5 мин", "Пик · 1 500 rps · 10 мин"] },
  },
  7: {
    en: { description: "Order events are published successfully but arrive late. Compare the in-memory bus with NATS and measure publish-to-consume latency.", incident: "Consumers receive only 8 of 10 order events before the timeout while producer metrics remain healthy.", objectives: ["Publish a burst with std/pubsub@v1", "Subscribe before publishing and wait for every event", "Compare memory and nats driver latency"], architecture: ["Checkout", "NATS · orders.created", "Inventory consumer", "Notification consumer", "Dead-letter monitor"], baseline: [["Publish rate", "500 msg/s", "3,000 msg/s", "3,000 msg/s"], ["E2E p95", "25 ms", "1,900 ms", "< 200 ms"], ["Events received", "100%", "80%", "100%"], ["Message body", "id + total", "Missing events", "Unique id + numeric total"]], profile: ["Warm-up · 500 msg/s · 3 min", "Burst · 3,000 msg/s · 5 min", "Fan-out · 2 consumers · 10 min"] },
    ru: { description: "События заказа публикуются успешно, но приходят с задержкой. Сравните memory bus и NATS, измерив publish-to-consume latency.", incident: "До таймаута потребители получают только 8 из 10 событий, а метрики producer остаются здоровыми.", objectives: ["Опубликуйте burst через std/pubsub@v1", "Подпишитесь до публикации и дождитесь всех событий", "Сравните latency драйверов memory и nats"], architecture: ["Checkout", "NATS · orders.created", "Inventory consumer", "Notification consumer", "Dead-letter monitor"], baseline: [["Скорость публикации", "500 msg/s", "3 000 msg/s", "3 000 msg/s"], ["E2E p95", "25 мс", "1 900 мс", "< 200 мс"], ["Получено событий", "100%", "80%", "100%"], ["Тело сообщения", "id + total", "Потерянные события", "Уникальный id + числовой total"]], profile: ["Прогрев · 500 msg/s · 3 мин", "Burst · 3 000 msg/s · 5 мин", "Fan-out · 2 consumers · 10 мин"] },
  },
  8: {
    en: { description: "A support copilot responds slowly under concurrent streaming requests. Measure time to first token and generation throughput instead of treating it as a plain HTTP API.", incident: "At 120 concurrent completions, TTFT exceeds four seconds and token throughput drops by 55%.", objectives: ["Stream completions with std/llm@v1", "Measure TTFT, tokens/sec, and token usage", "Find the concurrency level where the model server saturates"], architecture: ["Support widget", "LLM gateway", "vLLM · streaming", "GPU workers", "Usage metrics"], baseline: [["Concurrent completions", "20", "120", "≤ 120"], ["TTFT p95", "420 ms", "4,200 ms", "< 1,000 ms"], ["Generation", "85 tok/s", "38 tok/s", "> 60 tok/s"], ["Response body", "SSE deltas + usage", "Missing final usage", "Content + prompt/completion tokens"]], profile: ["Warm-up · 20 VUs · 3 min", "Steps · +20 VUs every 2 min", "Peak · 120 streaming completions · 10 min"] },
    ru: { description: "LLM-копилот поддержки медленно отвечает при конкурентных стриминговых запросах. Измерьте TTFT и скорость генерации вместо обычных HTTP-метрик.", incident: "При 120 конкурентных completion TTFT превышает четыре секунды, а скорость генерации падает на 55%.", objectives: ["Запустите streaming completion через std/llm@v1", "Измерьте TTFT, tokens/sec и token usage", "Найдите concurrency, при которой model server насыщается"], architecture: ["Support widget", "LLM gateway", "vLLM · streaming", "GPU workers", "Usage metrics"], baseline: [["Конкурентные completion", "20", "120", "≤ 120"], ["TTFT p95", "420 мс", "4 200 мс", "< 1 000 мс"], ["Генерация", "85 tok/s", "38 tok/s", "> 60 tok/s"], ["Тело ответа", "SSE deltas + usage", "Нет финального usage", "Content + prompt/completion tokens"]], profile: ["Прогрев · 20 VU · 3 мин", "Ступени · +20 VU каждые 2 мин", "Пик · 120 streaming completion · 10 мин"] },
  },
});

Object.assign(challengeDetails, window.AOL_EXTENDED_DETAILS);

const localDevelopment = ["localhost", "127.0.0.1", "::1"].includes(location.hostname);
function challengeAvailable(day) {
  return localDevelopment || Date.now() >= Date.UTC(2026, 11, day, 9, 0, 0);
}
const grid = document.querySelector("#calendar-grid");
const dialog = document.querySelector("#challenge-dialog");
const dialogContent = document.querySelector("#dialog-content");
const toast = document.querySelector("#toast");
let completed = new Set(JSON.parse(localStorage.getItem("advent-of-load-progress") || "[]"));
let activeDay = null;
let activeTab = "brief";
let toastTimer;
let baselineTimer;
const workspaceSessions = new Map();
const icons = {
  locked: '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>',
  check: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg>',
};

function copy(challenge) {
  return { title: activeLocale === "ru" ? challenge.titleRu : challenge.title, industry: activeLocale === "ru" ? challenge.industryRu : challenge.industry, tag: activeLocale === "ru" ? challenge.tagRu : challenge.tag, time: `${challenge.time} ${activeLocale === "ru" ? "мин" : "min"}` };
}

async function renderLeaderboard() {
  const container = document.querySelector("#leaderboard-body");
  try {
    const response = await fetch("/api/leaderboard", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("leaderboard_unavailable");
    const { participants } = await response.json();
    const rows = participants.map((participant, index) => {
      const current = authUser?.login === participant.handle;
      const latest = participant.latest;
      return `<tr class="${current ? "is-current" : ""}"><td><span class="rank-badge ${index < 3 ? `top-${index + 1}` : ""}">${String(index + 1).padStart(2, "0")}</span></td><td><div class="participant-cell"><span class="participant-avatar">${participant.handle.slice(0, 2).toUpperCase()}</span><div><b>@${participant.handle}</b><small>${current ? t("leaderboard.you") : "GitHub"}</small></div></div></td><td><div class="completion-cell"><span><b>${participant.completed}</b> / 24</span><div><i style="width:${(participant.completed / 24) * 100}%"></i></div></div></td><td><span class="streak-value">${participant.streak} ${t("leaderboard.days")}</span></td><td><strong class="score-value">${participant.score.toLocaleString(activeLocale === "ru" ? "ru-RU" : "en-US")}</strong></td><td><a class="latest-day" href="${latest.url}" target="_blank" rel="noreferrer" title="GitHub submission #${latest.number}">DAY ${String(latest.day).padStart(2, "0")} ↗</a></td></tr>`;
    }).join("");
    container.innerHTML = rows || `<tr><td colspan="6" class="leaderboard-empty">${t("leaderboard.empty")}</td></tr>`;
  } catch {
    container.innerHTML = `<tr><td colspan="6" class="leaderboard-empty">${t("leaderboard.unavailable")}</td></tr>`;
  }
}

async function syncVerifiedSubmissions() {
  const response = await fetch("/api/submissions", { headers: { Accept: "application/json" } }).catch(() => null);
  if (!response?.ok) return;
  const result = await response.json();
  result.days.forEach((day) => completed.add(day));
  localStorage.setItem("advent-of-load-progress", JSON.stringify([...completed]));
  renderCalendar();
}

function renderCalendar() {
  grid.innerHTML = challenges.map((challenge) => {
    const localized = copy(challenge);
    const isComplete = completed.has(challenge.day);
    const available = challengeAvailable(challenge.day);
    const state = isComplete ? "completed" : available ? "available" : "locked";
    const icon = isComplete ? icons.check : available ? icons.arrow : icons.locked;
    return `<button class="challenge-card ${state}" data-day="${challenge.day}" data-category="${challenge.category}" ${available ? "" : 'aria-disabled="true"'} aria-label="Day ${challenge.day}: ${localized.title}">
      <div class="card-top"><span class="day-number">DAY ${String(challenge.day).padStart(2, "0")}</span><span class="card-state">${icon}</span></div><span class="card-industry">${localized.industry}</span><h3>${localized.title}</h3><div class="card-bottom"><span class="card-tag">${localized.tag}</span><span class="card-time">${localized.time}</span></div></button>`;
  }).join("");
  updateProgress();
  renderLeaderboard();
}

function updateProgress() {
  document.querySelector("#completed-count").textContent = completed.size;
  document.querySelector("#progress-bar").style.width = `${(completed.size / challenges.length) * 100}%`;
}

function briefTemplate(challenge, details) {
  const localized = copy(challenge);
  const isComplete = completed.has(challenge.day);
  return `<p class="dialog-description">${details.description}</p>
    <div class="incident-box"><strong>${t("dialog.problem")}</strong><br>${details.incident}</div>
    <div class="brief-block"><span class="section-kicker">${t("dialog.system")}</span><div class="environment-note"><span>●</span>${t("dialog.environment")}</div><div class="architecture-flow">${details.architecture.map((service, index) => `${index ? '<i>→</i>' : ""}<div>${service}</div>`).join("")}</div></div>
    <div class="brief-block"><span class="section-kicker">${t("dialog.baseline")}</span><div class="baseline-table-wrap"><table class="baseline-table"><thead><tr><th>${t("dialog.metric")}</th><th>${t("dialog.normal")}</th><th>${t("dialog.incident")}</th><th>${t("dialog.target")}</th></tr></thead><tbody>${details.baseline.map((row) => `<tr>${row.map((cell, index) => `<td class="${index === 3 ? "target-cell" : ""}">${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div></div>
    <div class="brief-columns"><div><span class="section-kicker">${t("dialog.mission")}</span><ul class="objectives">${details.objectives.map((objective) => `<li>${objective}</li>`).join("")}</ul></div><div><span class="section-kicker">${t("dialog.loadProfile")}</span><ol class="load-profile">${details.profile.map((step) => `<li>${step}</li>`).join("")}</ol></div></div>
    <div class="dialog-footer"><small>PerfScale OSS · ${localized.time}</small><div class="dialog-footer-actions"><button class="button button-secondary complete-button ${isComplete ? "is-complete" : ""}" id="complete-challenge">${isComplete ? t("dialog.completed") : t("dialog.complete")}</button><a class="button button-primary" href="workspace.html?day=${challenge.day}&lang=${activeLocale}" target="_blank" rel="noopener">${t("dialog.accept")}</a></div></div>`;
}

function getWorkspaceSession() {
  if (!workspaceSessions.has(activeDay)) {
    const targetRps = activeDay === 1 ? 1200 : activeDay === 2 ? 750 : 400;
    workspaceSessions.set(activeDay, {
      activeFile: "challenge.yaml",
      openFiles: ["challenge.yaml"],
      files: {
        "challenge.yaml": `name: day-${String(activeDay).padStart(2, "0")}-${activeDay === 1 ? "black-friday" : activeDay === 2 ? "payday" : "payment-tail"}\ndescription: Advent of Load challenge\n\ntarget:\n  url: http://localhost:3000\n  endpoints:\n    - GET /api/products\n    - POST /api/checkout\n\nload:\n  executor: ramping-arrival-rate\n  startRate: 250\n  timeUnit: 1s\n  stages:\n    - target: ${targetRps}\n      duration: 5m\n    - target: ${targetRps}\n      duration: 10m\n\nthresholds:\n  http_req_failed: rate < 0.01\n  http_req_duration: p(95) < 500\n`,
        "baseline.yaml": `name: baseline\ntarget:\n  url: http://localhost:3000\n\nload:\n  executor: constant-arrival-rate\n  rate: 250\n  duration: 3m\n\noutput:\n  json: results/baseline.json\n`,
        "config.yaml": `vus: 50\nduration: 3m\n\nreport:\n  reporters:\n    - use: std/report/json@v1\n      with: { path: results/run.json }\n`,
        "checkout.js": `export async function checkout(cart) {\n  const session = await redis.get(cart.sessionId);\n  const order = await db.orders.create({\n    items: cart.items,\n    status: 'pending',\n  });\n\n  const payment = await paymentProvider.authorize({\n    orderId: order.id,\n    amount: cart.total,\n  });\n\n  return { order, payment, session };\n}\n`,
        "baseline.json": `{\n  "rps": 250,\n  "latency": { "p50": 82, "p95": 180, "p99": 260 },\n  "errorRate": 0.0012,\n  "status": "passed"\n}\n`,
      },
    });
  }
  return workspaceSessions.get(activeDay);
}

function editorEscape(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function workspaceTemplate() {
  const session = getWorkspaceSession();
  const files = ["challenge.yaml", "baseline.yaml", "config.yaml", "checkout.js", "baseline.json"];
  return `<div class="workspace-intro compact"><span class="section-kicker">${t("workspace.kicker")}</span><p>${t("workspace.description")}</p><a class="button button-secondary workspace-full-link" href="workspace.html?day=${activeDay}&lang=${activeLocale}" target="_blank" rel="noopener">${t("dialog.fullWorkspace")}</a></div>
    <div class="ide-shell">
      <div class="ide-titlebar"><div class="ide-window-dots"><i></i><i></i><i></i></div><span>advent-of-load / day-${String(activeDay).padStart(2, "0")}</span><div class="ide-run-controls"><span id="terminal-status">${t("workspace.ready")}</span><button id="run-baseline">▶ ${t("workspace.run")}</button></div></div>
      <div class="ide-body">
        <div class="ide-activity" aria-hidden="true"><span class="active">▤</span><span>⌕</span><span>⑂</span><span>▷</span><span>⊞</span></div>
        <aside class="ide-explorer"><div class="explorer-title">EXPLORER <span>⋯</span></div><div class="explorer-project">⌄ ADVENT-OF-LOAD</div><div class="folder-row">⌄ ▱ DAY-${String(activeDay).padStart(2, "0")}</div>${files.map((file) => `<button class="ide-file ${file === session.activeFile ? "active" : ""}" data-file="${file}"><span class="file-icon ${file.endsWith("yaml") ? "yaml" : file.endsWith("js") ? "js" : "json"}">${file.endsWith("yaml") ? "Y" : file.endsWith("js") ? "JS" : "{}"}</span>${file}</button>`).join("")}<div class="folder-row collapsed">› ▱ RESULTS</div></aside>
        <div class="ide-editor-pane">
          <div class="ide-tabs" id="ide-tabs">${session.openFiles.map((file) => `<button data-open-file="${file}" class="${file === session.activeFile ? "active" : ""}">${file}<span>×</span></button>`).join("")}</div>
          <div class="ide-breadcrumb">day-${String(activeDay).padStart(2, "0")} <span>›</span> <b id="active-file-name">${session.activeFile}</b></div>
          <div class="code-editor-wrap"><pre class="line-numbers" id="line-numbers" aria-hidden="true"></pre><textarea id="code-editor" aria-label="Code editor" spellcheck="false" wrap="off">${editorEscape(session.files[session.activeFile])}</textarea></div>
          <div class="ide-terminal"><div class="terminal-tabs"><span class="active">TERMINAL</span><span>PROBLEMS <b>0</b></span><span>OUTPUT</span></div><pre id="terminal-output">$ npm run env:start\n✓ Test application ready on :3000\n✓ PerfScale OSS connected\n$ </pre></div>
        </div>
      </div>
      <div class="ide-statusbar"><span>⑂ main*</span><span>WebContainer · isolated</span><span>Ln 1, Col 1 &nbsp; Spaces: 2 &nbsp; UTF-8</span></div>
    </div>
    <div class="mock-disclaimer">${t("workspace.note")}</div>`;
}

function updateLineNumbers() {
  const editor = document.querySelector("#code-editor");
  const numbers = document.querySelector("#line-numbers");
  if (!editor || !numbers) return;
  numbers.textContent = editor.value.split("\n").map((_, index) => index + 1).join("\n");
  numbers.scrollTop = editor.scrollTop;
}

function openWorkspaceFile(file) {
  const session = getWorkspaceSession();
  if (!session.files[file]) return;
  session.activeFile = file;
  if (!session.openFiles.includes(file)) session.openFiles.push(file);
  document.querySelectorAll("[data-file]").forEach((button) => button.classList.toggle("active", button.dataset.file === file));
  document.querySelector("#active-file-name").textContent = file;
  document.querySelector("#ide-tabs").innerHTML = session.openFiles.map((name) => `<button data-open-file="${name}" class="${name === file ? "active" : ""}">${name}<span>×</span></button>`).join("");
  document.querySelectorAll("[data-open-file]").forEach((button) => button.addEventListener("click", () => openWorkspaceFile(button.dataset.openFile)));
  const editor = document.querySelector("#code-editor");
  editor.value = session.files[file];
  editor.scrollTop = 0;
  updateLineNumbers();
  editor.focus();
}

function submitTemplate() {
  return submissionTemplate("brief");
}

function renderChallenge(tab = activeTab) {
  const challenge = challenges.find((item) => item.day === activeDay);
  if (!challenge) return;
  activeTab = tab;
  clearTimeout(baselineTimer);
  const localized = copy(challenge);
  const details = challengeDetails[activeDay]?.[activeLocale];
  const body = tab === "workspace" ? workspaceTemplate() : tab === "submit" ? submitTemplate() : briefTemplate(challenge, details);
  dialogContent.innerHTML = `<div class="dialog-meta">DAY ${String(activeDay).padStart(2, "0")} <span>${localized.industry}</span> <span>${localized.time}</span></div><h2>${localized.title}</h2><div class="dialog-tabs" role="tablist"><button role="tab" data-tab="brief" aria-selected="${tab === "brief"}" class="${tab === "brief" ? "active" : ""}">${t("dialog.brief")}</button><button role="tab" data-tab="workspace" aria-selected="${tab === "workspace"}" class="${tab === "workspace" ? "active" : ""}">${t("dialog.workspace")}</button><button role="tab" data-tab="submit" aria-selected="${tab === "submit"}" class="${tab === "submit" ? "active" : ""}">${t("dialog.submit")}</button></div><div class="dialog-tab-content">${body}</div>`;
  dialogContent.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", () => renderChallenge(button.dataset.tab)));
  document.querySelector("#complete-challenge")?.addEventListener("click", toggleComplete);
  document.querySelector("#run-baseline")?.addEventListener("click", runBaseline);
  document.querySelectorAll("[data-file]").forEach((button) => button.addEventListener("click", () => openWorkspaceFile(button.dataset.file)));
  document.querySelectorAll("[data-open-file]").forEach((button) => button.addEventListener("click", () => openWorkspaceFile(button.dataset.openFile)));
  const editor = document.querySelector("#code-editor");
  if (editor) {
    updateLineNumbers();
    editor.addEventListener("input", () => { getWorkspaceSession().files[getWorkspaceSession().activeFile] = editor.value; updateLineNumbers(); });
    editor.addEventListener("scroll", updateLineNumbers);
    editor.addEventListener("keydown", (event) => {
      if (event.key === "Tab") {
        event.preventDefault();
        const start = editor.selectionStart;
        editor.setRangeText("  ", start, editor.selectionEnd, "end");
        getWorkspaceSession().files[getWorkspaceSession().activeFile] = editor.value;
        updateLineNumbers();
      }
    });
  }
  if (tab === "submit") bindSubmission({
    prefix: "brief",
    day: activeDay,
    files: getWorkspaceSession().files,
    reopen: () => renderChallenge("submit"),
    onSubmitted: () => { completed.add(activeDay); saveProgress(); showToast(t("toast.submitted")); },
  });
}

function openChallenge(day) {
  if (!challengeAvailable(day)) return;
  activeDay = day;
  activeTab = "brief";
  renderChallenge();
  dialog.showModal();
}

function runBaseline() {
  const button = document.querySelector("#run-baseline");
  const output = document.querySelector("#terminal-output");
  button.disabled = true;
  button.textContent = t("workspace.running");
  document.querySelector("#terminal-status").textContent = "RUNNING";
  output.textContent = "$ perfscale run baseline.yaml\n✓ Load profile validated\n✓ Generating baseline traffic…";
  baselineTimer = setTimeout(() => {
    output.textContent += "\n✓ Baseline complete\n  250 rps · p95 180 ms · errors 0.12%\n  Saved to results/baseline.json\n$ ";
    button.textContent = t("workspace.run") + " →";
    button.disabled = false;
    document.querySelector("#terminal-status").textContent = "BASELINE PASS";
  }, 900);
}

function toggleComplete() {
  if (completed.has(activeDay)) completed.delete(activeDay);
  else { completed.add(activeDay); showToast(t("toast.complete")); }
  saveProgress();
  dialog.close();
}

function saveProgress() {
  localStorage.setItem("advent-of-load-progress", JSON.stringify([...completed]));
  renderCalendar();
}

function showToast(template) {
  toast.textContent = template.replace("{day}", String(activeDay).padStart(2, "0"));
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 3000);
}

grid.addEventListener("click", (event) => {
  const card = event.target.closest("[data-day]");
  if (card) openChallenge(Number(card.dataset.day));
});

document.addEventListener("advent-auth-changed", renderLeaderboard);
document.querySelectorAll("[data-open-challenge]").forEach((button) => button.addEventListener("click", () => openChallenge(Number(button.dataset.openChallenge))));
document.querySelectorAll("[data-locale]").forEach((button) => button.addEventListener("click", () => setLocale(button.dataset.locale)));
document.querySelectorAll(".filter").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach((filter) => filter.classList.remove("active"));
    button.classList.add("active");
    document.querySelectorAll(".challenge-card").forEach((card) => { card.hidden = button.dataset.filter !== "all" && card.dataset.category !== button.dataset.filter; });
  });
});

document.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});

function animateMetrics() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const values = [[2847,1204,842,2.41],[2912,1238,816,2.18],[2996,1261,905,2.72],[2874,1219,858,2.34]];
  let index = 0;
  setInterval(() => {
    index = (index + 1) % values.length;
    const [users, rps, latency, errors] = values[index];
    document.querySelector("#users-value").textContent = users.toLocaleString("en-US");
    document.querySelector("#rps-value").innerHTML = `${rps.toLocaleString("en-US")} <small>rps</small>`;
    document.querySelector("#latency-value").innerHTML = `${latency} <small>ms</small>`;
    document.querySelector("#errors-value").innerHTML = `${errors.toFixed(2)} <small>%</small>`;
  }, 2600);
}

applyStaticTranslations();
renderCalendar();
animateMetrics();
