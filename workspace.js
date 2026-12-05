const params = new URLSearchParams(location.search);
const day = Math.min(24, Math.max(1, Number(params.get("day")) || 1));
const localDevelopment = ["localhost", "127.0.0.1", "::1"].includes(location.hostname);
const challengeAvailable = localDevelopment || Date.now() >= Date.UTC(2026, 11, day, 9, 0, 0);
const titles = {
  en: { 1: "The Black Friday checkout", 2: "Payday at the digital bank", 3: "The silent payment failures", 4: "GraphQL search: errors behind HTTP 200", 5: "WebSocket market data fan-out", 6: "gRPC wallet under load", 7: "NATS order events roundtrip", 8: "LLM support copilot: first token" },
  ru: { 1: "Black Friday: оплата заказа", 2: "Зарплатный день в digital-банке", 3: "Скрытые сбои платежей", 4: "GraphQL: ошибки за статусом HTTP 200", 5: "WebSocket: fan-out рыночных данных", 6: "gRPC-кошелёк под нагрузкой", 7: "NATS: roundtrip событий заказа", 8: "LLM-копилот: время первого токена" },
};
for (const [dayNumber, item] of Object.entries(window.AOL_WORKSPACE_DAYS)) {
  titles.en[dayNumber] = item.title[0];
  titles.ru[dayNumber] = item.title[1];
}
const perfscaleActions = [
  ["std/http@v1", "HTTP request"], ["std/graphql@v1", "GraphQL operation"], ["std/check@v1", "Assertions"], ["std/thresholds@v1", "Optional SLO gate"], ["std/sleep@v1", "Pause iteration"], ["std/log@v1", "Write log"],
  ["std/tcp@v1", "TCP connection"], ["std/udp@v1", "UDP message"], ["std/pubsub@v1", "Publish/subscribe"], ["std/llm@v1", "LLM request"], ["std/ws@v1", "WebSocket session"], ["std/ws-connect@v1", "WebSocket connect"], ["std/ws-send@v1", "WebSocket send"], ["std/ws-recv@v1", "WebSocket receive"],
  ["std/grpc@v1", "gRPC session"], ["std/grpc-connect@v1", "gRPC connect"], ["std/grpc-call@v1", "gRPC call"], ["std/grpc-stream-open@v1", "gRPC stream open"], ["std/grpc-stream-send@v1", "gRPC stream send"], ["std/grpc-stream-recv@v1", "gRPC stream receive"], ["std/grpc-stream-close@v1", "gRPC stream close"],
  ["std/db-connect@v1", "Database connect"], ["std/db-query@v1", "Database query"], ["std/db-tx-begin@v1", "Begin transaction"], ["std/db-tx-commit@v1", "Commit transaction"], ["std/db-tx-rollback@v1", "Rollback transaction"], ["std/db-close@v1", "Database close"],
  ["std/file-read@v1", "Read file"], ["std/read-json@v1", "Read JSON"], ["std/file-write@v1", "Write file"], ["std/set_shared_variable@v1", "Set shared variable"], ["std/get_shared_variable@v1", "Get shared variable"],
];
const actionWithFields = {
  "std/http@v1": ["method", "url", "headers", "body", "timeout_ms"],
  "std/graphql@v1": ["url", "query", "query_file", "variables", "operation", "method", "schema_file", "introspection"],
  "std/llm@v1": ["url", "endpoint", "model", "prompt", "messages", "api_key", "max_tokens", "stream", "params", "timeout_ms"],
  "std/ws@v1": ["url", "messages", "subprotocols", "timeout_ms"],
  "std/ws-connect@v1": ["url", "subprotocols", "headers"],
  "std/ws-send@v1": ["id", "send", "send_base64", "repeat", "interval_ms"],
  "std/ws-recv@v1": ["id", "until_contains", "until_json", "count", "timeout"],
  "std/grpc@v1": ["url", "reflection", "descriptor_set", "method", "payload", "metadata", "timeout_ms"],
  "std/grpc-connect@v1": ["url", "reflection", "descriptor_set", "metadata"],
  "std/grpc-call@v1": ["id", "method", "payload", "metadata", "timeout_ms"],
  "std/grpc-stream-open@v1": ["id", "method", "payload", "metadata"],
  "std/grpc-stream-send@v1": ["id", "payload", "payload_base64", "repeat", "interval_ms", "timeout"],
  "std/grpc-stream-recv@v1": ["id", "until_contains", "until_json", "count", "timeout"],
  "std/grpc-stream-close@v1": ["id", "expect_status", "timeout"],
  "std/tcp@v1": ["address", "host", "port", "send", "send_base64", "read", "read_bytes", "expect", "timeout"],
  "std/udp@v1": ["address", "host", "port", "send", "send_base64", "read", "read_bytes", "expect", "timeout"],
  "std/pubsub@v1": ["driver", "url", "subject", "publish", "subscribe", "scope", "flush", "options"],
  "std/thresholds@v1": ["http_req_failed", "http_req_duration", "pubsub_e2e_ms", "llm_ttft_ms"],
  "std/sleep@v1": ["duration"], "std/log@v1": ["message", "level"],
};
let completionIndex = 0;
const storageKey = `advent-of-load-workspace-v9-${day}`;

function bodyRequirements(dayNumber, locale) {
  if (dayNumber > 8) {
    const item = window.AOL_WORKSPACE_DAYS[dayNumber];
    const protocolAssertions = {
      9: "FIX ExecutionReport must contain `35=8`, the original `11=ClOrdID`, `39=2`, and no duplicate order IDs.",
      12: "The WebSocket answer must contain `type: \"answer\"`, `sessionId`, numeric `rtt`, `jitter`, `packetsLost`, and `framesDecoded`.",
      13: "Every gRPC stream message must contain `deviceId`, monotonic `seq`, numeric `value`, `timestamp`, and bounded `pending`.",
      16: "The TCP FIX ExecutionReport must contain `35=8`, `34=SeqNum`, ordered `11=ClOrdID`, and `39=2` without sequence gaps.",
      17: "Each UDP acknowledgement must contain `deviceId`, the original `seq`, numeric `reading`, and `duplicate: false`.",
      18: "Each NATS reservation event must contain a unique `orderId`, `sku`, and `reserved: true`; every published event must be consumed once.",
      23: "Assert the HTTP tracking body, ordered WebSocket `location` messages with `sequence`, and one NATS event per published order.",
      24: "Assert GraphQL `data.product`, a sequenced WebSocket `trade`, a unique NATS event ID, and HTTP 201 with `orderId` plus `status: \"paid\"`.",
    };
    const assertion = dayNumber === 17 && locale === "ru" ? "WebContainer не поддерживает `node:dgram`. Запустите `app/udp-server.ts` и `baseline.yaml` через native PerfScale CLI на своей машине; HTTP-замена не используется. Ответ UDP должен содержать `deviceId`, `seq`, `reading`, `duplicate: false`." : locale === "ru" ? `Проверьте сообщение native-протокола и обязательные поля: \`${Object.keys(item.body).join("`, `")}\`.` : dayNumber === 17 ? "WebContainer cannot open UDP sockets. Run `app/udp-server.ts` and `baseline.yaml` with the native PerfScale CLI on your machine; no HTTP fallback is used. The UDP acknowledgement must contain `deviceId`, `seq`, `reading`, and `duplicate: false`." : protocolAssertions[dayNumber];
    if (locale === "en" && protocolAssertions[dayNumber]) return `\n### Body assertions\n${assertion}\n`;
    if (locale === "ru" && protocolAssertions[dayNumber]) return `\n### Проверка body\n${assertion}\n`;
    return `\n### ${locale === "ru" ? "Проверка body" : "Body assertions"}\n${locale === "ru" ? `Проверьте ответ \`${item.method || "GET"} ${item.endpoint}\` и обязательные поля: \`${Object.keys(item.body).join("`, `")}\`.` : `Assert the \`${item.method || "GET"} ${item.endpoint}\` response and required fields: \`${Object.keys(item.body).join("`, `")}\`.`}\n`;
  }
  if (dayNumber === 1) {
    return locale === "ru" ? `\n### Проверка body\nЗапрос \`POST /api/checkout\`:\n\`\`\`json\n{\n  "customerId": "usr_1024",\n  "items": [{ "sku": "SKU-42", "quantity": 1 }],\n  "currency": "USD"\n}\n\`\`\`\nУспешный ответ **201 Created** должен содержать непустые \`orderId\`, \`payment.transactionId\`, поле \`status: "paid"\` и числовой \`total\`. Для ответа с ошибкой проверьте \`code\` и \`message\`; поле \`stack\` возвращаться не должно.\n` : `\n### Body assertions\nRequest for \`POST /api/checkout\`:\n\`\`\`json\n{\n  "customerId": "usr_1024",\n  "items": [{ "sku": "SKU-42", "quantity": 1 }],\n  "currency": "USD"\n}\n\`\`\`\nA successful **201 Created** response must contain non-empty \`orderId\`, \`payment.transactionId\`, \`status: "paid"\`, and a numeric \`total\`. Error responses must contain \`code\` and \`message\`, and must not expose \`stack\`.\n`;
  }
  if (dayNumber === 2) {
    return locale === "ru" ? `\n### Проверка body\nУ \`GET /api/balance?accountId=acc_1024\` нет тела запроса. Успешный ответ **200 OK** должен содержать \`accountId\`, числовой \`balance\` и трёхбуквенный \`currency\`. Тело ошибки должно содержать \`code\` и \`message\`.\n` : `\n### Body assertions\n\`GET /api/balance?accountId=acc_1024\` has no request body. A successful **200 OK** response must contain \`accountId\`, a numeric \`balance\`, and a three-letter \`currency\`. Error responses must contain \`code\` and \`message\`.\n`;
  }
  const protocolBodies = {
    4: locale === "ru" ? "Ответ GraphQL должен содержать `data.products[]`. HTTP 200 с непустым `errors[]` считается ошибкой задания; проверьте `path` и `extensions.code`." : "The GraphQL response must contain `data.products[]`. HTTP 200 with a non-empty `errors[]` fails the challenge; assert `path` and `extensions.code`.",
    5: locale === "ru" ? "Сообщение trade должно содержать `type: \"trade\"`, `symbol`, числовой `price` и монотонный `sequence`. Пропуск sequence фиксируется как потеря." : "Each trade message must contain `type: \"trade\"`, `symbol`, numeric `price`, and a monotonic `sequence`. A sequence gap counts as message loss.",
    6: locale === "ru" ? "Unary-ответ должен содержать `accountId`, числовой `balance` и `currency`. gRPC status должен быть `OK`; `UNAVAILABLE` недопустим." : "The unary response must contain `accountId`, numeric `balance`, and `currency`. gRPC status must be `OK`; `UNAVAILABLE` fails the challenge.",
    7: locale === "ru" ? "Каждое событие должно содержать уникальный `id` и числовой `total`. До таймаута должны прийти все опубликованные сообщения без дублей." : "Each event must contain a unique `id` and numeric `total`. Every published message must arrive before the timeout without duplicates.",
    8: locale === "ru" ? "SSE-поток должен содержать текстовые deltas и финальный `usage` с `prompt_tokens` и `completion_tokens`. Пустой `content` считается ошибкой." : "The SSE stream must contain text deltas and final `usage` with `prompt_tokens` and `completion_tokens`. Empty `content` fails the challenge.",
  };
  if (protocolBodies[dayNumber]) return `\n### ${locale === "ru" ? "Проверка body" : "Body assertions"}\n${protocolBodies[dayNumber]}\n`;
  return locale === "ru" ? `\n### Проверка body\nЗапрос \`POST /api/payments\` должен содержать \`paymentId\`, положительный числовой \`amount\`, \`currency\` и непустой \`idempotencyKey\`. Ответ **201 Created** должен содержать тот же \`paymentId\` и \`status\`. При таймауте risk engine допускается \`status: "pending"\`, но не пустое тело.\n` : `\n### Body assertions\nThe \`POST /api/payments\` request must contain \`paymentId\`, a positive numeric \`amount\`, \`currency\`, and a non-empty \`idempotencyKey\`. A **201 Created** response must contain the same \`paymentId\` and \`status\`. On a risk engine timeout, \`status: "pending"\` is allowed, but an empty response body is not.\n`;
}

