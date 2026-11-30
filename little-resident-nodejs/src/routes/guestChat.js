const express = require("express");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const { generateResponse } = require("../services/aiService");
const { extractMemories } = require("../services/automaticMemoryService");
const { registerInteraction } = require("../services/interactionService");
const { getDeviceStatus, describeDeviceStatus } = require("../services/deviceStatus");
const journal = require("../services/journal");
const { filterForExtraction } = require("../utils/memoryFilter");
const { asyncHandler, validString } = require("../utils/http");
const brain = require("../services/brain");

const router = express.Router();

async function getWorldState() {
  let status = { known: false, online: false };

  try {
    status = await getDeviceStatus();
  } catch (error) {
    console.error("[DEVICE STATUS ERROR]", error.message);
  }

  let state = "unknown";

  if (status.known) {
    state = status.online
      ? status.state
      : `offline (last known: ${status.lastKnownState})`;
  }

  return {
    localTime: new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" }),
    timezone: "Asia/Karachi",
    state,
    device: "ESP32",
    deviceOnline: status.online,
    deviceStatus: describeDeviceStatus(status)
  };
}

async function getConversation(person) {
  let conversation = await Conversation.findOne({
    person: person._id,
    status: "active"
  }).sort({ lastMessageAt: -1 });

  if (!conversation) {
    conversation = await Conversation.create({
      person: person._id,
      title: "New conversation",
      status: "active",
      lastMessageAt: new Date()
    });
  }

  return conversation;
}

async function extractGuestMemories(conversationId, personId) {
  const task = await journal.begin("memory", "Extracting memories (guest conversation)");

  try {
    const recent = await Message.find({
      conversation: conversationId,
      sender: { $in: ["user", "resident"] }
    })
      .sort({ createdAt: -1 })
      .limit(16)
      .lean();

    const messages = filterForExtraction(recent.reverse());

    if (messages.filter((m) => m.role === "user").length < 2) {
      await journal.finish(task, "completed", "Nothing worth extracting");
      return;
    }

    const memories = await extractMemories(messages, personId);
    await journal.finish(task, "completed", `Saved ${memories.length} memories`);
  } catch (error) {
    console.error("[MEMORY EXTRACTION ERROR]", error.message);
    await journal.finish(task, "failed", error.message);
  }
}

router.get("/me", asyncHandler(async (req, res) => {
  const status = await getDeviceStatus();

  res.json({
    name: req.guest.person.displayName,
    body: {
      known: status.known,
      online: status.online,
      state: status.online ? status.state : null
    }
  });
}));

router.get("/messages", asyncHandler(async (req, res) => {
  const conversation = await getConversation(req.guest.person);

  const messages = await Message.find({
    conversation: conversation._id,
    sender: { $in: ["user", "resident"] }
  })
    .sort({ createdAt: 1 })
    .limit(200)
    .lean();

  res.json({ messages });
}));

router.post("/messages", asyncHandler(async (req, res) => {
  const { content } = req.body;

  if (!validString(content, 1000)) {
    return res.status(400).json({ error: "Write a message (up to 1000 characters)." });
  }

  const bodyStatus = await getDeviceStatus();

  if (!bodyStatus.online) {
    return res.status(503).json({
      ok: false,
      offline: true,
      error: "ECHO can't hear you right now. Her body is offline."
    });
  }

  if (brain.isAsleep()) {
    return res.status(503).json({
      ok: false,
      asleep: true,
      error: "ECHO is sleeping (daily limit reached). Try again later."
    });
  }

  const person = req.guest.person;
  const conversation = await getConversation(person);

  const userMessage = await Message.create({
    conversation: conversation._id,
    sender: "user",
    content: content.trim()
  });

  const userMessageCount = await Message.countDocuments({
    conversation: conversation._id,
    sender: "user"
  });

  conversation.lastMessageAt = new Date();

  if (conversation.title === "New conversation") {
    conversation.title = content.trim().slice(0, 60);
  }

  await conversation.save();

  try {
    await registerInteraction(person._id, {
      description: "Sent a message to Little Resident",
      channel: "conversation"
    });
  } catch (error) {
    console.error("[INTERACTION ERROR]", error.message);
  }

  const history = await Message.find({
    conversation: conversation._id,
    sender: { $in: ["user", "resident"] }
  })
    .sort({ createdAt: -1 })
    .limit(12)
    .lean();

  const messages = history.reverse().map((m) => ({
    role: m.sender === "user" ? "user" : "assistant",
    content: m.content
  }));

  let aiResult;

  try {
    aiResult = await generateResponse(
      messages,
      await getWorldState(),
      person._id.toString()
    );
  } catch (error) {
    if (error.asleep || brain.isAsleep()) {
      return res.status(503).json({
        ok: false,
        asleep: true,
        error: "ECHO is sleeping (daily limit reached). Try again later."
      });
    }

    journal.record("ai", "Guest reply failed", { status: "failed", detail: error.message });
    return res.status(502).json({ error: "ECHO could not answer right now." });
  }

  const reply = aiResult.response?.content;

  if (!reply || !reply.trim()) {
    return res.status(502).json({ error: "ECHO returned an empty answer." });
  }

  const residentMessage = await Message.create({
    conversation: conversation._id,
    sender: "resident",
    content: reply.trim()
  });

  if (userMessageCount % 4 === 0) {
    setImmediate(() => extractGuestMemories(conversation._id, person._id));
  }

  res.status(201).json({ userMessage, residentMessage });
}));

module.exports = router;