function applicationExamplesForDay(day) {
  const examples = {
    1: {
      "app/checkout.ts": `type Cart = { sessionId: string; items: Array<{ sku: string; quantity: number }>; total: number };\n\nexport async function checkout(cart: Cart) {\n  const session = await redis.get(cart.sessionId);\n  const order = await db.orders.create({ items: cart.items, status: "pending" });\n  const payment = await paymentProvider.authorize({ orderId: order.id, amount: cart.total });\n  return { orderId: order.id, status: "paid", total: cart.total, payment: { transactionId: payment.id } };\n}\n`,
      "app/http-server.ts": `import { createServer } from "node:http";\n\ncreateServer(async (request, response) => {\n  if (request.method !== "POST" || request.url !== "/api/checkout") return response.writeHead(404).end();\n  const cart = await readJson(request);\n  const result = await checkout(cart);\n  response.writeHead(201, { "Content-Type": "application/json" });\n  response.end(JSON.stringify(result));\n}).listen(3000);\n`,
    },
    2: {
      "app/balance.ts": `export async function getBalance(accountId: string) {\n  const account = await db.accounts.findUnique({ where: { id: accountId } });\n  if (!account) throw new HttpError(404, "ACCOUNT_NOT_FOUND");\n  return { accountId: account.id, balance: Number(account.balance), currency: account.currency };\n}\n\nexport function saturation(replicas: number, cpu: number) {\n  return { replicas, cpu, scaleBeforeBreach: cpu < 70 };\n}\n`,
      "app/http-server.ts": `import { createServer } from "node:http";\n\ncreateServer(async (request, response) => {\n  const url = new URL(request.url || "/", "http://localhost");\n  if (url.pathname !== "/api/balance") return response.writeHead(404).end();\n  const balance = await getBalance(url.searchParams.get("accountId") || "");\n  response.writeHead(200, { "Content-Type": "application/json" });\n  response.end(JSON.stringify(balance));\n}).listen(3000);\n`,
    },
    3: {
      "app/payments.ts": `export async function createPayment(input: { paymentId: string; amount: number; currency: string; idempotencyKey: string }) {\n  const existing = await db.payments.findByIdempotencyKey(input.idempotencyKey);\n  if (existing) return existing;\n  try {\n    const decision = await riskEngine.evaluate(input, { timeoutMs: 400 });\n    return db.payments.create({ ...input, status: decision.approved ? "paid" : "declined" });\n  } catch (error) {\n    if (error instanceof TimeoutError) return db.payments.create({ ...input, status: "pending" });\n    throw error;\n  }\n}\n`,
      "app/http-server.ts": `import { createServer } from "node:http";\n\ncreateServer(async (request, response) => {\n  if (request.method !== "POST" || request.url !== "/api/payments") return response.writeHead(404).end();\n  const payment = await createPayment(await readJson(request));\n  response.writeHead(201, { "Content-Type": "application/json" });\n  response.end(JSON.stringify({ paymentId: payment.paymentId, status: payment.status }));\n}).listen(3000);\n`,
    },
    4: {
      "app/search-resolver.ts": `type Product = { id: string; name: string; stock: number };\n\nexport const searchResolver = async (text: string): Promise<Product[]> => {\n  const products = await elasticsearch.search(text);\n  return Promise.all(products.map(async (product) => ({\n    ...product,\n    stock: await inventory.available(product.id),\n  })));\n};\n`,
      "app/graphql-server.ts": `import { createYoga, createSchema } from "graphql-yoga";\n\nconst yoga = createYoga({\n  schema: createSchema({\n    typeDefs: "type Product { id: ID!, name: String!, stock: Int! } type Query { search(text: String!): [Product!]! }",\n    resolvers: { Query: { search: (_root, { text }) => searchResolver(text) } },\n  }),\n  graphqlEndpoint: "/graphql",\n});\n\nexport default yoga;\n`,
    },
    5: {
      "app/market-data-client.ts": `const feed = new WebSocket("ws://localhost:3000/marketdata");\nlet lastSequence = 0;\n\nfeed.addEventListener("open", () => feed.send(JSON.stringify({ op: "subscribe", channel: "trades" })));\nfeed.addEventListener("message", (event) => {\n  const trade = JSON.parse(event.data);\n  if (trade.sequence !== lastSequence + 1) metrics.messageGaps.inc();\n  lastSequence = trade.sequence;\n  metrics.rtt.observe(Date.now() - trade.sentAt);\n});\n`,
      "app/market-data-server.ts": `import { WebSocketServer } from "ws";\n\nconst server = new WebSocketServer({ port: 3000, path: "/marketdata" });\nserver.on("connection", (socket) => {\n  socket.on("message", (raw) => {\n    const message = JSON.parse(raw.toString());\n    if (message.op === "subscribe") ticker.subscribe("trades", (trade) => {\n      if (socket.bufferedAmount < 1_000_000) socket.send(JSON.stringify({ ...trade, sentAt: Date.now() }));\n    });\n  });\n});\n`,
    },
    6: {
      "app/wallet-client.ts": `import { credentials } from "@grpc/grpc-js";\nimport { WalletClient } from "./generated/wallet";\n\nexport const wallet = new WalletClient("localhost:3000", credentials.createInsecure());\nexport const getBalance = (accountId: string) => wallet.getBalance({ accountId });\nexport const watchBalance = (accountId: string) => wallet.watchBalance({ accountId });\n`,
      "app/wallet-grpc-server.ts": `import { Server, ServerCredentials } from "@grpc/grpc-js";\n\nconst server = new Server();\nserver.addService(walletService, {\n  getBalance: async (call) => ({ accountId: call.request.accountId, balance: await ledger.balance(call.request.accountId), currency: "USD" }),\n  watchBalance: async function* (call) {\n    for await (const balance of ledger.watch(call.request.accountId)) yield balance;\n  },\n});\nserver.bindAsync("0.0.0.0:3000", ServerCredentials.createInsecure(), () => server.start());\n`,
    },
    7: {
      "app/order-events.ts": `import { connect, StringCodec } from "nats";\n\nconst codec = StringCodec();\nexport async function roundtrip(order: { id: string; total: number }) {\n  const nats = await connect({ servers: "localhost:4222" });\n  const subscription = nats.subscribe("orders.created");\n  await nats.publish("orders.created", codec.encode(JSON.stringify(order)));\n  const message = await subscription.next(2_000);\n  await nats.close();\n  return JSON.parse(codec.decode(message.data));\n}\n`,
      "app/nats-server.ts": `import { connect, StringCodec } from "nats";\n\nconst nats = await connect({ servers: "localhost:4222" });\nconst codec = StringCodec();\nfor await (const message of nats.subscribe("orders.created")) {\n  const order = JSON.parse(codec.decode(message.data));\n  await inventory.reserve(order);\n  metrics.consumed.inc({ subject: message.subject });\n}\n`,
    },
    8: {
      "app/llm-stream-client.ts": `const response = await fetch("http://localhost:3000/v1/chat/completions", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify({ model: "support-7b", prompt: "Summarize the incident", stream: true }),\n});\nconst startedAt = performance.now();\nfor await (const chunk of response.body!.pipeThrough(new TextDecoderStream())) {\n  if (chunk.includes("content")) metrics.ttft.observe(performance.now() - startedAt);\n}\n`,
      "app/llm-stream-server.ts": `import { createServer } from "node:http";\n\ncreateServer(async (request, response) => {\n  response.writeHead(200, { "Content-Type": "text/event-stream" });\n  const input = await readJson(request);\n  let completionTokens = 0;\n  for await (const token of model.stream(input.prompt)) {\n    completionTokens += 1;\n    response.write("data: " + JSON.stringify({ delta: { content: token } }) + "\\n\\n");\n  }\n  response.write("data: " + JSON.stringify({ usage: { prompt_tokens: 24, completion_tokens: completionTokens } }) + "\\n\\n");\n  response.end("data: [DONE]\\n\\n");\n}).listen(3000);\n`,
    },
  };
  return examples[day] || window.extendedApplication(day);
}

