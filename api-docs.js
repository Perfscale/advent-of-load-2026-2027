window.apiDocumentationForDay = function(day) {
  const http = {
    1: {
      title: "Black Friday Checkout API",
      description: "Storefront catalog and checkout used in the Day 01 incident. All data is synthetic.",
      paths: `/api/products:
  get:
    summary: List products available during the sale
    responses:
      "200":
        description: Product catalog
        content:
          application/json:
            schema: { $ref: "#/components/schemas/ProductList" }
/api/checkout:
  post:
    summary: Create and pay an order
    requestBody:
      required: true
      content:
        application/json:
          schema: { $ref: "#/components/schemas/CheckoutRequest" }
    responses:
      "201":
        description: Paid order
        content:
          application/json:
            schema: { $ref: "#/components/schemas/CheckoutResponse" }
      "500":
        description: Payment adapter failure
        content:
          application/json:
            schema: { $ref: "#/components/schemas/Error" }`,
      schemas: `ProductList:
  type: array
  items: { $ref: "#/components/schemas/Product" }
Product:
  type: object
  required: [sku, name, price]
  properties:
    sku: { type: string, example: SKU-42 }
    name: { type: string }
    price: { type: number, minimum: 0 }
CheckoutRequest:
  type: object
  required: [customerId, items, currency]
  properties:
    customerId: { type: string }
    items:
      type: array
      items:
        type: object
        required: [sku, quantity]
        properties:
          sku: { type: string }
          quantity: { type: integer, minimum: 1 }
    currency: { type: string, example: USD }
CheckoutResponse:
  type: object
  required: [orderId, status, total, payment]
  properties:
    orderId: { type: string }
    status: { type: string, enum: [paid, pending, failed] }
    total: { type: number }
    payment:
      type: object
      required: [transactionId]
      properties:
        transactionId: { type: string }
Error:
  type: object
  required: [code, message]
  properties:
    code: { type: string }
    message: { type: string }`,
      baseline: "250 rps · p95 180 ms · errors 0.12%",
      target: "1,200 rps · p95 < 500 ms · errors < 1%",
    },
    2: {
      title: "Digital Bank Balance API",
      description: "Balance reads for payday capacity testing.",
      paths: `/api/balance:
  get:
    summary: Get the current account balance
    parameters:
      - in: query
        name: accountId
        required: true
        schema: { type: string, example: acc_1024 }
    responses:
      "200":
        description: Current balance
        content:
          application/json:
            schema: { $ref: "#/components/schemas/Balance" }
      "503":
        description: Account service capacity exhausted`,
      schemas: `Balance:
  type: object
  required: [accountId, balance, currency]
  properties:
    accountId: { type: string }
    balance: { type: number }
    currency: { type: string, example: USD }`,
      baseline: "150 rps · p95 95 ms · errors 0.02%",
      target: "≥ 750 rps · p95 < 300 ms · errors < 0.5%",
    },
    3: {
      title: "Payment Risk API",
      description: "Payment creation with tail-latency and timeout observability.",
      paths: `/api/payments:
  post:
    summary: Authorize a payment through the risk engine
    requestBody:
      required: true
      content:
        application/json:
          schema: { $ref: "#/components/schemas/PaymentRequest" }
    responses:
      "201":
        description: Payment accepted or pending after risk timeout
        content:
          application/json:
            schema: { $ref: "#/components/schemas/Payment" }
      "504":
        description: Empty response on risk engine timeout — incident behavior`,
      schemas: `PaymentRequest:
  type: object
  required: [paymentId, amount, currency, idempotencyKey]
  properties:
    paymentId: { type: string }
    amount: { type: number, exclusiveMinimum: 0 }
    currency: { type: string }
    idempotencyKey: { type: string }
Payment:
  type: object
  required: [paymentId, status]
  properties:
    paymentId: { type: string }
    status: { type: string, enum: [paid, pending, failed] }`,
      baseline: "400 rps · mean 84 ms · p99 190 ms · errors 0.05%",
      target: "400 rps · p99 < 400 ms · errors < 0.5%",
    },
    4: {
      title: "Marketplace GraphQL Search",
      description: "GraphQL transport and application errors are evaluated independently. HTTP 200 with errors[] fails the challenge.",
      paths: `/graphql:
  post:
    summary: Execute a parameterized product search
    requestBody:
      required: true
      content:
        application/json:
          schema: { $ref: "#/components/schemas/GraphQLRequest" }
    responses:
      "200":
        description: Typed data and/or GraphQL errors
        content:
          application/json:
            schema: { $ref: "#/components/schemas/GraphQLResponse" }`,
      schemas: `GraphQLRequest:
  type: object
  required: [query]
  properties:
    query: { type: string, example: "query Search($text: String!) { search(text: $text) { id name stock } }" }
    operationName: { type: string, example: Search }
    variables:
      type: object
      properties:
        text: { type: string, example: load }
GraphQLResponse:
  type: object
  properties:
    data:
      type: object
      properties:
        search:
          type: array
          items:
            type: object
            properties:
              id: { type: string }
              name: { type: string }
              stock: { type: integer }
    errors:
      type: array
      items:
        type: object
        properties:
          message: { type: string }
          path: { type: array, items: { type: string } }
          extensions:
            type: object
            properties:
              code: { type: string }`,
      baseline: "90 rps · p95 210 ms · GraphQL errors 0.1%",
      target: "450 rps · p95 < 500 ms · GraphQL errors < 0.5%",
    },
    8: {
      title: "LLM Support Completions",
      description: "OpenAI-compatible streaming completions. Measure TTFT and token throughput, not only total request duration.",
      paths: `/v1/chat/completions:
  post:
    summary: Stream a support completion as server-sent events
    requestBody:
      required: true
      content:
        application/json:
          schema: { $ref: "#/components/schemas/CompletionRequest" }
    responses:
      "200":
        description: SSE content deltas followed by token usage
        content:
          text/event-stream:
            schema: { type: string, example: "data: {\\"delta\\":{\\"content\\":\\"Checkout CPU saturation.\\"}}\\n\\ndata: [DONE]" }`,
      schemas: `CompletionRequest:
  type: object
  required: [model, messages, stream]
  properties:
    model: { type: string, example: support-7b }
    messages:
      type: array
      items:
        type: object
        required: [role, content]
        properties:
          role: { type: string, enum: [system, user, assistant] }
          content: { type: string }
    stream: { type: boolean, enum: [true] }
    max_tokens: { type: integer, minimum: 1, example: 128 }`,
      baseline: "20 completions · TTFT p95 420 ms · 85 tokens/s",
      target: "120 completions · TTFT p95 < 1 s · > 60 tokens/s",
    },
  };
  const events = {
    5: { title: "Market Data Fan-out", channel: "/marketdata", protocol: "ws", operation: "subscribe", message: `type: object
  required: [type, symbol, price, sequence]
  properties:
    type: { type: string, enum: [trade] }
    symbol: { type: string, example: SBER }
    price: { type: number }
    sequence: { type: integer, description: Monotonic per symbol; gaps indicate message loss }`, baseline: "1,000 feeds · message RTT p95 45 ms", target: "10,000 feeds · RTT p95 < 250 ms" },
    6: { title: "Wallet gRPC Streaming", channel: "wallet.v1.Wallet", protocol: "grpc", operation: "GetBalance and SubscribeBalances", message: `type: object
  required: [accountId, balance, currency]
  properties:
    accountId: { type: string }
    balance: { type: number }
    currency: { type: string }
    sequence: { type: integer, description: Required for stream ordering }`, baseline: "300 rps · unary p95 80 ms · stream p95 110 ms", target: "1,500 rps · unary p95 < 250 ms · stream p95 < 400 ms" },
    7: { title: "Order Events Pub/Sub", channel: "orders.created", protocol: "nats", operation: "publish and subscribe", message: `type: object
  required: [id, total]
  properties:
    id: { type: string, description: Unique order event identifier }
    total: { type: number, minimum: 0 }`, baseline: "500 msg/s · E2E p95 25 ms · 100% received", target: "3,000 msg/s · E2E p95 < 200 ms · 100% received" },
  };
  if (http[day]) {
    const doc = http[day];
    return { file: "openapi.yaml", content: `openapi: 3.1.0\ninfo:\n  title: ${doc.title}\n  version: "1.0.0"\n  description: ${doc.description}\n  x-baseline: ${doc.baseline}\n  x-target-slo: ${doc.target}\nservers:\n  - url: http://localhost:3000\n    description: Isolated challenge API\npaths:\n${doc.paths.split("\n").map((line) => `  ${line}`).join("\n")}\ncomponents:\n  schemas:\n${doc.schemas.split("\n").map((line) => `    ${line}`).join("\n")}\n` };
  }
  if (day > 8) return window.extendedApi(day);
  const doc = events[day] || events[5];
  return { file: "asyncapi.yaml", content: `asyncapi: 3.0.0\ninfo:\n  title: ${doc.title}\n  version: "1.0.0"\n  description: Message contract for the isolated challenge environment\n  x-baseline: ${doc.baseline}\n  x-target-slo: ${doc.target}\nservers:\n  challenge:\n    host: ${day === 6 ? "localhost:3001" : day === 7 ? "localhost:4222" : "localhost:3000"}\n    protocol: ${doc.protocol}\nchannels:\n  challenge:\n    address: ${doc.channel}\n    messages:\n      event:\n        payload:\n${doc.message.split("\n").map((line) => `          ${line.trimStart()}`).join("\n")}\noperations:\n  ${doc.operation}:\n    action: send\n    channel:\n      $ref: "#/channels/challenge"\n` };
};
