const EmailDraft = require("../models/EmailDraft");
const { emailEnabled, sendCustomEmail, sendNotificationEmail } = require("./emailService");
const { formatKarachi } = require("./reminderService");
const journal = require("./journal");

const MAX_LATE_MS = 60 * 60 * 1000;
const STUCK_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const DAILY_LIMIT = 10;
const BATCH = 10;

let running = false;

async function tellOwner(subject, text) {
  if (!emailEnabled()) return;

  try {
    await sendNotificationEmail(subject, text);
  } catch (error) {
    console.error("[SCHEDULED EMAIL] Could not notify owner:", error.message);
  }
}

async function markFailed(draft, reason) {
  await EmailDraft.updateOne(
    { _id: draft._id },
    { $set: { status: "failed", error: reason.slice(0, 200) } }
  );

  journal.record("email", `Scheduled email to ${draft.to} failed`, {
    status: "failed",
    detail: `${draft.subject}: ${reason}`
  });

  await tellOwner(
    "ECHO could not send a scheduled email",
    `The email to ${draft.to} ("${draft.subject}"), planned for ${formatKarachi(draft.sendAt)} (Karachi), was not sent.\nReason: ${reason}`
  );
}

async function recoverInterrupted() {
  for (let i = 0; i < BATCH; i++) {
    const stuck = await EmailDraft.findOneAndUpdate(
      { status: "sending", updatedAt: { $lt: new Date(Date.now() - STUCK_MS) } },
      {
        $set: {
          status: "failed",
          error: "Interrupted while sending. It may or may not have been delivered."
        }
      },
      { new: true }
    );

    if (!stuck) break;

    journal.record("email", `Scheduled email to ${stuck.to} interrupted`, {
      status: "failed",
      detail: "The backend stopped mid-send. Check whether it was delivered."
    });

    await tellOwner(
      "ECHO scheduled email interrupted",
      `The backend stopped while sending the email to ${stuck.to} ("${stuck.subject}"). It may or may not have been delivered, so it was not retried.`
    );
  }
}

async function sendDueEmails() {
  if (running || !emailEnabled()) return;
  running = true;

  try {
    await recoverInterrupted();

    const handled = [];

    for (let i = 0; i < BATCH; i++) {
      const now = new Date();

      const draft = await EmailDraft.findOneAndUpdate(
        { status: "scheduled", sendAt: { $lte: now }, _id: { $nin: handled } },
        { $set: { status: "sending" }, $inc: { attempts: 1 } },
        { new: true, sort: { sendAt: 1 } }
      );

      if (!draft) break;

      handled.push(draft._id);

      if (now.getTime() - draft.sendAt.getTime() > MAX_LATE_MS) {
        await markFailed(draft, "It was more than an hour past its send time (the backend was probably off).");
        continue;
      }

      const sentToday = await EmailDraft.countDocuments({
        person: draft.person,
        status: "sent",
        sentAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
      });

      if (sentToday >= DAILY_LIMIT) {
        await markFailed(draft, `Daily email limit (${DAILY_LIMIT}) reached.`);
        continue;
      }

      try {
        await sendCustomEmail({ to: draft.to, subject: draft.subject, body: draft.body });

        await EmailDraft.updateOne(
          { _id: draft._id },
          { $set: { status: "sent", sentAt: new Date(), error: "" } }
        );

        console.log(`[SCHEDULED EMAIL] Sent to ${draft.to}`);
        journal.record("email", `Scheduled email sent to ${draft.to}`, { detail: draft.subject });
      } catch (error) {
        console.error(`[SCHEDULED EMAIL] Attempt ${draft.attempts}/${MAX_ATTEMPTS} failed:`, error.message);

        if (draft.attempts >= MAX_ATTEMPTS) {
          await markFailed(draft, `Sending failed: ${error.message}`);
        } else {
          await EmailDraft.updateOne(
            { _id: draft._id },
            { $set: { status: "scheduled", error: error.message.slice(0, 200) } }
          );
        }
      }
    }
  } finally {
    running = false;
  }
}

module.exports = { sendDueEmails };