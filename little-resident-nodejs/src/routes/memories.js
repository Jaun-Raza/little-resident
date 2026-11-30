
const express = require("express");
const Person = require("../models/Person");
const Memory = require("../models/Memory");
const { asyncHandler, validString } = require("../utils/http");


const router = express.Router();

router.post("/", asyncHandler(async (req, res) => {
  const {
    personId,
    type,
    content,
    source = "manual",
    confidence = 1,
    importance = 3
  } = req.body;

  if (!validString(personId, 100) || !validString(content, 1000)) {
    return res.status(400).json({
      error: "personId and content are required."
    });
  }

  const allowedTypes = ["fact", "preference", "experience", "note"];
  const allowedSources = ["owner", "conversation", "resident", "manual"];

  if (!allowedTypes.includes(type)) {
    return res.status(400).json({
      error: `type must be one of: ${allowedTypes.join(", ")}`
    });
  }

  if (!allowedSources.includes(source)) {
    return res.status(400).json({
      error: `source must be one of: ${allowedSources.join(", ")}`
    });
  }

  const numericConfidence = Number(confidence);
  const numericImportance = Number(importance);

  if (
    !Number.isFinite(numericConfidence) ||
    numericConfidence < 0 ||
    numericConfidence > 1
  ) {
    return res.status(400).json({
      error: "confidence must be between 0 and 1."
    });
  }

  if (
    !Number.isInteger(numericImportance) ||
    numericImportance < 1 ||
    numericImportance > 5
  ) {
    return res.status(400).json({
      error: "importance must be an integer between 1 and 5."
    });
  }

  const person = await Person.findById(personId);

  if (!person) {
    return res.status(404).json({
      error: "Person not found."
    });
  }

  const memory = await Memory.create({
    person: person._id,
    type,
    content: content.trim(),
    source,
    confidence: numericConfidence,
    importance: numericImportance
  });

  res.status(201).json({ memory });
}));

router.get("/", asyncHandler(async (req, res) => {
  const { personId } = req.query;

  if (!validString(personId, 100)) {
    return res.status(400).json({
      error: "personId is required."
    });
  }

  const limit = Math.min(Number(req.query.limit) || 50, 200);

  const memories = await Memory.find({ person: personId })
    .sort({ importance: -1, createdAt: -1 })
    .limit(limit)
    .lean();

  res.json({ count: memories.length, memories });
}));

router.delete("/:memoryId", asyncHandler(async (req, res) => {
  const memory = await Memory.findByIdAndDelete(req.params.memoryId);

  if (!memory) {
    return res.status(404).json({
      error: "Memory not found."
    });
  }

  res.json({
    deleted: true,
    memoryId: memory._id
  });
}));

module.exports = router;
