const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const QueuedTask = require("../models/QueuedTask");
const brain = require("./brain");
const journal = require("./journal");
const { generateResponse } = require("./aiService");
const { getWorldState } = require("./worldState");
const { sendDueEmails } = require("./emailScheduler");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

let running = false;

async function enqueueChat(conversation, userMessage) {
  await QueuedTask.create({
    person: conversation.person,
    conversation: conversation._id,
    content: userMessage.content
  });

  journal.record("ai", "Message queued while asleep", { detail: userMessage.content.slice(0, 80) });
}

async function processQueue() {
  if (running || brain.isAsleep()) return;
  running = true;

  try {
    await QueuedTask.updateMany(
      { status: "pending", createdAt: { $lt: new Date(Date.now() - MAX_AGE_MS) } },
      { $set: { status: "failed", note: "Expired after 24 hours" } }
    );

    const conversations = await QueuedTask.distinct("conversation", { status: "pending" });

    for (const id of conversations) {
      if (brain.isAsleep()) break;

      const conversation = await Conversation.findById(id);
      const tasks = await QueuedTask.find({ conversation: id, status: "pending" });

      if (!conversation || !tasks.length) continue;

      const history = await Message.find({
        conversation: id,
        sender: { $in: ["user", "resident"] }
      })
        .sort({ createdAt: -1 })
        .limit(6)
        .lean();

      const messages = history.reverse().map((m) => ({
        role: m.sender === "user" ? "user" : "assistant",
        content: m.content
      }));

      try {
        const result = await generateResponse(
          messages,
          await getWorldState(),
          conversation.person.toString()
        );

        const reply = result.response?.content?.trim();
        if (!reply) throw new Error("Empty reply");

        await Message.create({ conversation: id, sender: "resident", content: reply });
        conversation.lastMessageAt = new Date();
        await conversation.save();

        await QueuedTask.updateMany(
          { conversation: id, status: "pending" },
          { $set: { status: "done" } }
        );

        journal.record("ai", `Answered ${tasks.length} queued message(s)`);
      } catch (error) {
        if (brain.isAsleep()) break;

        console.error("[QUEUE ERROR]", error.message);

        for (const task of tasks) {
          task.attempts += 1;
          task.note = error.message.slice(0, 150);
          if (task.attempts >= 3) task.status = "failed";
          await task.save();
        }
      }

      await sleep(15000);
    }
  } finally {
    running = false;
  }
}

function startBrainScheduler() {
  brain.load().catch((e) => console.error("[BRAIN ERROR]", e.message));

    const emailTick = async () => {
    try {
      await sendDueEmails();
    } catch (error) {
      console.error("[EMAIL SCHEDULER ERROR]", error.message);
    }
  };

  emailTick();

  const timer = setInterval(async () => {
    emailTick();

    try {
      await brain.checkWake();
      await processQueue();
    } catch (error) {
      console.error("[BRAIN TICK ERROR]", error.message);
    }
  }, 30 * 1000);

  timer.unref?.();
  console.log("[BRAIN] Scheduler started.");
}

module.exports = { enqueueChat, processQueue, startBrainScheduler };