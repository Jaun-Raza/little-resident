
const Person = require("../models/Person");
const Memory = require("../models/Memory");
const Event = require("../models/Event");

const buildPersonContext = async (personId, options = {}) => {
  const memoryLimit = Math.min(
    Math.max(Number(options.memoryLimit) || 30, 1),
    100
  );

  const eventLimit = Math.min(
    Math.max(Number(options.eventLimit) || 10, 1),
    50
  );

  const person = await Person.findById(personId).lean();

  if (!person) {
    const error = new Error("Person not found");
    error.statusCode = 404;
    throw error;
  }

  const [memories, events] = await Promise.all([
    Memory.find({ person: person._id })
      .sort({ importance: -1, occurredAt: -1 })
      .limit(memoryLimit)
      .lean(),

    Event.find({ person: person._id })
      .sort({ occurredAt: -1 })
      .limit(eventLimit)
      .lean()
  ]);

  return {
    identity: {
      id: person._id,
      externalId: person.externalId,
      name: person.displayName,
      role: person.role
    },
    profile: {
      familiarity: person.familiarity,
      interactionCount: person.interactionCount,
      firstSeenAt: person.firstSeenAt,
      lastSeenAt: person.lastSeenAt,
      notes: person.notes
    },
    memories: memories.map((memory) => ({
      id: memory._id,
      type: memory.type,
      content: memory.content,
      confidence: memory.confidence,
      importance: memory.importance,
      occurredAt: memory.occurredAt
    })),
    recentEvents: events.map((event) => ({
      type: event.type,
      description: event.description,
      occurredAt: event.occurredAt
    }))
  };
};

module.exports = { buildPersonContext };
