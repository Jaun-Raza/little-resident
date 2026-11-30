
const express = require("express");
const Person = require("../models/Person");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const { asyncHandler, validString } = require("../utils/http");

const router = express.Router();

router.post("/", asyncHandler(async (req, res) => {
  const { title } = req.body;
  let { personId } = req.body;

  if (!personId) {
    const owner = await Person.findOne({ role: "owner" }).select("_id").lean();
    personId = owner ? owner._id.toString() : "";
  }

  if (!validString(personId, 100)) {
    return res.status(400).json({
      error: "personId is required."
    });
  }

  if (title !== undefined && !validString(title, 150)) {
    return res.status(400).json({
      error: "title must be a non-empty string of at most 150 characters."
    });
  }

  const person = await Person.findById(personId);

  if (!person) {
    return res.status(404).json({
      error: "Person not found."
    });
  }

  const conversation = await Conversation.create({
    person: person._id,
    title: title || "New conversation"
  });

  res.status(201).json({
    conversation
  });
}));

router.get("/", asyncHandler(async (req, res) => {
  let { personId } = req.query;

  if (!personId) {
    const owner = await Person.findOne({ role: "owner" }).select("_id").lean();
    personId = owner ? owner._id.toString() : "";
  }

  if (!validString(personId, 100)) {
    return res.status(400).json({
      error: "personId is required."
    });
  }

  const conversations = await Conversation.find({
    person: personId
  })
    .sort({ lastMessageAt: -1 })
    .lean();

  res.json({
    count: conversations.length,
    conversations
  });
}));

router.get("/:conversationId", asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(
    req.params.conversationId
  ).populate("person", "displayName role");

  if (!conversation) {
    return res.status(404).json({
      error: "Conversation not found."
    });
  }

  res.json({ conversation });
}));

router.patch("/:conversationId/close", asyncHandler(async (req, res) => {
  const conversation = await Conversation.findByIdAndUpdate(
    req.params.conversationId,
    { status: "closed" },
    { new: true, runValidators: true }
  );

  if (!conversation) {
    return res.status(404).json({
      error: "Conversation not found."
    });
  }

  res.json({ conversation });
}));

module.exports = router;