const taskMetricRows = {
  1: [["Checkout throughput", "RPS оплаты", "250 rps", "1,200 rps", "1,200 rps"], ["Checkout p95", "P95 оплаты", "180 ms", "842 ms", "< 500 ms"], ["Error rate", "Доля ошибок", "0.12%", "2.41%", "< 1%"], ["Response body", "Тело ответа", "orderId + transactionId", "transactionId missing", "orderId + paid + transactionId"]],
  2: [["Balance throughput", "RPS баланса", "150 rps", "900 rps", "≥ 750 rps"], ["Balance p95", "P95 баланса", "95 ms", "1,140 ms", "< 300 ms"], ["Error rate", "Доля ошибок", "0.02%", "0.84%", "< 0.5%"], ["Response body", "Тело ответа", "accountId + balance + currency", "Valid body", "Required fields + numeric balance"]],
  3: [["Payment throughput", "RPS платежей", "400 rps", "400 rps", "400 rps"], ["Mean / p99 latency", "Средняя / p99", "84 / 190 ms", "84 / 2,800 ms", "p99 < 400 ms"], ["Error rate", "Доля ошибок", "0.05%", "4.30%", "< 0.5%"], ["Response body", "Тело ответа", "paymentId + status", "Empty body on timeout", "paymentId + paid/pending"]],
  4: [["Query rate", "RPS запросов", "90 rps", "450 rps", "450 rps"], ["GraphQL errors", "GraphQL errors", "0.1%", "7.0%", "< 0.5%"], ["Search p95", "P95 поиска", "210 ms", "1,350 ms", "< 500 ms"], ["Response body", "Тело ответа", "data.products[]", "data=null + errors[]", "Typed data, no unexpected errors"]],
  5: [["Concurrent feeds", "Одновременные ленты", "1,000", "10,000", "10,000"], ["Message RTT p95", "Message RTT p95", "45 ms", "2,800 ms", "< 250 ms"], ["Handshake success", "Успешные handshake", "99.99%", "99.90%", "> 99.95%"], ["Message body", "Тело сообщения", "type=trade + price", "Delayed trade", "symbol + price + sequence"]],
  6: [["Unary rate", "Unary RPS", "300 rps", "1,500 rps", "1,500 rps"], ["Unary p95", "Unary p95", "80 ms", "940 ms", "< 250 ms"], ["Stream message p95", "Stream message p95", "110 ms", "1,200 ms", "< 400 ms"], ["Response body", "Тело ответа", "balance + currency", "UNAVAILABLE", "accountId + numeric balance"]],
  7: [["Publish rate", "Скорость публикации", "500 msg/s", "3,000 msg/s", "3,000 msg/s"], ["E2E p95", "E2E p95", "25 ms", "1,900 ms", "< 200 ms"], ["Events received", "Получено событий", "100%", "80%", "100%"], ["Message body", "Тело сообщения", "id + total", "Missing events", "Unique id + numeric total"]],
  8: [["Concurrent completions", "Конкурентные completion", "20", "120", "≤ 120"], ["TTFT p95", "TTFT p95", "420 ms", "4,200 ms", "< 1,000 ms"], ["Generation", "Генерация", "85 tok/s", "38 tok/s", "> 60 tok/s"], ["Response body", "Тело ответа", "SSE deltas + usage", "Missing final usage", "Content + token usage"]],
};

function taskBaselineTable(dayNumber, locale) {
  const headers = locale === "ru" ? ["Метрика", "Baseline", "Инцидент", "Цель"] : ["Metric", "Baseline", "Incident", "Target"];
  const metricRows = taskMetricRows[dayNumber] || [["Baseline", "Baseline", window.AOL_WORKSPACE_DAYS[dayNumber].baseline, window.AOL_WORKSPACE_DAYS[dayNumber].target, window.AOL_WORKSPACE_DAYS[dayNumber].target]];
  const rows = metricRows.map(([en, ru, ...values]) => [locale === "ru" ? ru : en, ...values]);
  return `| ${headers.join(" | ")} |\n| ${headers.map(() => "---").join(" | ")} |\n${rows.map((row) => `| ${row.join(" | ")} |`).join("\n")}\n`;
}

function taskMarkdown(dayNumber, locale) {
  const content = {
    en: {
      1: ["The Black Friday checkout", "Checkout latency is degrading during a flash sale. Reproduce the incident, find the saturated component, and prove the root cause with metrics.", "Storefront → Checkout API (2 replicas) → Redis → Payment adapter → PostgreSQL", "250 rps · p95 180 ms · errors 0.12%", "1,200 rps · p95 < 500 ms · errors < 1%", "Warm-up 250 rps / 3 min → ramp to 600 rps / 5 min → peak 1,200 rps / 10 min"],
      2: ["Payday at the digital bank", "Find the maximum sustainable capacity of the balance API before latency breaches the SLO.", "API gateway → Balance API (2–6 replicas) → Account service → PostgreSQL", "150 rps · p95 95 ms · errors 0.02%", "≥ 750 rps · p95 < 300 ms · errors < 0.5%", "Baseline 150 rps / 5 min → +150 rps every 3 min → capacity hold / 10 min"],
      3: ["The silent payment failures", "Payment failures are hidden by healthy averages. Find the dependency responsible for tail latency.", "Payment API → Risk engine → Acquirer adapter → Kafka → PostgreSQL", "400 rps · mean 84 ms · p99 190 ms · errors 0.05%", "400 rps · p99 < 400 ms · errors < 0.5%", "Warm-up 100 rps / 3 min → steady 400 rps / 15 min"],
      4: ["GraphQL search: errors behind HTTP 200", "Validate search operations and measure GraphQL errors separately from HTTP status.", "CDN → GraphQL gateway → Search resolver → Inventory subgraph → Elasticsearch", "90 rps · p95 210 ms · GraphQL errors 0.1%", "450 rps · p95 < 500 ms · GraphQL errors < 0.5%", "50 VUs / 3 min → 250 VUs / 5 min → 450 VUs / 10 min"],
      5: ["WebSocket market data fan-out", "Measure trade delivery to concurrent subscribers and find when fan-out increases message RTT.", "Market data gateway → WebSocket fan-out → Ticker plant → Redis pub/sub → Trading UI", "1,000 feeds · message RTT p95 45 ms", "10,000 feeds · message RTT p95 < 250 ms · handshake > 99.95%", "1,000 connections → +2,000/min → hold 10,000 for 10 min"],
      6: ["gRPC wallet under load", "Reuse live channels and compare unary calls with streaming balance updates.", "API gateway → Wallet gRPC → Balance stream → Ledger → PostgreSQL", "300 rps · unary p95 80 ms · stream p95 110 ms", "1,500 rps · unary p95 < 250 ms · stream p95 < 400 ms", "100 VUs / 3 min → 500 VUs / 5 min → 1,500 rps / 10 min"],
      7: ["NATS order events roundtrip", "Compare memory and NATS drivers and measure publish-to-consume latency without losing events.", "Checkout → NATS orders.created → Inventory + Notification consumers", "500 msg/s · E2E p95 25 ms · 100% received", "3,000 msg/s · E2E p95 < 200 ms · 100% received", "500 msg/s / 3 min → 3,000 msg/s / 5 min → 2 consumers / 10 min"],
      8: ["LLM support copilot: first token", "Measure streaming completions using TTFT, tokens/sec, and token usage.", "Support widget → LLM gateway → vLLM → GPU workers", "20 completions · TTFT p95 420 ms · 85 tok/s", "120 completions · TTFT p95 < 1 s · > 60 tok/s", "20 VUs → +20 VUs every 2 min → 120 streaming completions"],
    },
    ru: {
      1: ["Black Friday: оплата заказа", "Во время распродажи растёт задержка оплаты. Воспроизведите инцидент, найдите насыщенный компонент и подтвердите причину метриками.", "Storefront → Checkout API (2 реплики) → Redis → Payment adapter → PostgreSQL", "250 rps · p95 180 мс · ошибки 0,12%", "1 200 rps · p95 < 500 мс · ошибки < 1%", "Прогрев 250 rps / 3 мин → рост до 600 rps / 5 мин → пик 1 200 rps / 10 мин"],
      2: ["Зарплатный день в digital-банке", "Найдите максимальную устойчивую ёмкость Balance API до нарушения latency SLO.", "API gateway → Balance API (2–6 реплик) → Account service → PostgreSQL", "150 rps · p95 95 мс · ошибки 0,02%", "≥ 750 rps · p95 < 300 мс · ошибки < 0,5%", "Baseline 150 rps / 5 мин → +150 rps каждые 3 мин → проверка ёмкости / 10 мин"],
      3: ["Скрытые сбои платежей", "Средняя задержка скрывает сбои платежей. Найдите зависимость, ответственную за tail latency.", "Payment API → Risk engine → Acquirer adapter → Kafka → PostgreSQL", "400 rps · mean 84 мс · p99 190 мс · ошибки 0,05%", "400 rps · p99 < 400 мс · ошибки < 0,5%", "Прогрев 100 rps / 3 мин → постоянные 400 rps / 15 мин"],
      4: ["GraphQL: ошибки за статусом HTTP 200", "Проверьте search-операции и измерьте GraphQL errors отдельно от HTTP-статуса.", "CDN → GraphQL gateway → Search resolver → Inventory subgraph → Elasticsearch", "90 rps · p95 210 мс · GraphQL errors 0,1%", "450 rps · p95 < 500 мс · GraphQL errors < 0,5%", "50 VU / 3 мин → 250 VU / 5 мин → 450 VU / 10 мин"],
      5: ["WebSocket: fan-out рыночных данных", "Измерьте доставку сделок подписчикам и найдите рост message RTT при fan-out.", "Market data gateway → WebSocket fan-out → Ticker plant → Redis pub/sub → Trading UI", "1 000 лент · message RTT p95 45 мс", "10 000 лент · message RTT p95 < 250 мс · handshake > 99,95%", "1 000 соединений → +2 000/мин → 10 000 в течение 10 мин"],
      6: ["gRPC-кошелёк под нагрузкой", "Переиспользуйте live-каналы и сравните unary-вызовы со стримингом баланса.", "API gateway → Wallet gRPC → Balance stream → Ledger → PostgreSQL", "300 rps · unary p95 80 мс · stream p95 110 мс", "1 500 rps · unary p95 < 250 мс · stream p95 < 400 мс", "100 VU / 3 мин → 500 VU / 5 мин → 1 500 rps / 10 мин"],
      7: ["NATS: roundtrip событий заказа", "Сравните memory и NATS драйверы, измерьте publish-to-consume latency без потери событий.", "Checkout → NATS orders.created → Inventory + Notification consumers", "500 msg/s · E2E p95 25 мс · 100% получено", "3 000 msg/s · E2E p95 < 200 мс · 100% получено", "500 msg/s / 3 мин → 3 000 msg/s / 5 мин → 2 consumers / 10 мин"],
      8: ["LLM-копилот: время первого токена", "Измерьте streaming completion через TTFT, tokens/sec и token usage.", "Support widget → LLM gateway → vLLM → GPU workers", "20 completion · TTFT p95 420 мс · 85 tok/s", "120 completion · TTFT p95 < 1 с · > 60 tok/s", "20 VU → +20 VU каждые 2 мин → 120 streaming completion"],
    },
  }[locale][dayNumber];
  const [title, problem, architecture, baseline, target, profile] = dayNumber > 8 ? window.extendedTask(dayNumber, locale) : content;
  return locale === "ru" ? `# День ${String(dayNumber).padStart(2, "0")}: ${title}\n\n## Проблема\n${problem}\n\n## Система\n\`${architecture}\`\n\n## Baseline\n${baseline}\n\n${taskBaselineTable(dayNumber, locale)}\n## Критерии приёма\n${target}\n${bodyRequirements(dayNumber, locale)}\n## Профиль нагрузки\n${profile}\n\n## Что нужно сделать\n1. Заполните \`challenge.yaml\` по схеме PerfScale.\n2. Запустите \`perfscale run -f baseline.yaml -c config.yaml\`.\n3. Включите **System Stats → Inject incident**, воспроизведите деградацию и найдите bottleneck.\n4. Запустите \`perfscale run -f challenge.yaml -c config.yaml\` и пройдите вкладку **GATE**.\n5. Изучите \`results/run.json\` и отправьте вывод через **Submit result**.\n` : `# Day ${String(dayNumber).padStart(2, "0")}: ${title}\n\n## Problem\n${problem}\n\n## System\n\`${architecture}\`\n\n## Baseline\n${baseline}\n\n${taskBaselineTable(dayNumber, locale)}\n## Acceptance criteria\n${target}\n${bodyRequirements(dayNumber, locale)}\n## Load profile\n${profile}\n\n## Your mission\n1. Complete \`challenge.yaml\` using the PerfScale schema.\n2. Run \`perfscale run -f baseline.yaml -c config.yaml\`.\n3. Enable **System Stats → Inject incident**, reproduce the degradation and find the bottleneck.\n4. Run \`perfscale run -f challenge.yaml -c config.yaml\` and pass the **GATE** tab.\n5. Inspect \`results/run.json\` and submit your findings via **Submit result**.\n`;
}

