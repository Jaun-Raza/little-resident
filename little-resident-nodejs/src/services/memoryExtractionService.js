
const Person = require("../models/Person");
const Memory = require("../models/Memory");

const extractMemories = async (personId, memories) => {
    if (!Array.isArray(memories) || memories.length === 0) {
        const error = new Error("At least one memory is required");
        error.statusCode = 400;
        throw error;
    }

    if (memories.length > 20) {
        const error = new Error("Maximum 20 memories per request");
        error.statusCode = 400;
        throw error;
    }

    const person = await Person.findById(personId);

    if (!person) {
        const error = new Error("Person not found");
        error.statusCode = 404;
        throw error;
    }

    const allowedTypes = ["fact", "preference", "experience", "note"];

    const preparedMemories = memories.map((memory) => {
        if (!allowedTypes.includes(memory.type)) {
            const error = new Error(`Invalid memory type: ${memory.type}`);
            error.statusCode = 400;
            throw error;
        }

        if (
            typeof memory.content !== "string" ||
            !memory.content.trim() ||
            memory.content.trim().length > 1000
        ) {
            const error = new Error("Memory content must be 1-1000 characters");
            error.statusCode = 400;
            throw error;
        }

        return {
            person: person._id,
            type: memory.type,
            content: memory.content.trim(),
            source: "conversation",
            confidence: Math.min(
                1,
                Math.max(0, Number(memory.confidence ?? 0.8))
            ),
            importance: Math.min(
                5,
                Math.max(1, Number(memory.importance ?? 3))
            )
        };
    });

    const existingMemories = await Memory.find({
        person: person._id
    }).select("type content");

    const existingSet = new Set(
        existingMemories.map(
            (memory) =>
                `${memory.type}:${memory.content.trim().toLowerCase()}`
        )
    );

    const newMemories = preparedMemories.filter((memory) => {
        const key = `${memory.type}:${memory.content.toLowerCase()}`;

        if (existingSet.has(key)) {
            return false;
        }

        existingSet.add(key);
        return true;
    });

    if (newMemories.length === 0) {
        return {
            saved: [],
            skipped: preparedMemories.length,
            message: "All memories already exist"
        };
    }

    const saved = await Memory.insertMany(newMemories);

    return {
        saved,
        skipped: preparedMemories.length - saved.length,
        message: "Memories processed successfully"
    };
};

module.exports = { extractMemories };
