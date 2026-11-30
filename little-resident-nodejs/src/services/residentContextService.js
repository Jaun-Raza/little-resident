
const Person = require("../models/Person");
const Memory = require("../models/Memory");
const Event = require("../models/Event");

async function getResidentContext(personId) {
  const person = await Person.findById(personId).lean();

  if (!person) {
    throw new Error("Person not found.");
  }

  // Only retrieve memories belonging to this person.
  const memories = await Memory.find({
    person: person._id
  })
    .sort({ importance: -1, createdAt: -1 })
    .limit(15)
    .lean();

  // Only retrieve events belonging to this person.
  const events = await Event.find({
    person: person._id
  })
    .sort({ occurredAt: -1 })
    .limit(5)
    .lean();

  return {
    person: {
      name: person.displayName,
      role: person.role,
      familiarity: person.familiarity,
      interactionCount: person.interactionCount
    },

    memories: memories.map(memory => ({
      type: memory.type,
      content: memory.content,
      confidence: memory.confidence,
      importance: memory.importance,
      rememberedAt: memory.createdAt
    })),

    recentEvents: events.map(event => ({
      type: event.type,
      description: event.description,
      occurredAt: event.occurredAt
    }))
  };
}

module.exports = {
  getResidentContext
};