function nativeBaselineForDay(dayNumber) {
  if (dayNumber > 8) {
    const item = window.AOL_WORKSPACE_DAYS[dayNumber];
    const native = {
      9: `steps:\n  - name: FIX order with unique ClOrdID\n    use: std/tcp@v1\n    with:\n      address: localhost:3002\n      send: "8=FIX.4.4\\x0135=D\\x0111=AOL-\${seq}\\x0155=SBER\\x0154=1\\x0110=000\\x01"\n      expect: "35=8"\n      timeout: 2000\n`,
      12: `steps:\n  - name: establish WebRTC signaling\n    use: std/ws@v1\n    with:\n      url: ws://localhost:3000/rtc/signaling\n      messages:\n        - send: '{"type":"offer","sessionId":"rtc_1024"}'\n          until_json: { type: answer }\n    check:\n      message_matches: { type: answer }\n`,
      13: `steps:\n  - name: open telemetry channel\n    use: std/grpc-connect@v1\n    with: { url: grpc://localhost:3001 }\n    outputs: conn\n  - name: open telemetry bidi stream\n    use: std/grpc-stream-open@v1\n    with:\n      id: \${{ conn.id }}\n      method: telemetry.v1.Telemetry/Stream\n    outputs: stream\n  - name: send telemetry sample\n    use: std/grpc-stream-send@v1\n    with:\n      id: \${{ stream.id }}\n      payload: { deviceId: sensor-42, seq: 1024, value: 21.5, timestamp: 1796400000000 }\n  - name: receive flow-control state\n    use: std/grpc-stream-recv@v1\n    with:\n      id: \${{ stream.id }}\n      count: 1\n      timeout: 2000\n    check:\n      messages_count_gte: 1\n  - name: close telemetry stream\n    use: std/grpc-stream-close@v1\n    with: { id: "\${{ stream.id }}" }\n`,
      14: `steps:\n  - name: federated promotion query\n    use: std/graphql@v1\n    with:\n      url: http://localhost:3000/graphql\n      query: 'query Product { product(id: "SKU-42") { id stock promotion { id discount } } }'\n    check:\n      status: 200\n`,
      16: `steps:\n  - name: FIX new order and execution report\n    use: std/tcp@v1\n    with:\n      address: localhost:3002\n      send: "8=FIX.4.4\\x0135=D\\x0111=AOL-\${seq}\\x0155=SBER\\x0154=1\\x0110=000\\x01"\n      expect: "35=8"\n      timeout: 2000\n`,
      17: `steps:\n  - name: UDP telemetry roundtrip\n    use: std/udp@v1\n    with:\n      address: localhost:3003\n      send: '{"deviceId":"sensor-42","seq":\${seq},"reading":21.5}'\n      read: true\n      expect: sensor-42\n      timeout: 2000\n`,
      18: `steps:\n  - name: inventory reservation event\n    use: std/pubsub@v1\n    with:\n      driver: nats\n      url: nats://localhost:4222\n      subject: inventory.reserved\n      publish: '{"orderId":"ord-\${seq}","sku":"SKU-42","reserved":true}'\n      subscribe:\n        count: 1\n        until_contains: SKU-42\n        timeout_ms: 2000\n    check:\n      body_contains: SKU-42\n`,
      23: `steps:\n  - name: HTTP tracking\n    use: std/http@v1\n    with: { url: http://localhost:3000/tracking/orders/ord_1024 }\n  - name: WebSocket courier location\n    use: std/ws@v1\n    with:\n      url: ws://localhost:3000/locations\n      messages:\n        - send: '{"orderId":"ord_1024"}'\n          until_json: { type: location }\n  - name: NATS order event\n    use: std/pubsub@v1\n    with:\n      driver: nats\n      url: nats://localhost:4222\n      subject: orders.updated\n      publish: '{"id":"ord-\${seq}","status":"delivering"}'\n      subscribe: { count: 1, until_contains: delivering, timeout_ms: 2000 }\n`,
      24: `steps:\n  - name: storefront GraphQL\n    use: std/graphql@v1\n    with:\n      url: http://localhost:3000/graphql\n      query: 'query Product { product(id: "SKU-42") { id stock } }'\n  - name: WebSocket market price\n    use: std/ws@v1\n    with:\n      url: ws://localhost:3000/marketdata\n      messages:\n        - send: '{"op":"subscribe","channel":"trades"}'\n          until_json: { type: trade }\n  - name: NATS checkout event\n    use: std/pubsub@v1\n    with:\n      driver: nats\n      url: nats://localhost:4222\n      subject: orders.created\n      publish: '{"id":"evt-\${seq}","orderId":"ord_1024"}'\n      subscribe: { count: 1, until_contains: ord_1024, timeout_ms: 2000 }\n  - name: payment checkout\n    use: std/http@v1\n    with:\n      method: POST\n      url: http://localhost:3000/api/finale/checkout\n      headers: { Content-Type: application/json }\n      body: '{"orderId":"ord_1024"}'\n    check:\n      status: 201\n`,
    };
    if (native[dayNumber]) return native[dayNumber];
    return `steps:\n  - name: ${item.title[0].toLowerCase()}\n    use: std/http@v1\n    with:\n      method: ${item.method || "GET"}\n      url: http://localhost:3000${item.endpoint}\n${(item.method || "GET") === "POST" ? "      headers: { Content-Type: application/json }\n      body: '{}'\n" : ""}    check:\n      status: 200\n`;
  }
  if (dayNumber === 4) return `steps:\n  - name: search products\n    use: std/graphql@v1\n    with:\n      url: http://localhost:3000/graphql\n      query: |\n        query Search { search(text: "load") { id name } }\n    check:\n      status: 200\n`;
  if (dayNumber === 5) return `steps:\n  - name: subscribe and await trade\n    use: std/ws@v1\n    with:\n      url: ws://localhost:3000/marketdata\n      messages:\n        - send: '{"op":"subscribe","channel":"trades"}'\n          until_json: { type: trade }\n    check:\n      message_matches: { type: trade }\n`;
  if (dayNumber === 6) return `steps:\n  - name: get wallet balance\n    use: std/grpc@v1\n    with:\n      url: grpc://localhost:3001\n      reflection: true\n      method: wallet.v1.Wallet/GetBalance\n      payload: { accountId: acc_1024 }\n    check:\n      duration_ms_lt: 250\n`;
  if (dayNumber === 7) return `steps:\n  - name: order events roundtrip\n    use: std/pubsub@v1\n    with:\n      driver: nats\n      url: nats://localhost:4222\n      subject: orders.created\n      publish:\n        - '{"id":"ord-1","total":42.50}'\n      subscribe:\n        count: 1\n        until_contains: '"id"'\n        timeout_ms: 2000\n    check:\n      body_contains: ord-1\n`;
  if (dayNumber === 8) return `steps:\n  - name: support completion\n    use: std/llm@v1\n    with:\n      url: http://localhost:3000/v1/chat/completions\n      model: support-7b\n      prompt: Summarize the incident in one sentence.\n      max_tokens: 128\n    check:\n      status: 200\n`;
  return `steps:\n  - name: fetch products\n    use: std/http@v1\n    with:\n      url: http://localhost:3000/api/products\n    check:\n      status: 200\n`;
}

const systemArchitecture = {
  1: ["Storefront", "Checkout API", "Redis", "Payment adapter", "PostgreSQL"],
  2: ["API gateway", "Balance API", "Account service", "PostgreSQL", "HPA"],
  3: ["Payment API", "Risk engine", "Acquirer adapter", "Kafka", "PostgreSQL"],
  4: ["CDN", "GraphQL gateway", "Search resolver", "Inventory", "Elasticsearch"],
  5: ["Market data gateway", "WebSocket fan-out", "Ticker plant", "Redis pub/sub", "Trading UI"],
  6: ["API gateway", "Wallet gRPC", "Balance stream", "Ledger", "PostgreSQL"],
  7: ["Checkout", "NATS orders.created", "Inventory consumer", "Notification consumer"],
  8: ["Support widget", "LLM gateway", "vLLM streaming", "GPU workers", "Usage metrics"],
}[day] || window.AOL_WORKSPACE_DAYS[day].architecture;
const systemCapacity = {
  1: [1800, 650, 2400, 500, 1200],
  2: [1400, 750, 900, 650, 1100],
  3: [900, 400, 300, 1600, 700],
  4: [1200, 700, 450, 500, 350],
  5: [12000, 6000, 9000, 5000, 8000],
  6: [2200, 1500, 900, 800, 1100],
  7: [5000, 3000, 1800, 1500],
  8: [300, 220, 120, 100, 500],
}[day] || window.AOL_WORKSPACE_DAYS[day].architecture.map((_, index) => 1200 - index * 150);
const systemStats = { running: false, rps: 0, errors: 0, p95: 0, cpu: NaN, memory: NaN, requests: 0 };
let systemStatsTimer;
const apiDocumentation = window.apiDocumentationForDay(day);
const defaultFiles = {
  [apiDocumentation.file]: apiDocumentation.content,
  "task/ru.md": taskMarkdown(day, "ru"),
  "task/en.md": taskMarkdown(day, "en"),
  "challenge.yaml": "",
  "baseline.yaml": nativeBaselineForDay(day),
  "config.yaml": `vus: 50\nduration: 3m\n\nreport:\n  reporters:\n    - use: std/report/json@v1\n      with: { path: results/run.json }\n${day === 10 ? "    - use: std/report/arrow@v1\n      with: { path: results/run.arrow }\n" : ""}`,
  "package.json": applicationPackageForDay(day),
  ...applicationExamplesForDay(day),
  "results/baseline.json": `{\n  "rps": 250,\n  "latency": { "p50": 82, "p95": 180, "p99": 260 },\n  "errorRate": 0.0012,\n  "status": "passed"\n}\n`,
};
let synchronizedResultFiles = new Set();
let lastAcceptance = null;
let diagnostics = [];
let files = { ...defaultFiles };
try { files = { ...files, ...JSON.parse(localStorage.getItem(storageKey) || "{}") }; } catch {}
try {
  const manifest = JSON.parse(files["package.json"]);
  manifest.scripts["swagger:start"] ||= "node node_modules/swagger-ui-dist/serve.cjs";
  files["package.json"] = `${JSON.stringify(manifest, null, 2)}\n`;
} catch {}
let activeFile = "challenge.yaml";
let openFiles = ["challenge.yaml"];
let splitFile = null;
const commandHistory = [];
let historyIndex = 0;
let terminalHeight = Math.min(500, Math.max(120, Number(localStorage.getItem("advent-of-load-terminal-height")) || 190));

