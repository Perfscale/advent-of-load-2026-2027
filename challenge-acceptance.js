window.challengeAcceptance = (() => {
  const http = ["std/http@v1"];
  const definitions = {
    1: { actions: http, fields: ["orderId", "transactionId", "paid", "total"], p95: 500 },
    2: { actions: http, fields: ["accountId", "balance", "currency"], p95: 300 },
    3: { actions: http, fields: ["paymentId", "status"], p95: 400 },
    4: { actions: ["std/graphql@v1"], fields: ["products", "errors"], p95: 500 },
    5: { actions: ["std/ws@v1"], fields: ["trade", "symbol", "price", "sequence"], p95: 250, metric: "ws_msgs_received" },
    6: { actions: ["std/grpc@v1"], fields: ["accountId", "balance", "currency"], p95: 250, metric: "grpc_msgs_received" },
    7: { actions: ["std/pubsub@v1"], fields: ["id", "total"], p95: 200, metric: "pubsub_msgs_received" },
    8: { actions: ["std/llm@v1"], fields: ["content", "usage", "prompt_tokens", "completion_tokens"], p95: 1000, metric: "llm_ttft_ms" },
    9: { actions: ["std/tcp@v1"], fields: ["35=8", "11=", "39=2"], p95: 50, sequence: true },
    10: { actions: http, fields: ["schemaVersion", "runId", "histogramsRetained"], p95: 500, artifact: "results/run.arrow" },
    11: { actions: http, fields: ["accountId", "balance", "pool"], p95: 500 },
    12: { actions: ["std/ws@v1"], fields: ["answer", "sessionId", "rtt", "jitter"], p95: 500, metric: "ws_msgs_received" },
    13: { actions: ["std/grpc-stream-send@v1", "std/grpc-stream-recv@v1"], fields: ["deviceId", "seq", "pending"], p95: 500, metric: "grpc_msgs_received" },
    14: { actions: ["std/graphql@v1"], fields: ["product", "stock", "promotion"], p95: 450 },
    15: { actions: http, fields: ["pain.001.001.09", "pmtInfId", "endToEndId", "valid"], p95: 500 },
    16: { actions: ["std/tcp@v1"], fields: ["35=8", "34=", "39=2"], p95: 100, sequence: true },
    17: { actions: ["std/udp@v1"], fields: ["deviceId", "seq", "reading", "duplicate"], p95: 100, sequence: true },
    18: { actions: ["std/pubsub@v1"], fields: ["orderId", "sku", "reserved"], p95: 500, metric: "pubsub_msgs_received", sequence: true },
    19: { actions: http, fields: ["orderId", "status", "idempotencyKey"], p95: 1000 },
    20: { actions: http, fields: ["products", "capacityHeadroom"], p95: 500 },
    21: { actions: http, fields: ["baselineP95", "candidateP95", "verdict"], p95: 500 },
    22: { actions: http, fields: ["burnRate", "severity", "runbook"], p95: 500 },
    23: { actions: ["std/http@v1", "std/ws@v1", "std/pubsub@v1"], fields: ["orderId", "location", "sequence"], p95: 1000, metric: "pubsub_msgs_received", sequence: true },
    24: { actions: ["std/graphql@v1", "std/ws@v1", "std/pubsub@v1", "std/http@v1"], fields: ["product", "trade", "eventId", "paid"], p95: 1000, metric: "pubsub_msgs_received", sequence: true },
  };

  function evaluate(day, yaml, report, artifacts, locale = "en") {
    const definition = definitions[day];
    const checks = [];
    const ru = locale === "ru";
    const add = (id, pass, en, russian, actual = "") => checks.push({ id, pass: Boolean(pass), label: ru ? russian : en, actual });
    add("configured", yaml.trim().length > 0 && yaml.includes("steps:"), "Challenge scenario is configured", "Сценарий challenge настроен");
    add("report", report?.schemaVersion === "report@v1" && report.run?.duration_s > 0, "A real report@v1 was produced", "Создан настоящий report@v1", report?.run?.run_id || "missing");
    const steps = Array.isArray(report?.steps) ? report.steps : [];
    for (const action of definition.actions) {
      add(`action:${action}`, steps.some((step) => step.action === action && step.count > 0), `${action} executed`, `${action} выполнен`);
    }
    const failed = steps.reduce((sum, step) => sum + Number(step.failed || 0), 0);
    add("steps", steps.length > 0 && failed === 0, "Every scenario step succeeds", "Все шаги сценария успешны", `${failed} failed`);
    const p95 = steps.reduce((max, step) => Math.max(max, Number(step.duration?.p95 || 0) * 1000), 0);
    add("p95", steps.length > 0 && p95 <= definition.p95, `p95 ≤ ${definition.p95} ms`, `p95 ≤ ${definition.p95} мс`, `${p95.toFixed(1)} ms`);
    const missing = definition.fields.filter((field) => !yaml.includes(field));
    const assertionConfigured = yaml.includes("check:") || yaml.includes("expect:") || yaml.includes("until_json:");
    add("assertions", assertionConfigured && missing.length === 0, "Response body and application errors are asserted", "Проверяются body и ошибки приложения", missing.length ? `missing: ${missing.join(", ")}` : `${definition.fields.length} fields`);
    if (definition.metric) {
      const metric = report?.metrics?.find((item) => item.name === definition.metric);
      add("metric", metric?.recorded && metric.series?.length > 0, `${definition.metric} is recorded`, `${definition.metric} записана`);
    }
    if (definition.sequence) add("sequence", yaml.includes("${seq}") || yaml.includes("libraries:"), "Unique per-iteration identifiers are generated", "Генерируются уникальные ID итераций");
    if (definition.artifact) add("artifact", Boolean(artifacts?.[definition.artifact]), `${definition.artifact} is produced`, `${definition.artifact} создан`);
    return { day, pass: checks.every((check) => check.pass), p95, failed, checks, runId: report?.run?.run_id || null };
  }

  return { definitions, evaluate };
})();
