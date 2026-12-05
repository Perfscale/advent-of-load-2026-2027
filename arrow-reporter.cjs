"use strict";

const { tableFromArrays, tableToIPC, tableFromIPC } = require("apache-arrow");

function encodeArrowReport(input) {
  const report = typeof input === "string" ? JSON.parse(input) : input;
  const steps = report.steps || [];
  const table = tableFromArrays({
    schema_version: steps.map(() => report.schemaVersion),
    run_id: steps.map(() => report.run.run_id),
    step: steps.map((step) => step.name),
    action: steps.map((step) => step.action),
    count: steps.map((step) => Number(step.count)),
    failed: steps.map((step) => Number(step.failed)),
    rate: steps.map((step) => Number(step.rate)),
    p50_seconds: steps.map((step) => Number(step.duration?.p50 || 0)),
    p95_seconds: steps.map((step) => Number(step.duration?.p95 || 0)),
    p99_seconds: steps.map((step) => Number(step.duration?.p99 || 0)),
  });
  return tableToIPC(table, "stream");
}

function inspectArrowReport(input) {
  const table = tableFromIPC(input);
  return { schemaVersion: table.schema.fields.length > 0 ? "arrow-ipc-stream" : "invalid", fields: table.schema.fields.map((field) => field.name), rows: table.numRows, batches: table.batches.length };
}

module.exports = { encodeArrowReport, inspectArrowReport };