function escapeCode(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function highlightSyntax(content, file) {
  if (file.endsWith(".md")) {
    return content.split("\n").map((line) => {
      if (/^#{1,6}\s/.test(line)) return `<span class="tok-keyword">${escapeCode(line)}</span>`;
      if (/^\d+\.\s/.test(line)) return `<span class="tok-number">${escapeCode(line.match(/^\d+\./)[0])}</span>${escapeCode(line.replace(/^\d+\./, ""))}`;
      return escapeCode(line).replace(/`([^`]+)`/g, '<span class="tok-string">`$1`</span>').replace(/\*\*([^*]+)\*\*/g, '<span class="tok-keyword">**$1**</span>');
    }).join("\n");
  }
  if (file.endsWith(".yaml") || file.endsWith(".yml")) {
    return content.split("\n").map((line) => {
      if (/^\s*#/.test(line)) return `<span class="tok-comment">${escapeCode(line)}</span>`;
      let highlighted = escapeCode(line).replace(/^(\s*(?:-\s+)?)([\w-]+)(:)/, '$1<span class="tok-property">$2</span>$3');
      highlighted = highlighted.replace(/(:\s+)(true|false|null|[-+]?\d+(?:\.\d+)?)(\s*)$/, '$1<span class="tok-number">$2</span>$3');
      highlighted = highlighted.replace(/(:\s+)([a-z][\w-]+)(\s*)$/i, '$1<span class="tok-string">$2</span>$3');
      return highlighted;
    }).join("\n");
  }
  if (/\.(js|ts|json)$/.test(file)) {
    const tokens = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)|\b(import|from|export|default|async|await|const|let|var|return|function|class|new|if|else|for|while|try|catch|throw|typeof|interface|type|extends|implements|public|private|readonly|true|false|null|undefined)\b|\b(\d+(?:\.\d+)?)\b/g;
    let result = "";
    let lastIndex = 0;
    for (const match of content.matchAll(tokens)) {
      result += escapeCode(content.slice(lastIndex, match.index));
      const className = match[1] ? "tok-comment" : match[2] ? "tok-string" : match[3] ? "tok-keyword" : "tok-number";
      result += `<span class="${className}">${escapeCode(match[0])}</span>`;
      lastIndex = match.index + match[0].length;
    }
    return result + escapeCode(content.slice(lastIndex));
  }
  return escapeCode(content);
}

function updateSyntaxFor(editor) {
  const highlight = editor.closest(".code-editor-wrap")?.querySelector(".code-highlight");
  if (!highlight) return;
  highlight.innerHTML = `<code>${highlightSyntax(editor.value, editor.dataset.syntaxFile || activeFile)}\n</code>`;
  highlight.scrollTop = editor.scrollTop;
  highlight.scrollLeft = editor.scrollLeft;
}

function updateRunButton() {
  const button = document.querySelector("#run-baseline");
  if (!button) return;
  const runnable = ["challenge.yaml", "baseline.yaml"].includes(activeFile);
  button.disabled = !runnable;
  button.textContent = `▶ ${activeFile === "challenge.yaml" ? t("workspace.runChallenge") : t("workspace.runBaseline")}`;
  button.title = runnable ? `perfscale run -f ${activeFile} -c config.yaml` : schemaMessage("Open a test YAML file to run it", "Откройте YAML-файл теста для запуска");
}

function tabsTemplate() {
  return openFiles.map((file) => `<button data-open-file="${file}" class="${file === activeFile ? "active" : ""}">${file.split("/").pop()}<span>×</span></button>`).join("");
}

function isBinaryArtifact(file) {
  return /\.(?:arrow|bin|wasm|parquet)$/.test(file);
}

function fileTemplate(file, nested = false) {
  const extension = isBinaryArtifact(file) ? "binary" : file.endsWith("yaml") ? "yaml" : file.endsWith("js") || file.endsWith("ts") ? "js" : file.endsWith("md") ? "md" : "json";
  return `<button class="ide-file ${nested ? "nested-result" : ""} ${file === activeFile ? "active" : ""}" data-file="${file}" draggable="true"><span class="file-icon ${extension}">${extension === "binary" ? "BIN" : extension === "yaml" ? "Y" : extension === "js" ? "JS" : extension === "md" ? "M↓" : "{}"}</span>${file.split("/").pop()}</button>`;
}

function renderWorkspacePage() {
  if (!challengeAvailable) {
    document.title = `${t("page.lockedTitle")} — Advent of Load`;
    document.querySelector("#workspace-day").textContent = `DAY ${String(day).padStart(2, "0")}`;
    document.querySelector("#workspace-title").textContent = t("page.lockedTitle");
    document.querySelector("#workspace-root").innerHTML = `<div class="workspace-intro"><h2>${t("page.lockedTitle")}</h2><p>${t("page.lockedDescription")}</p></div>`;
    document.querySelector("#page-submit").disabled = true;
    return;
  }
  if (/^task\/(ru|en)\.md$/.test(activeFile)) {
    const nextTask = `task/${activeLocale}.md`;
    openFiles = openFiles.map((file) => file === activeFile ? nextTask : file);
    activeFile = nextTask;
  }
  document.title = `${titles[activeLocale][day]} — Advent of Load`;
  document.querySelector("#workspace-day").textContent = `DAY ${String(day).padStart(2, "0")}`;
  document.querySelector("#workspace-title").textContent = titles[activeLocale][day];
  document.querySelector("#home-link").href = `index.html?lang=${activeLocale}`;
  document.querySelector("#back-link").href = `index.html?lang=${activeLocale}#challenges`;
  document.querySelector("#workspace-root").innerHTML = `<div class="ide-shell">
    <div class="ide-titlebar"><div class="ide-window-dots"><i></i><i></i><i></i></div><div class="ide-run-controls"><button id="run-baseline">▶ ${activeFile === "challenge.yaml" ? t("workspace.runChallenge") : t("workspace.runBaseline")}</button></div><span>advent-of-load / day-${String(day).padStart(2, "0")}</span><span class="ide-run-status" id="terminal-status">${t("workspace.ready")}</span></div>
    <div class="ide-body"><nav class="ide-activity" aria-label="Workspace views"><button class="active" data-side-panel="explorer" aria-label="Explorer" aria-pressed="true" title="Explorer">▤</button><button data-side-panel="api" aria-label="API contract" aria-pressed="false" title="API contract">{ }</button><button data-side-panel="system" aria-label="System stats" aria-pressed="false" title="System stats">▥</button><span aria-hidden="true">⌕</span><button data-side-panel="agents" aria-label="Agents" aria-pressed="false" title="Agents">✣</button><span aria-hidden="true">▷</span><span aria-hidden="true">⊞</span></nav>
      <aside class="ide-explorer" id="explorer-panel"><div class="explorer-title">EXPLORER <span>⋯</span></div><div class="explorer-project">⌄ ADVENT-OF-LOAD</div><div class="folder-row">⌄ ▱ DAY-${String(day).padStart(2, "0")}</div>${Object.keys(files).filter((file) => !file.includes("/") && file !== "baseline.json").map((file) => fileTemplate(file)).join("")}<button class="folder-row collapsed" id="app-toggle" aria-expanded="false">› ▱ APP <span>${Object.keys(files).filter((file) => file.startsWith("app/")).length}</span></button><div class="results-files" id="app-files" hidden>${Object.keys(files).filter((file) => file.startsWith("app/")).map((file) => fileTemplate(file, true)).join("")}</div><button class="folder-row collapsed" id="task-toggle" aria-expanded="false">› ▱ TASK <span>2</span></button><div class="results-files" id="task-files" hidden>${["task/ru.md", "task/en.md"].map((file) => fileTemplate(file, true)).join("")}</div><button class="folder-row collapsed results-toggle" id="results-toggle" aria-expanded="false">› ▱ RESULTS <span>${Object.keys(files).filter((file) => file.startsWith("results/")).length}</span></button><div class="results-files" id="results-files" hidden>${Object.keys(files).filter((file) => file.startsWith("results/")).map((file) => fileTemplate(file, true)).join("")}</div></aside>
      <aside class="ide-explorer api-contract-panel" id="api-panel" hidden><div class="explorer-title">API CONTRACT</div><div class="api-contract-badge">${apiDocumentation.file === "openapi.yaml" ? "OPENAPI 3.1" : "ASYNCAPI 3.0"}</div><p>Isolated challenge server</p><code>localhost:3000</code><button class="api-preview-button" id="api-preview-button">↗ Preview</button><div class="explorer-project">⌄ SPECIFICATION</div>${fileTemplate(apiDocumentation.file)}</aside>
      <aside class="ide-explorer system-panel" id="system-panel" hidden><div class="explorer-title">SYSTEM STATS <span id="system-live-dot"></span></div><div class="system-run-state" id="system-run-state">IDLE · BASELINE READY</div><button class="fault-toggle" id="fault-toggle" aria-pressed="false">⚠ Inject incident</button><div class="architecture-flow">${systemArchitecture.map((service, index) => `<div class="system-service" data-service-index="${index}"><span>${service}</span><small data-service-state>READY</small><i></i></div>`).join("")}</div><div class="system-metrics"><div><span>THROUGHPUT</span><strong id="system-rps">0</strong><small>rps</small></div><div><span>ERRORS</span><strong id="system-errors">0.00</strong><small>%</small></div><div><span>LATENCY P95</span><strong id="system-p95">0</strong><small>ms</small></div><div><span>CPU</span><strong id="system-cpu">N/A</strong><small>%</small></div><div><span>MEMORY</span><strong id="system-memory">N/A</strong><small>MB</small></div><div><span>REQUESTS</span><strong id="system-requests">0</strong><small>total</small></div></div><div class="system-health"><i></i><span id="system-health-label">All services ready</span></div></aside>
      <aside class="ide-explorer agents-panel" id="agents-panel" hidden><div class="explorer-title">AGENTS</div><div class="agent-status" id="agent-status">NOT CONNECTED</div><p>Let your coding agent solve this challenge through WebMCP.</p><label>AGENT NAME<input id="agent-name" type="text" value="My coding agent"></label><button class="agent-connect" id="agent-connect">Connect via WebMCP</button><p class="agent-message" id="agent-message" role="status"></p><div class="agent-tools" id="agent-tools" hidden><span>AVAILABLE TOOLS</span><code>advent_get_context</code><code>advent_read_file</code><code>advent_write_file</code><code>advent_run_load_test</code><code>advent_submit_result</code><p>On submit, the agent reports its model, low/medium/high effort and actual effortTokens.</p></div></aside>
      <div class="ide-editor-pane" id="ide-editor-pane" style="grid-template-rows: minmax(0,1fr) ${terminalHeight}px"><div class="editors-grid" id="editors-grid"><section class="editor-group primary-editor-group"><div class="ide-tabs" id="ide-tabs">${tabsTemplate()}</div><div class="ide-breadcrumb">day-${String(day).padStart(2, "0")} <span>›</span> <b id="active-file-name">${activeFile}</b></div><div class="code-editor-wrap"><pre class="line-numbers" id="line-numbers" aria-hidden="true"></pre><pre class="code-highlight" aria-hidden="true"><code></code></pre><textarea id="code-editor" class="code-editor" data-syntax-file="${activeFile}" aria-label="Code editor" spellcheck="false" wrap="off">${escapeCode(files[activeFile])}</textarea></div></section><section class="editor-group split-editor-group" id="split-editor-group" hidden></section><div class="split-drop-indicator" id="split-drop-indicator"></div></div><div class="ide-terminal"><div class="terminal-resizer" id="terminal-resizer" role="separator" aria-label="Resize terminal" aria-orientation="horizontal" aria-valuemin="120" aria-valuemax="600" aria-valuenow="${terminalHeight}" tabindex="0" title="Drag to resize · Double-click to reset"></div><div class="terminal-tabs" role="tablist"><button class="active" data-bottom-panel="terminal" role="tab" aria-selected="true">TERMINAL</button><button data-bottom-panel="problems" role="tab" aria-selected="false">PROBLEMS <b id="problem-count">0</b></button><button data-bottom-panel="output" role="tab" aria-selected="false">OUTPUT</button><button data-bottom-panel="gate" role="tab" aria-selected="false">GATE <b id="gate-count">—</b></button></div><section class="bottom-panel terminal-panel" id="terminal-panel"><pre id="terminal-output">$ npm run env:start\n✓ Challenge API ready through /api/challenge\n✓ PerfScale WASM 0.27.0 connected\nType 'help' to see available commands.</pre><form class="terminal-prompt" id="terminal-form"><label for="terminal-command">$</label><input id="terminal-command" name="command" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Terminal command" placeholder="perfscale run -f challenge.yaml -c config.yaml"></form></section><section class="bottom-panel problems-panel" id="problems-panel" hidden><div id="problems-list"></div></section><section class="bottom-panel output-panel" id="output-panel" hidden><div class="output-toolbar"><span>PerfScale OSS</span><button id="clear-output">Clear</button></div><pre id="output-log">[workspace] PerfScale YAML schema v1 loaded\n[workspace] WebContainer ready</pre></section><section class="bottom-panel gate-panel" id="gate-panel" hidden><div id="gate-list" class="gate-empty">Run challenge.yaml to evaluate the acceptance criteria.</div></section></div></div>
    </div><div class="ide-statusbar"><span>⑂ main*</span><span>WebContainer · isolated · day-${String(day).padStart(2, "0")}</span><span>Ln 1, Col 1 &nbsp; Spaces: 2 &nbsp; UTF-8</span></div></div>`;
  bindEditor();
  updateRunButton();
  renderActiveArtifact();
  renderAcceptance();
}

function schemaMessage(en, ru) {
  return activeLocale === "ru" ? ru : en;
}

function validatePerfscaleYaml(content, file) {
  if (!file.endsWith(".yaml") || ["openapi.yaml", "asyncapi.yaml"].includes(file)) return [];
  const lines = content.split("\n");
  const errors = [];
  const topLevel = new Map();
  const isConfig = file === "config.yaml";
  const allowed = isConfig
    ? new Set(["import", "report", "libraries", "before", "after", "variables", "inputs", "shared_variables", "webrtc", "vus", "duration", "stages", "arrival", "allow_fs", "allow_remote_import", "allow_library_capabilities"])
    : new Set(["import", "libraries", "steps"]);
  lines.forEach((line, index) => {
    const match = line.match(/^([a-zA-Z][\w-]*):/);
    if (!match) return;
    topLevel.set(match[1], index);
    if (!allowed.has(match[1])) errors.push({ line: index + 1, message: schemaMessage(`Property '${match[1]}' is not allowed by the PerfScale ${isConfig ? "config" : "test"} schema.`, `Свойство '${match[1]}' не поддерживается схемой PerfScale ${isConfig ? "config" : "test"}.`) });
  });
  if (!isConfig && !topLevel.has("steps")) errors.push({ line: 1, message: schemaMessage("Missing required property 'steps'.", "Отсутствует обязательное свойство 'steps'.") });
  lines.forEach((line, index) => {
    if (/^\s+url:/.test(line) && !/^\s+url:\s+(?:https?|wss?|grpcs?|nats):\/\/\S+/.test(line)) errors.push({ line: index + 1, message: schemaMessage("Step URL must use http(s), ws(s), grpc(s), or nats.", "URL шага должен использовать http(s), ws(s), grpc(s) или nats.") });
    if (/^\s+(use|uses):\s*$/.test(line)) errors.push({ line: index + 1, message: schemaMessage("Step action cannot be empty; for example, use std/http@v1.", "Действие шага не может быть пустым; например, std/http@v1.") });
    if (/^\s+duration:/.test(line) && !/^\s+duration:\s+(?:\d+(?:\.\d+)?(?:ms|s|m|h))+\s*$/.test(line)) errors.push({ line: index + 1, message: schemaMessage("Duration must use values such as 500ms, 30s, 1.5s, or 5m30s.", "Duration должна иметь формат 500ms, 30s, 1.5s или 5m30s.") });
    if (/^\s+vus:/.test(line) && !/^\s+vus:\s+[1-9]\d*\s*$/.test(line)) errors.push({ line: index + 1, message: schemaMessage("vus must be a positive integer.", "vus должно быть положительным целым числом.") });
  });
  return errors.sort((a, b) => a.line - b.line);
}

function validateActiveFile() {
  diagnostics = validatePerfscaleYaml(files[activeFile], activeFile);
  const count = document.querySelector("#problem-count");
  if (count) count.textContent = diagnostics.length;
  renderProblems();
  updateLines();
}

function renderProblems() {
  const list = document.querySelector("#problems-list");
  if (!list) return;
  list.innerHTML = diagnostics.length ? `<div class="problems-header"><span>ERROR</span><span>DESCRIPTION</span><span>FILE</span><span>LINE</span></div>${diagnostics.map((problem, index) => `<button class="problem-row" data-problem="${index}"><span>⊗</span><span>${escapeCode(problem.message)}<small>perfscale-yaml</small></span><span>${activeFile}</span><span>:${problem.line}</span></button>`).join("")}` : `<div class="problems-empty">✓ ${schemaMessage("No problems detected in the PerfScale YAML schema.", "Ошибок в схеме PerfScale YAML не найдено.")}</div>`;
  list.querySelectorAll("[data-problem]").forEach((button) => button.addEventListener("click", () => {
    const problem = diagnostics[Number(button.dataset.problem)];
    const editor = document.querySelector("#code-editor");
    const lines = editor.value.split("\n");
    const offset = lines.slice(0, problem.line - 1).reduce((sum, line) => sum + line.length + 1, 0);
    editor.focus();
    editor.setSelectionRange(offset, offset + (lines[problem.line - 1]?.length || 0));
  }));
}

function showBottomPanel(panel) {
  document.querySelectorAll("[data-bottom-panel]").forEach((button) => {
    const selected = button.dataset.bottomPanel === panel;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-selected", String(selected));
  });
  ["terminal", "problems", "output", "gate"].forEach((name) => { document.querySelector(`#${name}-panel`).hidden = name !== panel; });
  if (panel === "terminal") document.querySelector("#terminal-command")?.focus();
}

function appendOutput(message) {
  const output = document.querySelector("#output-log");
  if (!output) return;
  const time = new Date().toLocaleTimeString("en-GB", { hour12: false });
  output.textContent += `\n[${time}] ${message}`;
  output.scrollTop = output.scrollHeight;
}

function updateLines(editor = document.querySelector("#code-editor")) {
  if (!editor) return;
  const lines = editor.closest(".code-editor-wrap").querySelector(".line-numbers");
  const errorLines = new Set(editor.id === "code-editor" ? diagnostics.map((problem) => problem.line) : []);
  lines.innerHTML = editor.value.split("\n").map((_, index) => `<span class="${errorLines.has(index + 1) ? "schema-error-line" : ""}">${index + 1}</span>`).join("");
  lines.scrollTop = editor.scrollTop;
  updateSyntaxFor(editor);
  positionActionCompletion(editor);
}

function saveFiles() {
  localStorage.setItem(storageKey, JSON.stringify(files));
}

function renderActiveArtifact() {
  const wrap = document.querySelector(".primary-editor-group .code-editor-wrap");
  if (!wrap) return;
  wrap.querySelector(".binary-artifact-view")?.remove();
  wrap.classList.toggle("has-binary-artifact", isBinaryArtifact(activeFile));
  if (!isBinaryArtifact(activeFile)) return;
  const content = files[activeFile] || "";
  const base64 = content.startsWith("binary-base64:") ? content.slice(14) : "";
  const size = base64 ? Math.floor(base64.length * 3 / 4) : 0;
  const view = document.createElement("div");
  view.className = "binary-artifact-view";
  view.innerHTML = `<span class="binary-icon">BIN</span><h3>${escapeCode(activeFile.split("/").pop())}</h3><p>Apache Arrow IPC stream · ${size.toLocaleString("en-US")} bytes</p><p>Binary content is preserved without UTF-8 conversion.</p><a class="button button-primary" href="data:application/vnd.apache.arrow.stream;base64,${base64}" download="${escapeCode(activeFile.split("/").pop())}">Download artifact</a>`;
  wrap.append(view);
}

function selectFile(file) {
  if (!(file in files)) return;
  activeFile = file;
  updateRunButton();
  if (!openFiles.includes(file)) openFiles.push(file);
  document.querySelectorAll("[data-file]").forEach((button) => button.classList.toggle("active", button.dataset.file === file));
  document.querySelector("#active-file-name").textContent = file;
  document.querySelector("#ide-tabs").innerHTML = tabsTemplate();
  document.querySelectorAll("[data-open-file]").forEach((button) => button.addEventListener("click", () => selectFile(button.dataset.openFile)));
  const editor = document.querySelector("#code-editor");
  editor.value = files[file];
  editor.dataset.syntaxFile = file;
  editor.scrollTop = 0;
  validateActiveFile();
  renderActiveArtifact();
  appendOutput(`Opened ${file}`);
  if (!isBinaryArtifact(file)) editor.focus();
}

function closeActionCompletion(editor) {
  editor.closest(".code-editor-wrap")?.querySelector(".editor-autocomplete")?.remove();
}

function actionCompletionContext(editor) {
  const before = editor.value.slice(0, editor.selectionStart);
  return before.match(/(?:use|uses):\s+([\w./-]*)$/);
}

function getSchemaCompletions(editor) {
  const file = editor.dataset.syntaxFile || activeFile;
  if (!file.endsWith(".yaml") || ["openapi.yaml", "asyncapi.yaml"].includes(file)) return [];
  const cursor = editor.selectionStart;
  const before = editor.value.slice(0, cursor);
  const currentLine = before.split("\n").pop();
  const property = currentLine.match(/^(\s*(?:-\s+)?)([\w-]*)$/);
  if (!property) return [];
  const indent = property[1].replace("-", " ").length;
  if (file === "config.yaml") {
    return ["vus", "duration", "stages", "arrival", "report", "import", "libraries", "variables", "inputs", "before", "after", "shared_variables", "gpu", "engine_metrics"].map((field) => [`${field}: `, "PerfScale config schema"]);
  }
  if (indent === 0) return ["steps", "import", "libraries"].map((field) => [`${field}: `, "PerfScale test schema"]);
  const previousLines = before.split("\n").slice(0, -1);
  const nearest = (pattern) => previousLines.findLast((line) => pattern.test(line)) || "";
  const withLine = nearest(/^\s+with:/);
  const checkLine = nearest(/^\s+check:/);
  const withIndent = withLine ? withLine.search(/\S/) : -1;
  const checkIndent = checkLine ? checkLine.search(/\S/) : -1;
  const withIndex = previousLines.findLastIndex((line) => /^\s+with:/.test(line));
  const checkIndex = previousLines.findLastIndex((line) => /^\s+check:/.test(line));
  if (checkIndex > withIndex && indent > checkIndent) return ["status", "duration_ms_lt", "body_contains", "body_json", "message_matches"].map((field) => [`${field}: `, "Step assertion"]);
  if (withLine && indent > withIndent) {
    const actionLine = nearest(/^\s+(?:use|uses):/);
    const action = actionLine.split(/(?:use|uses):\s*/)[1]?.trim();
    return (actionWithFields[action] || ["url", "timeout_ms"]).map((field) => [`${field}: `, action || "Action parameters"]);
  }
  if (nearest(/^\s+libraries:/)) return ["use", "as", "capabilities", "with"].map((field) => [`${field}: `, "WASM library declaration"]);
  return ["name", "use", "uses", "with", "check", "outputs", "severity", "message"].map((field) => [`${field}: `, "PerfScale step"]);
}

function positionActionCompletion(editor) {
  const wrap = editor.closest(".code-editor-wrap");
  const popup = wrap?.querySelector(".editor-autocomplete");
  if (!popup) return;
  const before = editor.value.slice(0, editor.selectionStart);
  const lines = before.split("\n");
  const styles = getComputedStyle(editor);
  const lineHeight = Number.parseFloat(styles.lineHeight);
  const canvas = positionActionCompletion.canvas || (positionActionCompletion.canvas = document.createElement("canvas"));
  const context = canvas.getContext("2d");
  context.font = `${styles.fontWeight} ${styles.fontSize} ${styles.fontFamily}`;
  const caretX = editor.parentElement.querySelector(".line-numbers").offsetWidth + Number.parseFloat(styles.paddingLeft) + context.measureText(lines.at(-1)).width - editor.scrollLeft;
  const caretY = Number.parseFloat(styles.paddingTop) + (lines.length - 1) * lineHeight - editor.scrollTop;
  const maxLeft = Math.max(8, wrap.clientWidth - popup.offsetWidth - 8);
  popup.style.left = `${Math.max(8, Math.min(caretX + 6, maxLeft))}px`;
  popup.style.right = "auto";
  const below = caretY + lineHeight + 4;
  popup.style.top = `${below + popup.offsetHeight <= wrap.clientHeight - 6 ? below : Math.max(6, caretY - popup.offsetHeight - 4)}px`;
}

function showActionCompletion(editor, force = false) {
  const context = actionCompletionContext(editor);
  if (!context && !force) { closeActionCompletion(editor); return; }
  const prefix = context ? context[1] : editor.value.slice(0, editor.selectionStart).match(/[\w-]*$/)[0];
  const candidates = context ? perfscaleActions : getSchemaCompletions(editor);
  const matches = candidates.filter(([action]) => action.startsWith(prefix));
  closeActionCompletion(editor);
  if (!matches.length) return;
  completionIndex = 0;
  const popup = document.createElement("div");
  popup.className = "editor-autocomplete";
  popup.setAttribute("role", "listbox");
  popup.innerHTML = matches.map(([action, description], index) => `<button type="button" role="option" data-action="${action}" aria-selected="${index === completionIndex}" class="${index === completionIndex ? "selected" : ""}"><span>${action}</span><small>${description}</small></button>`).join("");
  editor.closest(".code-editor-wrap").appendChild(popup);
  positionActionCompletion(editor);
  popup.querySelectorAll("[data-action]").forEach((button) => button.addEventListener("mousedown", (event) => {
    event.preventDefault();
    acceptActionCompletion(editor, button.dataset.action);
  }));
}

function acceptActionCompletion(editor, action) {
  const context = actionCompletionContext(editor);
  const cursor = editor.selectionStart;
  const prefix = context ? context[1] : editor.value.slice(0, cursor).match(/[\w-]*$/)[0];
  editor.setRangeText(action, cursor - prefix.length, cursor, "end");
  editor.dispatchEvent(new Event("input", { bubbles: true }));
  closeActionCompletion(editor);
  editor.focus();
}

function handleCompletionKeydown(event, editor) {
  const popup = editor.closest(".code-editor-wrap")?.querySelector(".editor-autocomplete");
  if (!popup) return false;
  const options = [...popup.querySelectorAll("[data-action]")];
  if (event.key === "Escape") { event.preventDefault(); closeActionCompletion(editor); return true; }
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    completionIndex = (completionIndex + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
    options.forEach((option, index) => { option.classList.toggle("selected", index === completionIndex); option.setAttribute("aria-selected", String(index === completionIndex)); });
    options[completionIndex].scrollIntoView({ block: "nearest" });
    return true;
  }
  if (event.key === "Enter" || event.key === "Tab") {
    event.preventDefault();
    acceptActionCompletion(editor, options[completionIndex].dataset.action);
    return true;
  }
  return false;
}

function openSplit(file) {
  if (!files[file] && files[file] !== "") return;
  splitFile = file;
  const grid = document.querySelector("#editors-grid");
  const group = document.querySelector("#split-editor-group");
  grid.classList.add("is-split");
  group.hidden = false;
  group.innerHTML = `<div class="ide-tabs"><button class="active">${file.split("/").pop()}<span id="close-split" title="Close split">×</span></button></div><div class="ide-breadcrumb">day-${String(day).padStart(2, "0")} <span>›</span> <b>${file}</b></div><div class="code-editor-wrap"><pre class="line-numbers" aria-hidden="true"></pre><pre class="code-highlight" aria-hidden="true"><code></code></pre><textarea id="split-code-editor" class="code-editor" data-syntax-file="${file}" aria-label="Split code editor" spellcheck="false" wrap="off">${escapeCode(files[file])}</textarea></div>`;
  const editor = document.querySelector("#split-code-editor");
  updateLines(editor);
  editor.addEventListener("input", () => { files[file] = editor.value; saveFiles(); updateLines(editor); showActionCompletion(editor); });
  editor.addEventListener("scroll", () => updateLines(editor));
  editor.addEventListener("keydown", (event) => {
    if (handleCompletionKeydown(event, editor)) return;
    if (event.ctrlKey && event.code === "Space") { event.preventDefault(); showActionCompletion(editor, true); return; }
    if (event.key === "Tab") {
      event.preventDefault();
      editor.setRangeText("  ", editor.selectionStart, editor.selectionEnd, "end");
      files[file] = editor.value;
      saveFiles();
      updateLines(editor);
    }
  });
  document.querySelector("#close-split").addEventListener("click", closeSplit);
  appendOutput(`Opened ${file} in split view`);
}

function closeSplit() {
  splitFile = null;
  document.querySelector("#editors-grid").classList.remove("is-split");
  const group = document.querySelector("#split-editor-group");
  group.hidden = true;
  group.innerHTML = "";
}

function bindSplitDragAndDrop() {
  const grid = document.querySelector("#editors-grid");
  const indicator = document.querySelector("#split-drop-indicator");
  document.querySelectorAll(".ide-file[draggable=true]").forEach((button) => button.addEventListener("dragstart", (event) => {
    event.dataTransfer.setData("application/x-advent-file", button.dataset.file);
    event.dataTransfer.effectAllowed = "copy";
  }));
  grid.addEventListener("dragover", (event) => {
    if (![...event.dataTransfer.types].includes("application/x-advent-file")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    const bounds = grid.getBoundingClientRect();
    const right = event.clientX > bounds.left + bounds.width / 2;
    indicator.className = `split-drop-indicator visible ${right ? "right" : "left"}`;
  });
  grid.addEventListener("dragleave", (event) => {
    if (!grid.contains(event.relatedTarget)) indicator.className = "split-drop-indicator";
  });
  grid.addEventListener("drop", (event) => {
    event.preventDefault();
    const file = event.dataTransfer.getData("application/x-advent-file");
    const bounds = grid.getBoundingClientRect();
    indicator.className = "split-drop-indicator";
    if (event.clientX > bounds.left + bounds.width / 2) openSplit(file);
    else selectFile(file);
  });
}

function bindEditor() {
  window.adventAgent.bindAgentPanel();
  window.adventAgent.renderAgentPanel();
  document.querySelector("#api-preview-button").addEventListener("click", openApiPreview);
  document.querySelector("#fault-toggle").addEventListener("click", toggleFault);
  document.querySelectorAll("[data-side-panel]").forEach((button) => button.addEventListener("click", () => {
    const panel = button.dataset.sidePanel;
    document.querySelectorAll("[data-side-panel]").forEach((item) => {
      const selected = item === button;
      item.classList.toggle("active", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
    ["explorer", "api", "system", "agents"].forEach((name) => { document.querySelector(`#${name}-panel`).hidden = panel !== name; });
  }));
  document.querySelectorAll("[data-file]").forEach((button) => button.addEventListener("click", () => selectFile(button.dataset.file)));
  document.querySelectorAll("[data-open-file]").forEach((button) => button.addEventListener("click", () => selectFile(button.dataset.openFile)));
  bindSplitDragAndDrop();
  const editor = document.querySelector("#code-editor");
  validateActiveFile();
  editor.addEventListener("input", () => {
    files[activeFile] = editor.value;
    if (["challenge.yaml", "config.yaml"].includes(activeFile)) { lastAcceptance = null; renderAcceptance(); }
    saveFiles();
    validateActiveFile();
    showActionCompletion(editor);
  });
  editor.addEventListener("scroll", () => updateLines());
  editor.addEventListener("keydown", (event) => {
    if (handleCompletionKeydown(event, editor)) return;
    if (event.ctrlKey && event.code === "Space") { event.preventDefault(); showActionCompletion(editor, true); return; }
    if (event.key === "Tab") {
      event.preventDefault();
      editor.setRangeText("  ", editor.selectionStart, editor.selectionEnd, "end");
      files[activeFile] = editor.value;
      saveFiles();
      validateActiveFile();
    }
  });
  document.querySelector("#app-toggle").addEventListener("click", (event) => {
    const button = event.currentTarget;
    const expanded = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(expanded));
    button.classList.toggle("collapsed", !expanded);
    button.firstChild.textContent = expanded ? "⌄ ▱ APP " : "› ▱ APP ";
    document.querySelector("#app-files").hidden = !expanded;
  });
  document.querySelector("#task-toggle").addEventListener("click", (event) => {
    const button = event.currentTarget;
    const expanded = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(expanded));
    button.classList.toggle("collapsed", !expanded);
    button.firstChild.textContent = expanded ? "⌄ ▱ TASK " : "› ▱ TASK ";
    document.querySelector("#task-files").hidden = !expanded;
  });
  document.querySelector("#results-toggle").addEventListener("click", (event) => {
    const button = event.currentTarget;
    const expanded = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(expanded));
    button.classList.toggle("collapsed", !expanded);
    button.firstChild.textContent = expanded ? "⌄ ▱ RESULTS " : "› ▱ RESULTS ";
    document.querySelector("#results-files").hidden = !expanded;
  });
  document.querySelectorAll("[data-bottom-panel]").forEach((button) => button.addEventListener("click", () => showBottomPanel(button.dataset.bottomPanel)));
  document.querySelector("#clear-output").addEventListener("click", () => { document.querySelector("#output-log").textContent = ""; });
  document.querySelector("#run-baseline").addEventListener("click", () => {
    if (["challenge.yaml", "baseline.yaml"].includes(activeFile)) executeCommand(`perfscale run -f ${activeFile} -c config.yaml`);
  });
  bindTerminalResize();
  const terminalForm = document.querySelector("#terminal-form");
  const terminalInput = document.querySelector("#terminal-command");
  terminalForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const command = terminalInput.value.trim();
    if (!command) return;
    commandHistory.push(command);
    historyIndex = commandHistory.length;
    terminalInput.value = "";
    executeCommand(command);
  });
  terminalInput.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      event.preventDefault();
      completeTerminalCommand(terminalInput);
      return;
    }
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    historyIndex = event.key === "ArrowUp" ? Math.max(0, historyIndex - 1) : Math.min(commandHistory.length, historyIndex + 1);
    terminalInput.value = commandHistory[historyIndex] || "";
    requestAnimationFrame(() => terminalInput.setSelectionRange(terminalInput.value.length, terminalInput.value.length));
  });
}

