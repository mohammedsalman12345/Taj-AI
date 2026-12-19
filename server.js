require("dotenv").config();
const express = require("express");
const path = require("path");
const { TajAgent } = require("./agent");

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  console.error("Missing ANTHROPIC_API_KEY. Copy .env.example to .env and add your key.");
  process.exit(1);
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

// One agent per browser session id (simple in-memory map — fine for local/single-user use).
const sessions = new Map();

function getAgent(sessionId) {
  if (!sessions.has(sessionId)) sessions.set(sessionId, new TajAgent(apiKey));
  return sessions.get(sessionId);
}

app.post("/api/chat", async (req, res) => {
  const { message, sessionId = "default" } = req.body;
  if (!message) return res.status(400).json({ error: "message is required" });

  const agent = getAgent(sessionId);
  const events = [];

  try {
    const finalText = await agent.chat(message, (event) => events.push(event));
    res.json({ reply: finalText, events });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Taj web UI running at http://localhost:${PORT}`);
});
