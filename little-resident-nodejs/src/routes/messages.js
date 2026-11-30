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
const { enqueueChat } = require("../services/queueService");
const { canAnswerWithoutModel } = require("../services/aiService");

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
    localTime: new Date().toLocaleString("en-PK", {
      timeZone: "Asia/Karachi"
    }),
    timezone: "Asia/Karachi",
    state,
    device: "ESP32",
    deviceOnline: status.online,
    deviceStatus: describeDeviceStatus(status)
  };
}

async function extractConversationMemories(conversationId, personId) {
  const task = await journal.begin("memory", "Extracting memories from conversation");

  try {
    const recentMessages = await Message.find({
      conversation: conversationId,
      sender: { $in: ["user", "resident"] }
    })
      .sort({ createdAt: -1 })
      .limit(16)
      .lean();

    const messages = filterForExtraction(recentMessages.reverse());

    if (messages.filter((m) => m.role === "user").length < 2) {
      await journal.finish(task, "completed", "Nothing worth extracting");
      return;
    }

    const memories = await extractMemories(messages, personId);

    console.log(`[MEMORY] Saved ${memories.length} memories for ${personId}`);
    await journal.finish(task, "completed", `Saved ${memories.length} memories`);
  } catch (error) {
    console.error("[MEMORY EXTRACTION ERROR]", error.message);
    await journal.finish(task, "failed", error.message);
  }
}

router.post("/:conversationId", asyncHandler(async (req, res) => {
  const { content } = req.body;

  if (!validString(content, 5000)) {
    return res.status(400).json({
      error: "Message content is required."
    });
  }

  const conversation = await Conversation.findById(
    req.params.conversationId
  );

  if (!conversation) {
    return res.status(404).json({
      error: "Conversation not found."
    });
  }

  if (conversation.status !== "active") {
    return res.status(400).json({
      error: "This conversation is closed."
    });
  }

  const bodyStatus = await getDeviceStatus();

  if (!bodyStatus.online) {
    return res.status(503).json({
      ok: false,
      offline: true,
      error: "ECHO can't hear you. Her body is offline."
    });
  }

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

    if (brain.isAsleep() && !(await canAnswerWithoutModel(content.trim(), conversation.person))) {
    await enqueueChat(conversation, userMessage);
    return res.status(202).json({
      ok: true,
      queued: true,
      userMessage,
      resumeAt: brain.status().resumeAt
    });
  }

  try {
    await registerInteraction(conversation.person, {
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

  const messages = history.reverse().map(message => ({
    role: message.sender === "user" ? "user" : "assistant",
    content: message.content
  }));

  let aiResult;

  try {
    aiResult = await generateResponse(
      messages,
      await getWorldState(),
      conversation.person.toString()
    );
  } catch (error) {
    console.error("[AI ERROR]", error.message);
    journal.record("ai", "Reply failed", { status: "failed", detail: error.message });
        if (brain.isAsleep()) {
      await enqueueChat(conversation, userMessage);
      return res.status(202).json({
        ok: true,
        queued: true,
        userMessage,
        resumeAt: brain.status().resumeAt
      });
    }
    return res.status(502).json({
      ok: false,
      error: "Little Resident could not generate a response.",
      userMessage
    });
  }

  const responseContent = aiResult.response?.content;

  if (!responseContent || !responseContent.trim()) {
    return res.status(502).json({
      ok: false,
      error: "Little Resident returned an empty response.",
      userMessage
    });
  }

  const residentMessage = await Message.create({
    conversation: conversation._id,
    sender: "resident",
    content: responseContent.trim()
  });

  conversation.lastMessageAt = new Date();
  await conversation.save();

  if (userMessageCount % 4 === 0) {
    setImmediate(() => {
      extractConversationMemories(
        conversation._id,
        conversation.person
      );
    });
  }

  res.status(201).json({
    ok: true,
    userMessage,
    residentMessage,
    memoryExtractionScheduled: userMessageCount % 4 === 0
  });
}));

router.get("/:conversationId", asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(
    req.params.conversationId
  );

  if (!conversation) {
    return res.status(404).json({
      error: "Conversation not found."
    });
  }

  const messages = await Message.find({
    conversation: conversation._id
  })
    .sort({ createdAt: 1 })
    .lean();

  res.json({
    count: messages.length,
    messages
  });
}));

module.exports = router;