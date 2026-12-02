# Backup Advisor — peer site of the Homelab Status Hub

An open agentic website (Worldwide Agentic Web MVP Profile 0.3) that publishes
the `backup_advisor` agent network. It is the peer the
[Homelab Status Hub](https://muse-gs32.github.io/homelab-status-hub/) asks
about backups — after the visitor agrees on a consent card.

Live site: **https://muse-gs32.github.io/homelab-peer/**

Network URL: **https://muse-gs32.github.io/homelab-peer/agents/backup_advisor**
(CORS mirror: `https://cdn.jsdelivr.net/gh/muse-gs32/homelab-peer@main/agents/backup_advisor`).

## What it is

A board of four (simulated) backup jobs — photos, files, repos, Home Assistant
snapshots — with an assistant that reports when each last ran, whether it
succeeded, and what is kept, and runs a backup now after you confirm.

**Demo data.** The jobs are a fixed simulated dataset (`data/backups.json`),
not live measurements. The assistant says so when asked.

## Published agent bundle

| File | What it is |
| --- | --- |
| `agents/agent-manifest.json` | Index of the network, front agent, router metadata, peer policy, actions |
| `agents/backup_advisor.hocon` | Canonical HOCON source of the network |
| `agents/backup_advisor.network.json` | Resolved network definition |
| `agents/links.json` | Peer-network link map (this site calls no peers) |
| `site-actions.js` | The `website_*` actions (reads shared via the bridge; writes page-only) |
| `bridge/action-bridge.html` | The bridge other agent sites load to use this site's shared reads |
| `app.js` | The browser runtime: validation, BYOK chat, tools, consent, limits |
| `mock-model.js` | Test harness only, loaded with `?mock=1` |

Network: two agents — front agent `backup_advisor` and specialist
`retention_analyst`. No `sly_data` fields are defined or forwarded.

## Try it

Open the live site, add your own API key under **⚙ AI model settings**, and
chat. Or open it with `?mock=1` to check the UI without a key. Your key stays
in this site's browser storage and is sent only to the router you picked.

Sample queries: "When did the last backup run?", "Which backup jobs failed?",
"Run the photos backup now."

## Who calls this site

The Homelab Status Hub calls this network for backup questions. Its visitor
sees a consent card first; then this network runs in that visitor's browser on
their router and key. It gets no chat history and no private context, and only
the reads this site's bridge shares (`website_get_backup_status`,
`website_get_backup_detail` — they return only facts the public board already
shows, so `callerOrigins` is `"*"`). The write (`website_run_backup_now`) is
never shared through the bridge.

## Validate

```sh
node --check app.js && node --check site-actions.js && node --check mock-model.js
node tests/validate.mjs
```

## License

MIT. See `LICENSE`.