function bindTerminalResize() {
  const handle = document.querySelector("#terminal-resizer");
  const pane = document.querySelector("#ide-editor-pane");
  const setHeight = (height) => {
    const bounds = pane.getBoundingClientRect();
    terminalHeight = Math.round(Math.min(bounds.height - 150, Math.max(120, height)));
    pane.style.gridTemplateRows = `minmax(0,1fr) ${terminalHeight}px`;
    handle.setAttribute("aria-valuenow", String(terminalHeight));
    handle.setAttribute("aria-valuemax", String(Math.round(bounds.height - 150)));
  };
  handle.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    document.body.classList.add("terminal-resizing");
  });
  handle.addEventListener("pointermove", (event) => {
    if (!handle.hasPointerCapture(event.pointerId)) return;
    setHeight(pane.getBoundingClientRect().bottom - event.clientY);
  });
  const stopResize = (event) => {
    if (!handle.hasPointerCapture(event.pointerId)) return;
    handle.releasePointerCapture(event.pointerId);
    document.body.classList.remove("terminal-resizing");
    localStorage.setItem("advent-of-load-terminal-height", String(terminalHeight));
  };
  handle.addEventListener("pointerup", stopResize);
  handle.addEventListener("pointercancel", stopResize);
  handle.addEventListener("dblclick", () => { setHeight(190); localStorage.setItem("advent-of-load-terminal-height", "190"); });
  handle.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    setHeight(terminalHeight + (event.key === "ArrowUp" ? 20 : -20));
    localStorage.setItem("advent-of-load-terminal-height", String(terminalHeight));
  });
}

