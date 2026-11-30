const groq = require("../config/groq");
const Memory = require("../models/Memory");
const Person = require("../models/Person");
const brain = require("./brain");

const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
const ALLOWED_TYPES = ["fact", "preference", "experience", "note"];

const SYSTEM_PROMPT = `
You extract long-term memories about the USER from a chat.

Save ONLY lasting information the USER stated about themselves:
facts (where they live, study, work, what they build), preferences
(tools, habits, likes, dislikes) and notable experiences.

Do NOT save:
- requests or commands (reminders, emails, "send this", "yes")
- anything only the assistant said, drafted or offered
- things that were drafted or planned but not confirmed as done
- questions, small talk, moods of the moment, one-off plans
- guesses, sensitive data (passwords, IDs, finances, health)

Write each memory as one short third-person sentence starting with
"The user". Return at most 3. If nothing qualifies, return an empty list.

Return ONLY this JSON, nothing else:
{"memories":[{"type":"fact","content":"The user lives in Liaqatabad.","confidence":0.9,"importance":3}]}

type is fact, preference, experience or note. confidence is 0 to 1.
importance is an integer 1 to 5.
`;

function normalize(text) {
  return String(text)
    .toLowerCase()
    .replace(/^the user\s+/, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function similar(a, b) {
  const x = normalize(a);
  const y = normalize(b);

  if (!x || !y) return false;
  if (x === y || x.includes(y) || y.includes(x)) return true;

  const setA = new Set(x.split(" "));
  const setB = new Set(y.split(" "));
  let shared = 0;

  for (const word of setA) if (setB.has(word)) shared++;

  return shared / Math.min(setA.size, setB.size) >= 0.8;
}

function parseMemories(text) {
  if (!text || !text.trim()) return [];

  const cleaned = text.replace(/```json|```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end <= start) return [];

  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return Array.isArray(parsed.memories) ? parsed.memories : [];
  } catch {
    return [];
  }
}

async function ask(conversation, strictJson) {
  const request = {
    model: MODEL,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: JSON.stringify(conversation) }
    ],
    temperature: 0.2,
    max_completion_tokens: 600
  };

  if (strictJson) request.response_format = { type: "json_object" };

  const completion = await groq.chat.completions.create(request);
  return completion.choices[0]?.message?.content || "";
}

async function requestMemories(conversation) {
  const attempts = [true, false];

  for (const strict of attempts) {
    try {
      const text = await ask(conversation, strict);
      const items = parseMemories(text);
      if (items.length || text.trim()) return items;
    } catch (error) {
            if (error.status === 429) {
        brain.noteRateLimit(error);
        throw error;
      }
      console.warn(`[MEMORY] Extraction attempt failed (strict=${strict}): ${error.message?.slice(0, 100)}`);
    }
  }

  return [];
}

async function extractMemories(messages, personId) {
    if (brain.isAsleep()) return [];
  const person = await Person.findById(personId);

  if (!person) {
    throw new Error("Person not found.");
  }

  const conversation = messages
    .filter((m) => ["user", "assistant"].includes(m.role))
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, 600) }));

  if (!conversation.some((m) => m.role === "user")) return [];

  const items = await requestMemories(conversation);

  if (!items.length) return [];

  const existing = await Memory.find({ person: person._id })
    .sort({ createdAt: -1 })
    .limit(100)
    .select("content")
    .lean();

  const known = existing.map((m) => m.content);
  const saved = [];

  for (const item of items.slice(0, 3)) {
    if (!ALLOWED_TYPES.includes(item?.type) || typeof item.content !== "string") continue;

    const content = item.content.trim();

    if (!content || content.length > 300) continue;

    const confidence = Number(item.confidence);
    const importance = Number(item.importance);

    if (
      !Number.isFinite(confidence) || confidence < 0 || confidence > 1 ||
      !Number.isInteger(importance) || importance < 1 || importance > 5
    ) {
      continue;
    }

    if (known.some((text) => similar(text, content))) continue;

    const memory = await Memory.create({
      person: person._id,
      type: item.type,
      content,
      source: "conversation",
      confidence,
      importance
    });

    known.push(content);
    saved.push(memory);
  }

  return saved;
}

module.exports = { extractMemories };