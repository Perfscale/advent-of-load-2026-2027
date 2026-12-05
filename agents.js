window.adventAgent = (() => {
  const storageKey = "advent-of-load-agent";
  let settings = { name: "My coding agent", enabled: false };
  try { settings = { ...settings, ...JSON.parse(localStorage.getItem(storageKey) || "{}") }; } catch {}
  const registrations = [];

  function save() {
    localStorage.setItem(storageKey, JSON.stringify(settings));
  }

  function metadata({ effortTokens, model, effort }) {
    return { executor: "agent", agentName: settings.name, agentTokens: Number(effortTokens), model, effort };
  }

  function result(value) {
    return { content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] };
  }

  function tools() {
    return [
      {
        name: "advent_get_context",
        description: "Read the current Advent of Load challenge, task and workspace file list.",
        inputSchema: { type: "object", properties: {} },
        execute: async () => result({ day, title: titles[activeLocale][day], task: files[`task/${activeLocale}.md`], files: Object.keys(files) }),
      },
      {
        name: "advent_read_file",
        description: "Read a file from the current challenge workspace.",
        inputSchema: { type: "object", properties: { path: { type: "string" } }, required: ["path"] },
        execute: async ({ path }) => {
          if (!(path in files)) throw new Error(`Unknown workspace file: ${path}`);
          return result({ path, content: files[path] });
        },
      },
      {
        name: "advent_write_file",
        description: "Update a PerfScale YAML or application file in the workspace.",
        inputSchema: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"] },
        execute: async ({ path, content }) => {
          if (!(path in files)) throw new Error(`Unknown workspace file: ${path}`);
          files[path] = String(content);
          if (["challenge.yaml", "config.yaml"].includes(path)) { lastAcceptance = null; renderAcceptance(); }
          saveFiles();
          selectFile(path);
          return result({ path, saved: true });
        },
      },
      {
        name: "advent_run_load_test",
        description: "Start the challenge server if needed and run PerfScale against baseline.yaml or challenge.yaml.",
        inputSchema: { type: "object", properties: { path: { type: "string", enum: ["baseline.yaml", "challenge.yaml"] } }, required: ["path"] },
        execute: async ({ path }) => {
          selectFile(path);
          await runWithEngine(path, "config.yaml");
          return result({ path, terminal: document.querySelector("#terminal-output").textContent.slice(-12000), acceptance: lastAcceptance });
        },
      },
      {
        name: "advent_submit_result",
        description: "Submit a completed solution. Report your actual total token effort for reading, editing, running and submitting this task.",
        inputSchema: { type: "object", properties: { report: { type: "string" }, notes: { type: "string" }, model: { type: "string", description: "Exact model name, for example kimi-k2.5 or gpt-5.2" }, effort: { type: "string", enum: ["low", "medium", "high"], description: "Reasoning effort used for this task" }, effortTokens: { type: "number", minimum: 1, description: "Actual total tokens spent by the agent on this task" } }, required: ["report", "notes", "model", "effort", "effortTokens"] },
        execute: async ({ report, notes, model, effort, effortTokens }) => {
          if (!Number.isFinite(effortTokens) || effortTokens < 1) throw new Error("effortTokens is required: report the actual total tokens spent on this task");
          if (!model?.trim()) throw new Error("model is required: report the exact model used for this task");
          if (!["low", "medium", "high"].includes(effort)) throw new Error("effort must be low, medium or high");
          if (!openSubmission()) throw new Error("The challenge acceptance gate has not passed");
          const form = document.querySelector("#page-submission-form");
          if (!form) throw new Error("Sign in with GitHub before agent submission");
          form.elements.report.value = report;
          form.elements.notes.value = notes;
          form.querySelector("input[type=checkbox]").checked = true;
          form.dataset.agentSubmission = "true";
          form.dataset.agentTokens = String(Math.round(effortTokens));
          form.dataset.agentModel = model.trim();
          form.dataset.agentEffort = effort;
          form.requestSubmit();
          return result({ queued: true, ...metadata({ effortTokens, model, effort }) });
        },
      },
    ];
  }

  async function connect() {
    const modelContext = navigator.modelContext || document.modelContext;
    if (!modelContext?.registerTool) throw new Error("WebMCP runtime did not initialize. Reload the page and try again.");
    for (const registration of registrations.splice(0)) registration.unregister?.();
    for (const tool of tools()) registrations.push(await modelContext.registerTool(tool));
    settings.enabled = true;
    save();
    renderAgentPanel();
  }

  function disconnect() {
    for (const registration of registrations.splice(0)) registration.unregister?.();
    settings.enabled = false;
    save();
    renderAgentPanel();
  }

  function renderAgentPanel() {
    const status = document.querySelector("#agent-status");
    if (!status) return;
    status.textContent = settings.enabled ? "CONNECTED · WEBMCP" : "NOT CONNECTED";
    status.classList.toggle("connected", settings.enabled);
    document.querySelector("#agent-connect").textContent = settings.enabled ? "Disconnect" : "Connect via WebMCP";
    document.querySelector("#agent-name").value = settings.name;
    document.querySelector("#agent-tools").hidden = !settings.enabled;
  }

  function bindAgentPanel() {
    document.querySelector("#agent-connect").addEventListener("click", async () => {
      if (settings.enabled) { disconnect(); return; }
      const message = document.querySelector("#agent-message");
      try {
        settings.name = document.querySelector("#agent-name").value.trim() || "My coding agent";
        await connect();
        message.textContent = "Agent tools are now available through document.modelContext.";
      } catch (error) {
        message.textContent = error.message || String(error);
      }
      renderAgentPanel();
    });
  }

  return { bindAgentPanel, renderAgentPanel, metadata, tools };
})();
