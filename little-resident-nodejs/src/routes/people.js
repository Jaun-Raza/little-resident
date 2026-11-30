const express = require("express");
const Person = require("../models/Person");
const Memory = require("../models/Memory");
const Event = require("../models/Event");
const { asyncHandler, validString } = require("../utils/http");

const router = express.Router();

router.get("/", asyncHandler(async (req, res) => {
  const people = await Person.find().sort({ role: 1, lastSeenAt: -1 }).lean();
  res.json({ people });
}));

router.post("/guests", asyncHandler(async (req, res) => {
  const { externalId, displayName, notes = "" } = req.body;

  if (!validString(externalId, 80) || !validString(displayName, 80)) {
    return res.status(400).json({ error: "externalId and displayName are required (max 80 characters)." });
  }

  const person = await Person.create({
    externalId: externalId.trim(),
    displayName: displayName.trim(),
    role: "guest",
    notes: typeof notes === "string" ? notes.slice(0, 1000) : ""
  });

  await Event.create({
    person: person._id,
    type: "introduction",
    description: `${person.displayName} was introduced to the resident.`
  });

  res.status(201).json({ person });
}));

router.get("/:personId", asyncHandler(async (req, res) => {
  const person = await Person.findById(req.params.personId).lean();
  if (!person) return res.status(404).json({ error: "Person not found." });
  res.json({ person });
}));

router.patch("/:personId", asyncHandler(async (req, res) => {
  const updates = {};
  if (req.body.displayName !== undefined) {
    if (!validString(req.body.displayName, 80)) {
      return res.status(400).json({ error: "displayName must be 1–80 characters." });
    }
    updates.displayName = req.body.displayName.trim();
  }
  if (req.body.notes !== undefined) {
    if (typeof req.body.notes !== "string" || req.body.notes.length > 1000) {
      return res.status(400).json({ error: "notes must be a string up to 1000 characters." });
    }
    updates.notes = req.body.notes;
  }

  const person = await Person.findByIdAndUpdate(req.params.personId, updates, {
    new: true,
    runValidators: true
  });

  if (!person) return res.status(404).json({ error: "Person not found." });
  res.json({ person });
}));

router.get("/:personId/memories", asyncHandler(async (req, res) => {
  const person = await Person.findById(req.params.personId);
  if (!person) return res.status(404).json({ error: "Person not found." });

  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const memories = await Memory.find({ person: person._id })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  res.json({ person: { id: person._id, displayName: person.displayName }, memories });
}));

module.exports = router;
