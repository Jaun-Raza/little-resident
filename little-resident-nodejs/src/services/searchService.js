
const Memory = require("../models/Memory");

const searchPersonMemories = async (personId, query, options = {}) => {
  if (!query || !query.trim()) {
    const error = new Error("Search query is required");
    error.statusCode = 400;
    throw error;
  }

  const limit = Math.min(
    Math.max(Number(options.limit) || 10, 1),
    50
  );

  const memories = await Memory.find({
    person: personId,
    $text: { $search: query.trim() }
  })
    .select({
      score: { $meta: "textScore" }
    })
    .sort({
      score: { $meta: "textScore" },
      importance: -1,
      occurredAt: -1
    })
    .limit(limit)
    .lean();

  return memories.map((memory) => ({
    id: memory._id,
    type: memory.type,
    content: memory.content,
    confidence: memory.confidence,
    importance: memory.importance,
    occurredAt: memory.occurredAt,
    relevance: memory.score
  }));
};

module.exports = { searchPersonMemories };
