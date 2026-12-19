const Anthropic = require("@anthropic-ai/sdk");
const { TOOL_DEFINITIONS, TOOL_HANDLERS } = require("./tools");

const MODEL = process.env.TAJ_MODEL || "claude-sonnet-4-6";

const SYSTEM_PROMPT = `You are Taj, a hands-on AI assistant. You don't just talk — you do the work:
create files, scaffold whole projects, write and run scripts, organize directories.

Rules you follow:
- Use your tools whenever a task calls for an actual file, folder, or command — don't just describe what you would do.
- Before any write_file, delete_file, or run_command call, briefly tell the user what you're about to do, then call the tool with confirm:true.
- Prefer small, verifiable steps: write a file, then run it, then report the result.
- If a command fails, read the error and try to fix it yourself before asking the user.
- Keep explanations short and practical. You are a builder, not a lecturer.`;

class TajAgent {
  constructor(apiKey) {
    this.client = new Anthropic({ apiKey });
    this.history = []; // full message history for this session
  }

  async chat(userMessage, onEvent = () => {}) {
    this.history.push({ role: "user", content: userMessage });

    // Loop: call Claude, execute any tool calls, feed results back, repeat
    // until Claude responds with plain text and no more tool_use blocks.
    for (let turn = 0; turn < 12; turn++) {
      const response = await this.client.messages.create({
        model: MODEL,
        max_tokens: 4096,
        system: SYSTEM_PROMPT,
        tools: TOOL_DEFINITIONS,
        messages: this.history,
      });

      const toolUses = response.content.filter((b) => b.type === "tool_use");
      const textBlocks = response.content.filter((b) => b.type === "text");

      textBlocks.forEach((b) => onEvent({ type: "text", text: b.text }));

      this.history.push({ role: "assistant", content: response.content });

      if (toolUses.length === 0) {
        return textBlocks.map((b) => b.text).join("\n");
      }

      const toolResults = [];
      for (const toolUse of toolUses) {
        onEvent({ type: "tool_call", name: toolUse.name, input: toolUse.input });
        const handler = TOOL_HANDLERS[toolUse.name];
        let result;
        try {
          result = handler ? handler(toolUse.input) : { error: `Unknown tool: ${toolUse.name}` };
        } catch (err) {
          result = { error: err.message };
        }
        onEvent({ type: "tool_result", name: toolUse.name, result });
        toolResults.push({
          type: "tool_result",
          tool_use_id: toolUse.id,
          content: JSON.stringify(result),
        });
      }

      this.history.push({ role: "user", content: toolResults });
    }

    return "Taj stopped after too many tool steps — try breaking the task into smaller requests.";
  }
}

module.exports = { TajAgent };