function completeTerminalCommand(input) {
  const value = input.value;
  const argument = value.match(/(?:^|\s)(-c|--config|-f|--file) (\S*)$/);
  if (value.startsWith("perfscale run") && argument) {
    const flag = argument[1];
    const prefix = argument[2];
    const names = Object.keys(files).filter((file) => file.endsWith(".yaml") && (["-c", "--config"].includes(flag) ? file === "config.yaml" : file !== "config.yaml"));
    const matches = names.filter((file) => file.startsWith(prefix));
    if (!matches.length) return;
    const completed = matches.length === 1 ? matches[0] : matches.reduce((common, file) => {
      let index = 0;
      while (index < common.length && common[index] === file[index]) index++;
      return common.slice(0, index);
    });
    if (completed.length > prefix.length) input.value = `${value.slice(0, value.length - prefix.length)}${completed}`;
    else appendTerminal(matches.join("  "));
    input.setSelectionRange(input.value.length, input.value.length);
    return;
  }
  const yamlFiles = Object.keys(files).filter((file) => file.endsWith(".yaml"));
  let candidates;
  if (value.startsWith("perfscale run")) candidates = yamlFiles.filter((file) => file !== "config.yaml").map((file) => `perfscale run -f ${file} -c config.yaml`);
  else if (value.startsWith("perfscale")) candidates = ["perfscale run ", "perfscale --help", "perfscale --version"];
  else if (value.startsWith("cat ")) candidates = Object.keys(files).map((file) => `cat ${file}`);
  else if (value.startsWith("pnpm run")) candidates = ["pnpm run dev", "pnpm run env:start", "pnpm run swagger:start"];
  else if (value.startsWith("pnpm")) candidates = ["pnpm install", "pnpm start", "pnpm run dev", "pnpm run env:start", "pnpm run swagger:start", "pnpm --version"];
  else if (value.startsWith("man ")) candidates = ["man perfscale", "man pnpm", "man curl", "man wget"];
  else candidates = ["perfscale ", "pnpm install", "pnpm start", "pnpm run dev", "pnpm run env:start", "pnpm run swagger:start", "man ", "curl ", "wget ", "help", "history", "clear", "ls", "pwd", "cat "];
  const matches = candidates.filter((candidate) => candidate.startsWith(value));
  if (!matches.length) return;
  const completed = matches.length === 1 ? matches[0] : matches.reduce((prefix, candidate) => {
    let index = 0;
    while (index < prefix.length && prefix[index] === candidate[index]) index++;
    return prefix.slice(0, index);
  });
  if (completed.length > value.length) {
    input.value = completed;
  } else {
    appendTerminal(`$ ${value}`);
    appendTerminal(matches.map((match) => match.slice(value.length).trim()).filter(Boolean).join("  ") || matches.join("  "));
  }
  input.setSelectionRange(input.value.length, input.value.length);
}

function appendTerminal(text) {
  const output = document.querySelector("#terminal-output");
  output.textContent += `${output.textContent ? "\n" : ""}${text}`;
  output.scrollTop = output.scrollHeight;
}

function perfscaleHelp() {
  return `PerfScale OSS · Advent of Load\n\nUsage:\n  perfscale run -f <test.yaml> -c <config.yaml>  Run a native load test\n  perfscale --version                           Print CLI version\n  perfscale --help                              Show this help\n\nTests: baseline.yaml, challenge.yaml\nConfig: config.yaml\nThreshold gates are optional steps: std/thresholds@v1`;
}

