#!/usr/bin/env node
require("dotenv").config();
const readline = require("readline");
const { TajAgent } = require("./agent");
const { WORKSPACE_DIR } = require("./tools");

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  console.error("Missing ANTHROPIC_API_KEY. Copy .env.example to .env and add your key.");
  process.exit(1);
}

const agent = new TajAgent(apiKey);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

console.log("Taj is online. Workspace:", WORKSPACE_DIR);
console.log("Type a request, or 'exit' to quit.\n");

function prompt() {
  rl.question("you> ", async (line) => {
    const input = line.trim();
    if (input === "exit" || input === "quit") {
      rl.close();
      return;
    }
    if (!input) return prompt();

    try {
      await agent.chat(input, (event) => {
        if (event.type === "text") {
          console.log(`\ntaj> ${event.text}`);
        } else if (event.type === "tool_call") {
          console.log(`   [taj is running: ${event.name}(${JSON.stringify(event.input)})]`);
        } else if (event.type === "tool_result") {
          const preview = JSON.stringify(event.result).slice(0, 300);
          console.log(`   [result: ${preview}]`);
        }
      });
    } catch (err) {
      console.error("Error:", err.message);
    }

    console.log("");
    prompt();
  });
}

prompt();
