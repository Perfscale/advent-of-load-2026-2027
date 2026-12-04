import { WebContainer } from "@webcontainer/api";

let bootPromise;

function challengeServer(day) {
  return `const http = require("node:http");
const products = [{ sku: "SKU-42", name: "Load tester hoodie", price: 42 }];
http.createServer(async (request, response) => {
  const url = new URL(request.url || "/", "http://localhost:3000");
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Headers", "*");
  if (request.method === "OPTIONS") { response.writeHead(204).end(); return; }
  if (${day} === 1 && url.pathname === "/api/products") {
    response.writeHead(200).end(JSON.stringify(products));
  } else if (${day} === 1 && url.pathname === "/api/checkout") {
    response.writeHead(201).end(JSON.stringify({ orderId: "ord_1024", status: "paid", total: 42, payment: { transactionId: "txn_1024" } }));
  } else if (${day} === 2 && url.pathname === "/api/balance") {
    response.writeHead(200).end(JSON.stringify({ accountId: url.searchParams.get("accountId") || "acc_1024", balance: 1250.5, currency: "USD" }));
  } else if (${day} === 3 && url.pathname === "/api/payments") {
    response.writeHead(201).end(JSON.stringify({ paymentId: "pay_1024", status: "pending" }));
  } else if (${day} === 4 && url.pathname === "/graphql") {
    response.writeHead(200).end(JSON.stringify({ data: { search: [{ id: "SKU-42", name: "Load tester hoodie", stock: 42 }] } }));
  } else if (${day} === 8 && url.pathname === "/v1/chat/completions") {
    response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    response.writeHead(200);
    response.write('data: {"delta":{"content":"Checkout CPU saturation."}}\\n\\n');
    response.end('data: {"usage":{"prompt_tokens":24,"completion_tokens":4}}\\n\\ndata: [DONE]\\n\\n');
  } else {
    response.writeHead(404).end(JSON.stringify({ code: "NOT_FOUND", message: "Cannot " + url.pathname }));
  }
}).listen(3000, "0.0.0.0", () => console.log("Challenge API listening on port 3000"));
`;
}

window.bootChallengeServer = function bootChallengeServer({ day, onLine }) {
  bootPromise ??= (async () => {
    const container = await WebContainer.boot();
    const runtimeFiles = ["cli.cjs", "host.cjs", "perfscale_wasm.js", "perfscale_wasm.d.ts", "perfscale_wasm_bg.wasm", "perfscale_wasm_bg.wasm.d.ts", "package.json"];
    const runtime = Object.fromEntries(await Promise.all(runtimeFiles.map(async (name) => {
      const bytes = await fetch(`/vendor/perfscale-wasm-nodejs/${name}`).then((response) => response.arrayBuffer());
      return [name, { file: { contents: new Uint8Array(bytes) } }];
    })));
    await container.mount({
      "package.json": { file: { contents: JSON.stringify({ name: `advent-day-${day}`, private: true }) } },
      "server.cjs": { file: { contents: challengeServer(day) } },
      "perfscale": { directory: runtime },
    });
    const process = await container.spawn("node", ["server.cjs"]);
    process.output.pipeTo(new WritableStream({ write: (line) => onLine?.(line) }));
    const url = await new Promise((resolve) => container.on("server-ready", (_port, value) => resolve(value)));
    return { container, process, url };
  })();
  return bootPromise;
};
