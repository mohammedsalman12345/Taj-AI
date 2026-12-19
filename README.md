# Taj

Taj is a command-driven AI assistant. Tell it what to build in plain language —
it chats back, and it can actually create files, scaffold whole project
folders, and run shell commands to get the job done. Works as a terminal tool
and as a local web app, sharing the same brain.

## How it works

- **`src/agent.js`** — the loop that talks to Claude, hands it a set of tools,
  and executes whatever tool calls come back until Claude gives a final answer.
- **`src/tools.js`** — the real capabilities: `read_file`, `write_file`,
  `list_dir`, `delete_file`, `run_command`. Everything is sandboxed to the
  `workspace/` folder so Taj can't touch files outside the project, and writes
  / deletes / commands all require an explicit `confirm: true` from the model
  before they execute. A short denylist blocks obviously destructive commands
  (`rm -rf /`, `shutdown`, fork bombs, etc.).
- **`src/cli.js`** — terminal chat (`npm run cli`).
- **`src/server.js`** + **`public/index.html`** — local web chat UI (`npm start`).

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Add your Anthropic API key:
   ```bash
   cp .env.example .env
   # then edit .env and paste your key
   ```
   Get a key at https://console.anthropic.com/settings/keys if you don't have one.

## Run it

**Terminal:**
```bash
npm run cli
```
Type requests directly, e.g.:
```
you> create a python project called weather-cli that fetches weather from a public API and run it
```

**Web UI:**
```bash
npm start
```
Then open http://localhost:3000 in your browser.

## Where the work happens

Everything Taj creates or modifies lives under `workspace/`. This keeps its
file and shell access contained to one folder instead of your whole machine.
If you want Taj to operate somewhere else, change `WORKSPACE_DIR` in
`src/tools.js`.

## Extending Taj

To give Taj a new capability, add:
1. A handler function in `src/tools.js`.
2. A matching entry in `TOOL_DEFINITIONS` (the schema Claude sees).
3. A line in `TOOL_HANDLERS` mapping the tool name to your function.

That's it — the agent loop in `agent.js` picks up any tool you register
automatically.

## Notes

- Sessions in the web UI are kept in memory per browser tab (`sessionId`) and
  reset when the server restarts. For real multi-user or persistent use, swap
  the in-memory `sessions` Map in `server.js` for a database.
- Taj's shell commands run with a 30-second timeout and a 5MB output cap —
  adjust in `tools.js` if you need longer-running scripts.
