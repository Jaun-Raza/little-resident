const { emailEnabled, sendReminderEmail } = require("./emailService"); const Reminder = require("../models/Reminder");
const journal = require("./journal");

const STEP_MS = {
    daily: 24 * 60 * 60 * 1000,
    weekly: 7 * 24 * 60 * 60 * 1000
};

function formatKarachi(date) {
    return new Intl.DateTimeFormat("en-PK", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Karachi"
    }).format(new Date(date));
}

function parseKarachiLocal(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
        return null;
    }

    const date = new Date(`${value}:00+05:00`);
    return Number.isNaN(date.getTime()) ? null : date;
}

async function getPendingReminders(personId, limit = 10) {
    const items = await Reminder.find({ person: personId, status: "pending" })
        .sort({ dueAt: 1 })
        .limit(limit)
        .lean();

    return items.map((r) => ({
        id: r._id.toString(),
        text: r.text,
        dueAt: formatKarachi(r.dueAt),
        repeats: r.recurrence
    }));
}

let running = false;

async function checkDueReminders() {
    if (running) return;
    running = true;

    try {
        for (let i = 0; i < 50; i++) {
            const now = new Date();

            const fired = await Reminder.findOneAndUpdate(
                { status: "pending", dueAt: { $lte: now } },
                {
                    $set: {
                        status: "fired",
                        firedAt: now,
                        emailPending: emailEnabled()
                    }
                },
                { new: true, sort: { dueAt: 1 } }
            );

            if (!fired) break;

            console.log(`[REMINDER] Due: "${fired.text}"`);

                  journal.record("reminder", `Reminder fired: ${fired.text}`, {
        detail: fired.recurrence !== "none" ? `Repeats ${fired.recurrence}` : ""
      });

            if (fired.recurrence !== "none") {
                const step = STEP_MS[fired.recurrence];
                let next = new Date(fired.dueAt.getTime() + step);

                while (next <= now) {
                    next = new Date(next.getTime() + step);
                }

                await Reminder.create({
                    person: fired.person,
                    text: fired.text,
                    dueAt: next,
                    recurrence: fired.recurrence,
                    createdBy: fired.createdBy
                });
            }
        }
    } catch (error) {
        console.error("[REMINDER ERROR]", error.message);
    } finally {
        running = false;
    }
}

let sendingEmails = false;

async function sendPendingEmails() {
  if (sendingEmails || !emailEnabled()) return;
  sendingEmails = true;

  try {
    for (let i = 0; i < 10; i++) {
      const reminder = await Reminder.findOneAndUpdate(
        { emailPending: true, emailAttempts: { $lt: 3 } },
        { $inc: { emailAttempts: 1 } },
        { new: true, sort: { dueAt: 1 } }
      );

      if (!reminder) break;

      try {
        await sendReminderEmail(reminder, formatKarachi(reminder.dueAt));
        await Reminder.updateOne(
          { _id: reminder._id },
          { $set: { emailPending: false, emailSentAt: new Date() } }
        );
        console.log(`[EMAIL] Sent reminder: "${reminder.text}"`);
                journal.record("email", "Reminder email sent", { detail: reminder.text });
      } catch (error) {
        console.error(
          `[EMAIL ERROR] attempt ${reminder.emailAttempts}/3:`,
          error.message
        );

        if (reminder.emailAttempts >= 3) {

                    journal.record("email", "Reminder email failed", {
            status: "failed",
            detail: `${reminder.text}: ${error.message}`
          });

          await Reminder.updateOne(
            { _id: reminder._id },
            { $set: { emailPending: false } }
          );
        }
      }
    }
  } finally {
    sendingEmails = false;
  }
}

async function tick() {
  await checkDueReminders();
  await sendPendingEmails();
}

function startReminderScheduler() {
  tick();
  const timer = setInterval(tick, 30 * 1000);
  timer.unref?.();
  console.log(
    `[REMINDER] Scheduler started (every 30 seconds). Email: ${emailEnabled() ? "on" : "off"}.`
  );
}

module.exports = {
    formatKarachi,
    parseKarachiLocal,
    getPendingReminders,
    checkDueReminders,
    startReminderScheduler
};