function applicationPackageForDay(day) {
  const entries = {
    1: ["checkout-api", "app/http-server.ts", {}],
    2: ["balance-api", "app/http-server.ts", {}],
    3: ["payment-api", "app/http-server.ts", {}],
    4: ["graphql-search", "app/graphql-server.ts", { "graphql-yoga": "^5.10.4" }],
    5: ["market-data", "app/market-data-server.ts", { ws: "^8.18.0" }],
    6: ["wallet-grpc", "app/wallet-grpc-server.ts", { "@grpc/grpc-js": "^1.12.5" }],
    7: ["order-events", "app/nats-server.ts", { nats: "^2.28.2" }],
    8: ["llm-stream", "app/llm-stream-server.ts", {}],
  };
  if (!entries[day]) return window.extendedPackage(day);
  const [name, entrypoint, dependencies] = entries[day];
  return `${JSON.stringify({
    name: `@advent-of-load/day-${String(day).padStart(2, "0")}-${name}`,
    version: "1.0.0",
    private: true,
    type: "module",
    engines: { node: ">=22.6.0" },
    scripts: {
      start: `node --experimental-strip-types ${entrypoint}`,
      dev: `node --watch --experimental-strip-types ${entrypoint}`,
      "env:start": `node --experimental-strip-types ${entrypoint}`,
      "swagger:start": "node node_modules/swagger-ui-dist/serve.cjs",
    },
    dependencies,
  }, null, 2)}\n`;
}

