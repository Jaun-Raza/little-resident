
const Person = require("../models/Person");
const Event = require("../models/Event");

const registerInteraction = async (personId, details = {}) => {
  const person = await Person.findById(personId);

  if (!person) {
    const error = new Error("Person not found");
    error.statusCode = 404;
    throw error;
  }

  const now = new Date();

  person.lastSeenAt = now;
  person.interactionCount += 1;

  if (person.role === "owner") {
    person.familiarity = 100;
  } else {
    person.familiarity = Math.min(
      99,
      person.familiarity + 0.5
    );
  }

  await person.save();

  const event = await Event.create({
    person: person._id,
    type: "interaction",
    description:
      details.description || "Interacted with the Resident",
    metadata: {
      channel: details.channel || "unknown"
    },
    occurredAt: now
  });

  return {
    person: {
      id: person._id,
      name: person.displayName,
      role: person.role,
      familiarity: person.familiarity,
      interactionCount: person.interactionCount,
      lastSeenAt: person.lastSeenAt
    },
    event
  };
};

module.exports = { registerInteraction };
