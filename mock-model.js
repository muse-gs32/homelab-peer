// Mock model — TEST HARNESS ONLY. Loaded only with ?mock=1.
// Stand-in for the LLM so the Backup Advisor chat can be checked without a key.
// Every fact it reports comes from a tool result it was just given.

let n = 0;
function call(name, args) {
  n++;
  return {
    content: "",
    toolCalls: [{ id: "call_mock_" + n, type: "function", function: { name, arguments: JSON.stringify(args) } }],
  };
}
function text(content) {
  return { content, toolCalls: [] };
}

const JOBS = ["photos", "files", "repos", "ha-snapshots"];

function findJobId(s) {
  const lower = String(s || "").toLowerCase();
  return JOBS.find((id) => lower.includes(id)) || null;
}

export function chat(messages, tools) {
  const system = (messages.find((m) => m.role === "system") || {}).content || "";
  const last = messages[messages.length - 1] || {};
  const toolNames = new Set((tools || []).map((t) => t.function.name));
  const has = (name) => toolNames.has(name);

  if (last.role === "tool") {
    let result = {};
    try { result = JSON.parse(last.content || "{}"); } catch { result = {}; }
    const inner = result.status === "succeeded" ? result : result;
    if (inner.jobs && Array.isArray(inner.jobs)) {
      const rows = inner.jobs.map((j) => `| ${j.name} | ${j.last_run} | ${j.last_result} | ${j.next_run} |`).join("\n");
      return text(
        `Backup jobs (demo data):\n\n| Job | Last run | Result | Next run |\n|---|---|---|---|\n${rows}\n\n${inner.failed} job(s) failed on the last run.`
      );
    }
    if (inner.job && inner.job.id) {
      const j = inner.job;
      return text(`${j.name}: last run ${j.last_run} (${j.last_result}), next ${j.next_run}, target ${j.target}, retention ${j.retention}, size ${j.size_gb} GB. ${j.detail}`);
    }
    if (inner.receipt) {
      return text(`${inner.message} Receipt: \`${inner.receipt.receipt_id}\`.`);
    }
    if (inner.text) return text(inner.text);
    if (inner.ok === false) return text("The site refused: " + (inner.reason || "no reason given."));
    return text("Done.");
  }

  const userText = (messages.filter((m) => m.role === "user").pop() || {}).content || "";
  const lower = userText.toLowerCase();

  if (system.includes("Your answer goes to that assistant, not to the visitor.")) {
    const id = findJobId(userText);
    if (id && has("website_get_backup_detail")) return call("website_get_backup_detail", { job_id: id });
    if (has("website_get_backup_status")) return call("website_get_backup_status", {});
    return text("I could not tell which job you mean.");
  }

  // A run request starts with "run" (e.g. "Run the photos backup now.").
  // "When did the last backup run?" is a status question, not a run request.
  if (/^\s*(please\s+)?run\b/.test(lower) || lower.includes("run the ") || lower.includes("run now")) {
    const id = findJobId(userText);
    if (id && has("website_run_backup_now")) return call("website_run_backup_now", { job_id: id });
    return text("Which job should I run? I know: photos, files, repos, ha-snapshots.");
  }
  if (has("website_get_backup_status")) return call("website_get_backup_status", {});
  return text("I can check backup jobs or run one now.");
}