function applicationStartupForDay(day) {
  const startup = {
    1: ["✓ HTTP server listening on http://localhost:3000", "✓ POST /api/checkout ready"],
    2: ["✓ HTTP server listening on http://localhost:3000", "✓ GET /api/balance?accountId=acc_1024 ready"],
    3: ["✓ Payment HTTP server listening on http://localhost:3000", "✓ POST /api/payments ready · risk timeout 400 ms"],
    4: ["✓ GraphQL Yoga listening on http://localhost:3000/graphql", "✓ Query.search resolver ready · schema validation enabled"],
    5: ["✓ WebSocket server listening on ws://localhost:3000/marketdata", "✓ trades channel ready · fan-out backpressure guard enabled"],
    6: ["✓ Native gRPC HTTP/2 server listening on localhost:3001", "✓ wallet.v1.Wallet/GetBalance and WatchBalance ready"],
    7: ["✓ NATS connected at nats://localhost:4222", "✓ Consumer subscribed to orders.created"],
    8: ["✓ LLM server listening on http://localhost:3000/v1/chat/completions", "✓ SSE streaming ready · TTFT and token usage metrics enabled"],
  };
  const native = {
    9: ["✓ Native FIX TCP gateway listening on localhost:3002", "✓ NewOrderSingle → ExecutionReport ready"],
    12: ["✓ Native WebSocket signaling listening on ws://localhost:3000/rtc/signaling", "✓ offer → answer and media-quality telemetry ready"],
    13: ["✓ Native gRPC HTTP/2 listening on localhost:3001", "✓ telemetry.v1.Telemetry/Stream bidi ready"],
    16: ["✓ Native FIX TCP gateway listening on localhost:3002", "✓ Session recovery and ordered execution reports ready"],
    17: ["⚠ UDP requires the native PerfScale CLI outside WebContainer", "✓ app/udp-server.ts and baseline.yaml are ready for localhost:3003"],
    18: ["✓ Native NATS broker listening on nats://localhost:4222", "✓ inventory.reserved publish/subscribe ready"],
    23: ["✓ HTTP :3000 · WebSocket /locations · NATS :4222", "✓ Mixed-protocol soak runtime ready"],
    24: ["✓ GraphQL :3000 · WebSocket /marketdata · NATS :4222", "✓ Polyglot production runtime ready"],
  };
  return startup[day] || native[day] || [`✓ Challenge server listening on http://localhost:3000${window.AOL_WORKSPACE_DAYS[day].endpoint}`, `✓ Day ${String(day).padStart(2, "0")} response contract ready`];
}
