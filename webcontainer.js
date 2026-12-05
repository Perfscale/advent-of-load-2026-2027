import { WebContainer } from "@webcontainer/api";

let bootPromise;

function challengeServer(day) {
  return window.nativeChallengeServer(day, day > 8 ? window.AOL_WORKSPACE_DAYS[day] : {});
}

window.bootChallengeServer = function bootChallengeServer({ day, onLine }) {
  bootPromise ??= (async () => {
    const container = await WebContainer.boot();
    const runtimeFiles = ["cli.cjs", "host.cjs", "host-transports.cjs", "arrow.cjs", "protobuf.cjs", "perfscale_wasm.js", "perfscale_wasm.d.ts", "perfscale_wasm_bg.wasm", "perfscale_wasm_bg.wasm.d.ts", "package.json"];
    const runtime = Object.fromEntries(await Promise.all(runtimeFiles.map(async (name) => {
      const bytes = await fetch(`/vendor/perfscale-wasm-nodejs/${name}`).then((response) => response.arrayBuffer());
      return [name, { file: { contents: new Uint8Array(bytes) } }];
    })));
    await container.mount({
      "package.json": { file: { contents: JSON.stringify({ name: `advent-day-${day}`, private: true }) } },
      "server.cjs": { file: { contents: challengeServer(day) } },
      "perfscale": { directory: runtime },
    });
    const health = await fetch("/api/health").then((response) => response.json()).catch(() => ({}));
    const relayUrl = health.relayUrl || location.origin;
    window.adventNativeRelayUrl = relayUrl;
    const process = await container.spawn("node", ["server.cjs"], { env: { ADVENT_NATIVE_RELAY_URL: relayUrl } });
    process.output.pipeTo(new WritableStream({ write: (line) => onLine?.(line) }));
    const url = await new Promise((resolve) => container.on("server-ready", (_port, value) => resolve(value)));
    return { container, process, url };
  })();
  return bootPromise;
};
