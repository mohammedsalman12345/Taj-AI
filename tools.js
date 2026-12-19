const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

// Everything Taj touches lives under WORKSPACE_DIR, so it can never wander
// outside the project and mess with your real filesystem by accident.
const WORKSPACE_DIR = path.resolve(__dirname, "..", "workspace");
if (!fs.existsSync(WORKSPACE_DIR)) fs.mkdirSync(WORKSPACE_DIR, { recursive: true });

// Commands that are always refused, regardless of confirm flag.
const BLOCKED_PATTERNS = [
  /rm\s+-rf\s+\/(?!\S)/, // rm -rf /
  /\bmkfs\b/,
  /\bdd\s+if=/,
  /:\(\)\{.*\};:/, // fork bomb
  />\s*\/dev\/sd/,
  /\bshutdown\b|\breboot\b/,
];

function resolveInWorkspace(relPath) {
  const target = path.resolve(WORKSPACE_DIR, relPath || ".");
  if (!target.startsWith(WORKSPACE_DIR)) {
    throw new Error(`Path escapes workspace: ${relPath}`);
  }
  return target;
}

function readFile({ path: relPath }) {
  const target = resolveInWorkspace(relPath);
  if (!fs.existsSync(target)) return { error: `File not found: ${relPath}` };
  return { content: fs.readFileSync(target, "utf8") };
}

function writeFile({ path: relPath, content, confirm }) {
  if (!confirm) return { error: "write_file requires confirm: true" };
  const target = resolveInWorkspace(relPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content ?? "", "utf8");
  return { ok: true, path: relPath, bytes: Buffer.byteLength(content ?? "") };
}

function listDir({ path: relPath }) {
  const target = resolveInWorkspace(relPath || ".");
  if (!fs.existsSync(target)) return { error: `Directory not found: ${relPath}` };
  const entries = fs.readdirSync(target, { withFileTypes: true }).map((e) => ({
    name: e.name,
    type: e.isDirectory() ? "dir" : "file",
  }));
  return { entries };
}

function deleteFile({ path: relPath, confirm }) {
  if (!confirm) return { error: "delete_file requires confirm: true" };
  const target = resolveInWorkspace(relPath);
  if (!fs.existsSync(target)) return { error: `Not found: ${relPath}` };
  fs.rmSync(target, { recursive: true, force: true });
  return { ok: true, path: relPath };
}

function runCommand({ command, confirm }) {
  if (!confirm) return { error: "run_command requires confirm: true" };
  if (BLOCKED_PATTERNS.some((re) => re.test(command))) {
    return { error: "Command blocked for safety." };
  }
  try {
    const output = execSync(command, {
      cwd: WORKSPACE_DIR,
      timeout: 30000,
      maxBuffer: 5 * 1024 * 1024,
      encoding: "utf8",
    });
    return { ok: true, output };
  } catch (err) {
    return {
      error: err.message,
      stdout: err.stdout ? err.stdout.toString() : undefined,
      stderr: err.stderr ? err.stderr.toString() : undefined,
    };
  }
}

// Tool schemas Claude will see. Keep descriptions concrete — they double as
// the instructions Claude follows when deciding how to use each tool.
const TOOL_DEFINITIONS = [
  {
    name: "read_file",
    description: "Read a text file from the Taj workspace.",
    input_schema: {
      type: "object",
      properties: { path: { type: "string", description: "Path relative to the workspace root" } },
      required: ["path"],
    },
  },
  {
    name: "write_file",
    description: "Create or overwrite a text file in the Taj workspace. Requires confirm:true.",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path relative to the workspace root" },
        content: { type: "string", description: "Full file content to write" },
        confirm: { type: "boolean", description: "Must be true to actually write" },
      },
      required: ["path", "content", "confirm"],
    },
  },
  {
    name: "list_dir",
    description: "List files and folders inside a workspace directory.",
    input_schema: {
      type: "object",
      properties: { path: { type: "string", description: "Path relative to workspace root, default '.'" } },
    },
  },
  {
    name: "delete_file",
    description: "Delete a file or folder in the workspace. Requires confirm:true.",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string" },
        confirm: { type: "boolean" },
      },
      required: ["path", "confirm"],
    },
  },
  {
    name: "run_command",
    description:
      "Run a shell command inside the workspace directory (e.g. npm install, python script.py, git init). Requires confirm:true. Destructive/system-level commands are blocked.",
    input_schema: {
      type: "object",
      properties: {
        command: { type: "string" },
        confirm: { type: "boolean" },
      },
      required: ["command", "confirm"],
    },
  },
];

const TOOL_HANDLERS = {
  read_file: readFile,
  write_file: writeFile,
  list_dir: listDir,
  delete_file: deleteFile,
  run_command: runCommand,
};

module.exports = { TOOL_DEFINITIONS, TOOL_HANDLERS, WORKSPACE_DIR };
