const Person = require("../models/Person");
const Memory = require("../models/Memory");

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const searchPersonMemories = async (personId, options = {}) => {
  const query = String(options.query || "").trim();

  if (query.length < 2) {
    const error = new Error("Search query must be at least 2 characters");
    error.statusCode = 400;
    throw error;
  }

  const person = await Person.findById(personId).lean();

  if (!person) {
    const error = new Error("Person not found");
    error.statusCode = 404;
    throw error;
  }

  const allowedTypes = ["fact", "preference", "experience", "note"];
  const filter = {
    personId: person._id,
    content: { $regex: escapeRegex(query), $options: "i" }
  };

  if (options.type) {
    if (!allowedTypes.includes(options.type)) {
      const error = new Error("Invalid memory type");
      error.statusCode = 400;
      throw error;
    }

    filter.type = options.type;
  }

  const limit = Math.min(
    Math.max(Number(options.limit) || 10, 1),
    50
  );

  const memories = await Memory.find(filter)
    .sort({ importance: -1, occurredAt: -1 })
    .limit(limit)
    .lean();

  return {
    person: {
      id: person._id,
      name: person.displayName,
      role: person.role
    },
    query,
    total: memories.length,
    memories: memories.map((memory) => ({
      id: memory._id,
      type: memory.type,
      content: memory.content,
      confidence: memory.confidence,
      importance: memory.importance,
      occurredAt: memory.occurredAt
    }))
  };
};

module.exports = {
  searchPersonMemories
};