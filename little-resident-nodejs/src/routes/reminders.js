const express = require("express");
const Person = require("../models/Person");
const Reminder = require("../models/Reminder");
const { formatKarachi } = require("../services/reminderService");
const { asyncHandler, validString } = require("../utils/http");
const { emailEnabled, sendTestEmail } = require("../services/emailService");

const router = express.Router();

function present(r) {
  return {
    id: r._id,
    text: r.text,
    dueAt: r.dueAt,
    dueLocal: formatKarachi(r.dueAt),
    recurrence: r.recurrence,
    status: r.status,
    firedAt: r.firedAt,
    acknowledged: Boolean(r.acknowledgedAt)
  };
}

router.get("/", asyncHandler(async (req, res) => {
  const [upcoming, recent] = await Promise.all([
    Reminder.find({ status: "pending" }).sort({ dueAt: 1 }).limit(30).lean(),
    Reminder.find({ status: "fired" }).sort({ firedAt: -1 }).limit(10).lean()
  ]);

  res.json({ upcoming: upcoming.map(present), recent: recent.map(present) });
}));

router.post("/", asyncHandler(async (req, res) => {
  const { text, dueAt, recurrence = "none" } = req.body;

  if (!validString(text, 200)) {
    return res.status(400).json({ error: "Reminder text (up to 200 characters) is required." });
  }

  if (!["none", "daily", "weekly"].includes(recurrence)) {
    return res.status(400).json({ error: "recurrence must be none, daily or weekly." });
  }

  const due = new Date(dueAt);

  if (Number.isNaN(due.getTime()) || due.getTime() < Date.now() - 60 * 1000) {
    return res.status(400).json({ error: "Pick a time in the future." });
  }

  const owner = await Person.findOne({ role: "owner" }).select("_id");

  if (!owner) {
    return res.status(404).json({ error: "Owner profile not found." });
  }

  const pending = await Reminder.countDocuments({ person: owner._id, status: "pending" });

  if (pending >= 50) {
    return res.status(400).json({ error: "Too many pending reminders (limit 50)." });
  }

  const reminder = await Reminder.create({
    person: owner._id,
    text: text.trim(),
    dueAt: due,
    recurrence,
    createdBy: "dashboard"
  });

  res.status(201).json({ reminder: present(reminder) });
}));

router.post("/test-email", asyncHandler(async (req, res) => {
  if (!emailEnabled()) {
    return res.status(400).json({
      error: "Email is off. Set EMAIL_REMINDERS=true, SMTP_USER and SMTP_APP_PASSWORD in .env."
    });
  }

  try {
    await sendTestEmail();
    res.json({ sent: true });
  } catch (error) {
    console.error("[EMAIL TEST ERROR]", error.message);
    res.status(502).json({ error: `Could not send: ${error.message}` });
  }
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const reminder = await Reminder.findOneAndUpdate(
    { _id: req.params.id, status: "pending" },
    { $set: { status: "cancelled" } },
    { new: true }
  );

  if (!reminder) {
    return res.status(404).json({ error: "Pending reminder not found." });
  }

  res.json({ cancelled: true });
}));

router.post("/:id/ack", asyncHandler(async (req, res) => {
  const reminder = await Reminder.findOneAndUpdate(
    { _id: req.params.id, status: "fired", acknowledgedAt: null },
    { $set: { acknowledgedAt: new Date() } },
    { new: true }
  );

  res.json({ acknowledged: Boolean(reminder) });
}));

module.exports = router;