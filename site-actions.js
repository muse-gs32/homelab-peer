// Backup Advisor — site actions.
// Same pattern as the hub: reads are shared through the bridge (they return
// only facts the public page already shows); the write is page-only and the
// runtime asks the visitor to confirm it first. Demo dataset in data/backups.json.

const DATA_URL = new URL("./data/backups.json", import.meta.url).href;
const STATE_KEY = "backup-demo-state-v1";

function uid(prefix) {
  return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STATE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // storage unavailable: keep in-memory only
  }
}

const ACTIONS = [
  {
    name: "website_get_backup_status",
    description:
      "Read the status of every backup job: name, target, last run, last result (ok/failed), next run, retention and size. Demo data.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    name: "website_get_backup_detail",
    description:
      "Read the detail of one backup job by id (for example photos, files, repos, ha-snapshots): last run, result, next run, retention, target and size.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    parameters: {
      type: "object",
      properties: {
        job_id: { type: "string", description: "Job id, e.g. photos" },
      },
      required: ["job_id"],
    },
  },
  {
    name: "website_run_backup_now",
    description:
      "Run one backup job now, by id. Irreversible: the browser asks the visitor to confirm before it runs. Only call when the visitor asks for a backup run.",
    effect: "irreversible",
    availability: "page",
    callerOrigins: [],
    parameters: {
      type: "object",
      properties: {
        job_id: { type: "string", description: "Job id, e.g. photos" },
      },
      required: ["job_id"],
    },
  },
];

function validateArgs(action, args) {
  if (!args || typeof args !== "object") return "arguments must be an object";
  for (const key of action.parameters.required || []) {
    if (args[key] === undefined || args[key] === null || args[key] === "") {
      return "missing required argument: " + key;
    }
  }
  for (const [key, value] of Object.entries(args)) {
    const spec = (action.parameters.properties || {})[key];
    if (!spec) return "unknown argument: " + key;
    if (spec.type === "string" && typeof value !== "string") return "argument " + key + " must be a string";
  }
  return null;
}

export function createRegistry() {
  let dataPromise = null;
  function loadData() {
    if (!dataPromise) {
      dataPromise = fetch(DATA_URL).then((r) => {
        if (!r.ok) throw new Error("backup data unavailable (HTTP " + r.status + ")");
        return r.json();
      });
    }
    return dataPromise;
  }

  async function snapshot() {
    const data = await loadData();
    const state = loadState();
    const jobs = data.jobs.map((j) => {
      const overlay = (state.jobs || {})[j.id];
      return overlay ? { ...j, ...overlay } : { ...j };
    });
    return { jobs, note: data.note, as_of: data.as_of };
  }

  async function execute(name, args) {
    const action = ACTIONS.find((a) => a.name === name);
    if (!action) return { ok: false, reason: "unknown action: " + name };
    const problem = validateArgs(action, args || {});
    if (problem) return { ok: false, reason: problem };

    if (name === "website_get_backup_status") {
      const snap = await snapshot();
      return {
        ok: true,
        demo: true,
        jobs: snap.jobs.map((j) => ({
          id: j.id, name: j.name, target: j.target, last_run: j.last_run,
          last_result: j.last_result, next_run: j.next_run, retention: j.retention, size_gb: j.size_gb,
        })),
        failed: snap.jobs.filter((j) => j.last_result === "failed").length,
        page_url: location.origin + location.pathname,
        note: snap.note,
      };
    }

    if (name === "website_get_backup_detail") {
      const snap = await snapshot();
      const job = snap.jobs.find((j) => j.id === args.job_id);
      if (!job) {
        return { ok: false, reason: "no job with id " + args.job_id + ". Known ids: " + snap.jobs.map((j) => j.id).join(", ") };
      }
      return { ok: true, demo: true, job };
    }

    if (name === "website_run_backup_now") {
      const snap = await snapshot();
      const job = snap.jobs.find((j) => j.id === args.job_id);
      if (!job) {
        return { ok: false, reason: "no job with id " + args.job_id + ". Known ids: " + snap.jobs.map((j) => j.id).join(", ") };
      }
      const state = loadState();
      state.jobs = state.jobs || {};
      state.jobs[job.id] = { last_run: new Date().toISOString().slice(0, 16).replace("T", " "), last_result: "ok" };
      const receipt = {
        receipt_id: uid("bkp"),
        action: "run_backup_now",
        job_id: job.id,
        job_name: job.name,
        target: job.target,
        at: new Date().toISOString(),
      };
      saveState(state);
      if (typeof document !== "undefined") {
        document.dispatchEvent(new CustomEvent("homelab-state-changed"));
      }
      return { ok: true, receipt, message: "Backup " + job.name + " ran now and succeeded." };
    }

    return { ok: false, reason: "unhandled action: " + name };
  }

  return {
    catalog: (availability) =>
      ACTIONS.filter((a) => !availability || a.availability === availability).map((a) => ({
        name: a.name,
        description: a.description,
        effect: a.effect,
        parameters: a.parameters,
        availability: a.availability,
        callerOrigins: a.callerOrigins,
      })),
    execute,
    snapshot,
  };
}