function localHttpResponse(target) {
  const normalized = target.startsWith("/") ? `http://localhost:3000${target}` : target.includes("://") ? target : `http://${target}`;
  const url = new URL(normalized);
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) return { error: `curl: (6) Could not resolve host: ${url.hostname}` };
  const responses = {
    1: url.pathname === "/api/products" ? { body: JSON.stringify([{ sku: "SKU-42", name: "Load tester hoodie", price: 42 }], null, 2) } : url.pathname === "/api/checkout" ? { status: 201, body: JSON.stringify({ orderId: "ord_1024", status: "paid", total: 42, payment: { transactionId: "txn_1024" } }, null, 2) } : null,
    2: url.pathname === "/api/balance" ? { body: JSON.stringify({ accountId: url.searchParams.get("accountId") || "acc_1024", balance: 1250.5, currency: "USD" }, null, 2) } : null,
    3: url.pathname === "/api/payments" ? { status: 201, body: JSON.stringify({ paymentId: "pay_1024", status: "pending" }, null, 2) } : null,
    4: url.pathname === "/graphql" ? { body: JSON.stringify({ data: { search: [{ id: "SKU-42", name: "Load tester hoodie", stock: 42 }] } }, null, 2) } : null,
    8: url.pathname === "/v1/chat/completions" ? { body: 'data: {"delta":{"content":"Checkout CPU saturation."}}\n\ndata: {"usage":{"prompt_tokens":24,"completion_tokens":4}}\n\ndata: [DONE]' } : null,
  };
  if (day > 8 && url.pathname === window.AOL_WORKSPACE_DAYS[day].endpoint.split("?")[0]) return { body: JSON.stringify(window.AOL_WORKSPACE_DAYS[day].body, null, 2) };
  if (day === 5 && url.pathname === "/marketdata") return { status: 426, body: "Upgrade Required: use ws://localhost:3000/marketdata" };
  if (day === 6) return { status: 415, body: "gRPC requires HTTP/2 and application/grpc content type" };
  if (day === 7) return { status: 404, body: "NATS uses nats://localhost:4222, not HTTP" };
  return responses[day] || { status: 404, body: JSON.stringify({ code: "NOT_FOUND", message: `Cannot ${url.pathname}` }) };
}

function manualPage(topic) {
  const pages = {
    perfscale: "PERFSCALE(1)\n\nNAME\n  perfscale — run native load tests\n\nSYNOPSIS\n  perfscale run -f <test.yaml> -c <config.yaml>\n\nOPTIONS\n  -f, --file       Test YAML file\n  -c, --config     Runtime configuration YAML\n  --version        Print CLI version",
    pnpm: "PNPM(1)\n\nNAME\n  pnpm — manage the challenge application\n\nCOMMANDS\n  pnpm install          Link dependencies\n  pnpm start            Start the application server\n  pnpm run dev          Start with file watching\n  pnpm run env:start    Start the test environment",
    curl: "CURL(1)\n\nNAME\n  curl — inspect the local challenge HTTP endpoint\n\nSYNOPSIS\n  curl [-i|-I] [-X METHOD] [--json DATA] <url>\n\nOnly the isolated localhost challenge server is available.",
    wget: "WGET(1)\n\nNAME\n  wget — download a local challenge response\n\nSYNOPSIS\n  wget [-O output.json] <url>\n\nThe response body is saved into the virtual workspace.",
  };
  return pages[topic] || `No manual entry for ${topic}`;
}

let challengeServerPromise;
let challengeServerUrl;
let challengeContainer;
let runtimeStatsTimer;
let runtimeRequestPending = false;
let faultEnabled = false;
async function runtimeRequest(path, method = "GET", body = "") {
  if (!challengeContainer) throw new Error("WebContainer is not ready");
  const script = `const [path,method,body]=process.argv.slice(1);fetch("http://localhost:3000"+path,{method,headers:{"Content-Type":"application/json"},body:body||undefined}).then(async r=>{if(!r.ok)throw new Error(String(r.status));console.log(await r.text())}).catch(e=>{console.error(e);process.exit(1)})`;
  const process = await challengeContainer.spawn("node", ["-e", script, path, method, body]);
  let output = "";
  await process.output.pipeTo(new WritableStream({ write: (chunk) => { output += chunk; } }));
  const code = await process.exit;
  if (code !== 0) throw new Error(output || `Runtime request failed: ${code}`);
  return JSON.parse(output);
}
async function refreshRuntimeStats() {
  if (!challengeContainer || runtimeRequestPending) return;
  runtimeRequestPending = true;
  try {
    const stats = await runtimeRequest("/api/system/stats");
    systemStats.cpu = stats.cpuPercent;
    systemStats.memory = stats.memoryMb;
    systemStats.requests = stats.requests;
    if (!systemStats.running) { systemStats.rps = stats.rps; systemStats.p95 = stats.p95; }
    if (stats.requests) systemStats.errors = stats.errors / stats.requests * 100;
    faultEnabled = stats.fault.enabled;
    const faultButton = document.querySelector("#fault-toggle");
    if (faultButton) {
      faultButton.setAttribute("aria-pressed", String(faultEnabled));
      faultButton.textContent = faultEnabled ? `✓ Incident active · ${stats.fault.delayMs} ms` : "⚠ Inject incident";
    }
    renderSystemStats();
  } catch {} finally { runtimeRequestPending = false; }
}
function startRuntimeStats() {
  clearInterval(runtimeStatsTimer);
  refreshRuntimeStats();
  runtimeStatsTimer = setInterval(refreshRuntimeStats, 1000);
}
async function toggleFault() {
  if (!challengeContainer) await startChallengeServer();
  await runtimeRequest("/api/fault", "POST", JSON.stringify({ enabled: !faultEnabled }));
  await refreshRuntimeStats();
}
function startChallengeServer() {
  challengeServerPromise ??= window.bootChallengeServer({
    day,
    onLine: (line) => appendTerminal(`[webcontainer] ${line}`),
  }).then((runtime) => {
    challengeServerUrl = runtime.url;
    challengeContainer = runtime.container;
    startRuntimeStats();
    return runtime;
  });
  return challengeServerPromise;
}

function openApiPreview() {
  const dialog = document.querySelector("#api-preview-dialog");
  const content = document.querySelector("#api-preview-content");
  document.querySelector("#api-preview-title").textContent = apiDocumentation.file === "openapi.yaml" ? "OpenAPI 3.1 · Preview" : "AsyncAPI 3.0 · Preview";
  if (apiDocumentation.file === "openapi.yaml") {
    content.innerHTML = `<iframe title="OpenAPI preview" srcdoc="${escapeCode(`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css"><style>body{margin:0}.swagger-ui .info{margin:24px 0}</style></head><body><div id="swagger-ui"></div><script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"><\/script><script>window.onload=()=>SwaggerUIBundle({domNode:document.querySelector('#swagger-ui'),url:'data:text/yaml;charset=utf-8,${encodeURIComponent(files[apiDocumentation.file])}',deepLinking:true,tryItOutEnabled:true});<\/script></body></html>`).replaceAll('"', "&quot;")}"></iframe>`;
  } else {
    const source = files[apiDocumentation.file];
    const field = (name) => source.match(new RegExp(`^\\s*${name}:\\s*(.+)$`, "m"))?.[1]?.trim() || "—";
    const payload = source.match(/payload:\n([\s\S]*?)\noperations:/)?.[1] || "";
    content.innerHTML = `<div class="asyncapi-preview"><header><span>ASYNCAPI 3.0</span><h2>${escapeCode(field("title"))}</h2><p>Message-driven contract for the isolated challenge environment</p></header><section class="asyncapi-endpoint"><div><span>PROTOCOL</span><strong>${escapeCode(field("protocol").toUpperCase())}</strong></div><div><span>SERVER</span><code>${escapeCode(field("host"))}</code></div></section><section class="asyncapi-channel"><span>CHANNEL</span><h3>${escapeCode(field("address"))}</h3><div class="asyncapi-operation"><b>${escapeCode(field("action").toUpperCase())}</b><span>${escapeCode(source.match(/^  ([^:]+):\n    action:/m)?.[1] || "event")}</span></div></section><section class="asyncapi-message"><span>MESSAGE PAYLOAD</span><pre>${escapeCode(payload)}</pre></section><details class="asyncapi-source"><summary>View AsyncAPI YAML</summary><pre>${escapeCode(source)}</pre></details></div>`;
  }
  dialog.showModal();
}

function runApplicationScript(command) {
  const match = command.match(/^(?:pnpm|npm) (?:(run) )?(start|dev|env:start|swagger:start)$/);
  if (!match) return false;
  const script = match[2];
  try {
    const manifest = JSON.parse(files["package.json"]);
    if (!manifest.scripts[script]) {
      appendTerminal(`✗ Missing script: ${script}`);
      return true;
    }
    appendTerminal(`\n> ${manifest.name}@${manifest.version} ${script} /home/advent/day-${String(day).padStart(2, "0")}\n> ${manifest.scripts[script]}\n`);
    if (script === "swagger:start") {
      appendTerminal(`✓ ${apiDocumentation.file === "openapi.yaml" ? "Swagger UI" : "AsyncAPI preview"} ready · ${apiDocumentation.file}`);
      openApiPreview();
      return true;
    }
    startChallengeServer().then(({ url }) => {
      appendTerminal([...applicationStartupForDay(day), `✓ WebContainer ready: ${url}`].join("\n"));
      document.querySelector("#terminal-status").textContent = "SERVER READY";
      appendOutput(`${manifest.name} · ${script} · WebContainer server ready`);
    }).catch((error) => appendTerminal(`✗ WebContainer failed to start: ${error.message || error}`));
  } catch {
    appendTerminal("✗ package.json contains invalid JSON. See Problems.");
  }
  return true;
}

function executeCommand(command) {
  const output = document.querySelector("#terminal-output");
  const input = document.querySelector("#terminal-command");
  const button = document.querySelector("#run-baseline");
  showBottomPanel("terminal");
  appendTerminal(`$ ${command}`);
  appendOutput(command);
  if (command === "clear") { output.textContent = ""; return; }
  if (command === "man" || command.startsWith("man ")) { appendTerminal(manualPage(command.slice(4).trim())); return; }
  if (command === "curl" || command.startsWith("curl ")) {
    const target = command.split(/\s+/).find((token) => /^(?:https?:\/\/|localhost:|\/)/.test(token));
    if (!target) { appendTerminal(manualPage("curl")); return; }
    try {
      const response = localHttpResponse(target);
      if (response.error) { appendTerminal(response.error); return; }
      const status = response.status || 200;
      const body = command.split(/\s+/).includes("-I") ? "" : response.body;
      appendTerminal(command.split(/\s+/).some((flag) => ["-i", "--include", "-I", "--head"].includes(flag)) ? `HTTP/1.1 ${status}\nContent-Type: application/json; charset=utf-8\nServer: advent-of-load\n\n${body}` : body);
    } catch { appendTerminal(`curl: (3) URL rejected: ${target}`); }
    return;
  }
  if (command === "wget" || command.startsWith("wget ")) {
    const tokens = command.split(/\s+/);
    const target = tokens.find((token) => /^(?:https?:\/\/|localhost:|\/)/.test(token));
    if (!target) { appendTerminal(manualPage("wget")); return; }
    try {
      const response = localHttpResponse(target);
      if (response.error) { appendTerminal(response.error.replace("curl", "wget")); return; }
      const outputFlag = tokens.indexOf("-O");
      const filename = outputFlag >= 0 ? tokens[outputFlag + 1] : "download.json";
      if (!filename) { appendTerminal("wget: missing filename after -O"); return; }
      files[filename] = response.body;
      appendTerminal(`Resolving localhost... 127.0.0.1\nHTTP request sent, awaiting response... ${response.status || 200}\nSaving to: ‘${filename}’\n${filename} saved [${new Blob([response.body]).size} bytes]`);
    } catch { appendTerminal(`wget: bad address ${target}`); }
    return;
  }
  if (command === "pnpm --version" || command === "pnpm -v") { appendTerminal("10.23.0"); return; }
  if (command === "pnpm install" || command === "pnpm i") {
    const manifest = JSON.parse(files["package.json"]);
    const count = Object.keys(manifest.dependencies || {}).length;
    appendTerminal(`Lockfile is up to date, resolution step is skipped\nAlready up to date\n${count ? `✓ ${count} runtime ${count === 1 ? "dependency" : "dependencies"} linked` : "✓ No runtime dependencies"}\nDone in 184ms`);
    return;
  }
  if (command === "pnpm run") {
    const manifest = JSON.parse(files["package.json"]);
    appendTerminal(`Scripts available in ${manifest.name}:\n${Object.entries(manifest.scripts).map(([name, script]) => `  ${name}\n    ${script}`).join("\n")}`);
    return;
  }
  if (runApplicationScript(command)) return;
  if (command === "help" || command === "perfscale --help" || command === "perfscale -h" || command === "perfscale") { appendTerminal(command === "help" ? `${perfscaleHelp()}\n\nShell: pnpm install/start, man <topic>, curl <url>, wget [-O file] <url>, ls, cat <file>, pwd, clear, history` : perfscaleHelp()); return; }
  if (command === "perfscale --version" || command === "perfscale -v") { appendTerminal("perfscale/0.27.0 wasm32-unknown-unknown"); return; }
  if (command === "ls") { appendTerminal(`${Object.keys(files).filter((file) => !file.includes("/")).join("  ")}  app/  task/  results/`); return; }
  if (command === "pwd") { appendTerminal(`/home/advent/day-${String(day).padStart(2, "0")}`); return; }
  if (command === "history") { appendTerminal(commandHistory.map((item, index) => `${String(index + 1).padStart(3, " ")}  ${item}`).join("\n")); return; }
  if (command.startsWith("cat ")) {
    const file = command.slice(4).trim();
    appendTerminal(files[file] || `cat: ${file}: No such file or directory`);
    return;
  }
  const runMatch = command.match(/^perfscale run (?:(?:-f|--file) (\S+\.yaml) (?:-c|--config) (\S+\.yaml)|(?:-c|--config) (\S+\.yaml) (?:-f|--file) (\S+\.yaml))$/);
  if (runMatch) {
    if (day === 17) {
      appendTerminal("⚠ WebContainer cannot open UDP sockets (node:dgram is unavailable). Run this challenge with the native PerfScale CLI: start app/udp-server.ts locally, then run the same baseline.yaml. No HTTP fallback is used.");
      appendOutput("Day 17 requires the native PerfScale CLI and a host with UDP socket support");
      return;
    }
    const file = runMatch[1] || runMatch[4];
    const configFile = runMatch[2] || runMatch[3];
    if (!(file in files)) { appendTerminal(`✗ Test file not found: ${file}`); return; }
    if (!(configFile in files)) { appendTerminal(`✗ Config not found: ${configFile}`); return; }
    const configErrors = [...validatePerfscaleYaml(files[file], file), ...validatePerfscaleYaml(files[configFile], configFile)];
    if (configErrors.length) {
      appendTerminal(`✗ Schema validation failed: ${configErrors.length} error${configErrors.length === 1 ? "" : "s"}. See Problems.`);
      appendOutput(`Schema validation failed for ${file}: ${configErrors.length} errors`);
      if (file === activeFile) validateActiveFile();
      return;
    }
    button.disabled = true;
    input.disabled = true;
    button.textContent = t("workspace.running");
    document.querySelector("#terminal-status").textContent = "RUNNING";
    runWithEngine(file, configFile);
    return;
  }
  if (command.startsWith("perfscale ")) { appendTerminal(`✗ Unknown PerfScale command: ${command.slice(10)}\nRun 'perfscale --help' for usage.`); return; }
  appendTerminal(`${command.split(" ")[0]}: command not found`);
}

function openSubmission() {
  if (!lastAcceptance?.pass) {
    showBottomPanel("gate");
    appendOutput("Submit is locked until the challenge acceptance gate passes");
    return false;
  }
  const dialog = document.querySelector("#submission-dialog");
  document.querySelector("#submission-content").innerHTML = submissionTemplate("page");
  dialog.showModal();
  bindSubmission({
    prefix: "page",
    day,
    files,
    acceptance: lastAcceptance,
    reopen: openSubmission,
    onSubmitted: () => {
      const completed = new Set(JSON.parse(localStorage.getItem("advent-of-load-progress") || "[]"));
      completed.add(day);
      localStorage.setItem("advent-of-load-progress", JSON.stringify([...completed]));
    },
  });
  return true;
}

document.querySelector("#page-submit").addEventListener("click", openSubmission);
document.querySelector("#api-preview-close").addEventListener("click", () => document.querySelector("#api-preview-dialog").close());
document.querySelector("#submission-dialog .dialog-close").addEventListener("click", () => document.querySelector("#submission-dialog").close());
document.querySelectorAll("[data-locale]").forEach((button) => button.addEventListener("click", () => setLocale(button.dataset.locale)));

applyStaticTranslations();
renderWorkspacePage();

for (const locale of ["ru", "en"]) {
  const path = `task/${locale}.md`;
  const sourcePath = day === 1 ? path : `task/day-${String(day).padStart(2, "0")}/${locale}.md`;
  fetch(sourcePath).then((response) => {
    if (!response.ok) return;
    return response.text();
  }).then((content) => {
    if (!content) return;
    files[path] = content;
    if (activeFile === path) renderWorkspacePage();
  }).catch(() => {});
}

function finishRun(status, output) {
  const button = document.querySelector("#run-baseline");
  const input = document.querySelector("#terminal-command");
  updateRunButton();
  button.disabled = false;
  input.disabled = false;
  input.focus();
  document.querySelector("#terminal-status").textContent = status;
  appendOutput(output);
}

function renderSystemStats() {
  const values = { rps: systemStats.rps.toFixed(systemStats.rps % 1 ? 2 : 0), errors: systemStats.errors.toFixed(2), p95: Math.round(systemStats.p95), cpu: Number.isFinite(systemStats.cpu) ? Math.round(systemStats.cpu) : "N/A", memory: Number.isFinite(systemStats.memory) ? Math.round(systemStats.memory) : "N/A", requests: systemStats.requests };
  Object.entries(values).forEach(([name, value]) => {
    const element = document.querySelector(`#system-${name}`);
    if (element) element.textContent = value;
  });
  const state = document.querySelector("#system-run-state");
  if (state) state.textContent = systemStats.running ? "LIVE · LOAD TEST RUNNING" : "IDLE · BASELINE READY";
  document.querySelector("#system-live-dot")?.classList.toggle("live", systemStats.running);
  document.querySelector("#system-panel")?.classList.toggle("is-running", systemStats.running);
  const bottlenecks = [];
  document.querySelectorAll("[data-service-index]").forEach((service) => {
    const index = Number(service.dataset.serviceIndex);
    const utilization = systemStats.rps / systemCapacity[index];
    const state = systemStats.running && (utilization >= 1 || (index === 1 && systemStats.errors >= 5)) ? "critical" : systemStats.running && (utilization >= 0.75 || (index === 1 && systemStats.errors >= 1)) ? "warning" : "ready";
    service.classList.toggle("critical", state === "critical");
    service.classList.toggle("warning", state === "warning");
    service.querySelector("[data-service-state]").textContent = state === "critical" ? "SATURATED" : state === "warning" ? "HIGH LOAD" : "READY";
    service.title = `${systemArchitecture[index]} · ${Math.round(utilization * 100)}% of challenge capacity`;
    if (state === "critical") bottlenecks.push(systemArchitecture[index]);
  });
  const health = document.querySelector("#system-health-label");
  if (health) health.textContent = bottlenecks.length ? `Bottleneck: ${bottlenecks.join(", ")}` : systemStats.running ? "System under load · within capacity" : "All services ready";
  document.querySelector(".system-health")?.classList.toggle("degraded", bottlenecks.length > 0);
}

function startSystemStats(file) {
  clearInterval(systemStatsTimer);
  Object.assign(systemStats, { running: true, rps: 0, errors: 0, p95: 0, cpu: NaN, memory: NaN, requests: 0 });
  document.querySelector('[data-side-panel="system"]').click();
  renderSystemStats();
  systemStatsTimer = setInterval(renderSystemStats, 700);
}

function updateSystemStats(output) {
  const samples = [...output.matchAll(/\[stats\][^\n]*rps=([\d.]+)[^\n]*err_pct=([\d.]+)[^\n]*p95=([\d.]+)[^\n]*reqs=(\d+)/g)];
  const sample = samples.at(-1);
  if (!sample) return;
  systemStats.rps = Number(sample[1]);
  systemStats.errors = Number(sample[2]);
  systemStats.p95 = Number(sample[3]);
  systemStats.requests = Number(sample[4]);
  renderSystemStats();
}

function stopSystemStats() {
  clearInterval(systemStatsTimer);
  systemStats.running = false;
  systemStats.cpu = NaN;
  renderSystemStats();
}

function renderResultFiles({ expand = false } = {}) {
  const results = Object.keys(files).filter((name) => name.startsWith("results/")).sort();
  const container = document.querySelector("#results-files");
  const toggle = document.querySelector("#results-toggle");
  if (!container || !toggle) return;
  container.innerHTML = results.map((name) => fileTemplate(name, true)).join("");
  toggle.querySelector("span").textContent = results.length;
  container.querySelectorAll("[data-file]").forEach((item) => item.addEventListener("click", () => selectFile(item.dataset.file)));
  if (expand) {
    toggle.setAttribute("aria-expanded", "true");
    toggle.classList.remove("collapsed");
    toggle.firstChild.textContent = "⌄ ▱ RESULTS ";
    container.hidden = false;
  }
}

function bytesToBase64(value) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 32768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
  return btoa(binary);
}

async function readResultTree(container, directory = "results") {
  const result = {};
  let entries;
  try {
    entries = await container.fs.readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (directory === "results") return result;
    throw error;
  }
  for (const entry of entries) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) Object.assign(result, await readResultTree(container, path));
    else {
      const content = await container.fs.readFile(path);
      result[path] = isBinaryArtifact(path) ? `binary-base64:${bytesToBase64(content)}` : typeof content === "string" ? content : new TextDecoder().decode(content);
    }
  }
  return result;
}

async function synchronizeResults(container) {
  const artifacts = await readResultTree(container);
  for (const path of synchronizedResultFiles) {
    if (!(path in artifacts) && files[path] !== defaultFiles[path]) delete files[path];
  }
  Object.assign(files, artifacts);
  synchronizedResultFiles = new Set(Object.keys(artifacts));
  saveFiles();
  renderResultFiles({ expand: true });
  document.querySelector('[data-side-panel="explorer"]')?.click();
  if (activeFile.startsWith("results/")) {
    if (activeFile in files) selectFile(activeFile);
    else if ("results/run.json" in files) selectFile("results/run.json");
  }
  const names = Object.keys(artifacts);
  appendOutput(names.length ? `Synchronized ${names.length} result artifact${names.length === 1 ? "" : "s"}: ${names.join(", ")}` : "No result artifacts were produced; the previous generated report was removed");
  return artifacts;
}

function renderAcceptance() {
  const list = document.querySelector("#gate-list");
  const count = document.querySelector("#gate-count");
  if (!list || !count) return;
  if (!lastAcceptance) {
    list.className = "gate-empty";
    list.textContent = "Run challenge.yaml to evaluate the acceptance criteria.";
    count.textContent = "—";
    return;
  }
  const passed = lastAcceptance.checks.filter((check) => check.pass).length;
  count.textContent = `${passed}/${lastAcceptance.checks.length}`;
  list.className = `gate-list ${lastAcceptance.pass ? "passed" : "failed"}`;
  list.innerHTML = `<div class="gate-summary">${lastAcceptance.pass ? "✓ ACCEPTED" : "✗ NOT ACCEPTED"}<span>${lastAcceptance.runId || "no report"}</span></div>${lastAcceptance.checks.map((check) => `<div class="gate-check ${check.pass ? "passed" : "failed"}"><span>${check.pass ? "✓" : "✗"}</span><div><b>${escapeCode(check.label)}</b>${check.actual ? `<small>${escapeCode(check.actual)}</small>` : ""}</div></div>`).join("")}`;
}

async function runWithEngine(file, configFile) {
  let container;
  try {
    ({ container } = await startChallengeServer());
  } catch (error) {
    appendTerminal(`✗ WebContainer failed to start: ${error.message || error}`);
    finishRun("SERVER UNAVAILABLE", "WebContainer Challenge server failed to start");
    return true;
  }
  try {
    await container.fs.mkdir("results", { recursive: true });
    for (const path of synchronizedResultFiles) await container.fs.rm(path, { force: true });
    await Promise.all([
      container.fs.writeFile(file, files[file]),
      container.fs.writeFile(configFile, files[configFile]),
    ]);
    appendTerminal(`✓ Load profile validated\n▶ PerfScale engine 0.27.0 (WebAssembly in WebContainer) · ${file}`);
    startSystemStats(file);
    const process = await container.spawn("node", ["perfscale/cli.cjs", "run", "-f", file, "-c", configFile, "--quiet"]);
    process.output.pipeTo(new WritableStream({
      write: (text) => {
        updateSystemStats(text);
        appendTerminal(text.replace(/error sending request:[\s\S]*/, "request failed: Challenge API unavailable"));
      },
    }));
    const code = await process.exit;
    const artifacts = await synchronizeResults(container);
    if (file === "challenge.yaml") {
      let report = null;
      try { report = JSON.parse(artifacts["results/run.json"]); } catch {}
      lastAcceptance = window.challengeAcceptance.evaluate(day, files["challenge.yaml"], report, artifacts, activeLocale);
      systemStats.p95 = lastAcceptance.p95;
      renderAcceptance();
      showBottomPanel("gate");
      appendOutput(lastAcceptance.pass ? "Acceptance gate passed" : `Acceptance gate failed: ${lastAcceptance.checks.filter((check) => !check.pass).map((check) => check.id).join(", ")}`);
    }
    const status = code === 0 ? (file === "baseline.yaml" ? "BASELINE PASS" : "RUN COMPLETE") : "THRESHOLDS FAILED";
    stopSystemStats();
    finishRun(status, `${file} finished · exit ${code}`);
  } catch (error) {
    stopSystemStats();
    try { await synchronizeResults(container); } catch (syncError) { appendOutput(`Result synchronization failed: ${syncError.message || syncError}`); }
    appendTerminal(`✗ ${error && error.message ? error.message : error}`);
    finishRun("RUN FAILED", `Engine error: ${error && error.message ? error.message : error}`);
  }
  return true;
}
