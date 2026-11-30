const BrainState = require("../models/BrainState");
const DeviceCommand = require("../models/DeviceCommand");
const journal = require("./journal");
const { emailEnabled, sendNotificationEmail } = require("./emailService");

let cache = { asleep: false, resumeAt: null };

const clock = (date) =>
    new Intl.DateTimeFormat("en-PK", {
        timeStyle: "short",
        dateStyle: "medium",
        timeZone: "Asia/Karachi"
    }).format(new Date(date));

function parseWait(message) {
    const m = /try again in\s+((?:\d+h)?(?:\d+m(?!s))?(?:[\d.]+s)?)/i.exec(message || "");
    const text = m?.[1] || "";
    const h = Number(/(\d+)h/.exec(text)?.[1] || 0);
    const min = Number(/(\d+)m(?!s)/.exec(text)?.[1] || 0);
    const s = Number(/([\d.]+)s/.exec(text)?.[1] || 0);
    const ms = h * 3600000 + min * 60000 + s * 1000;
    return Math.min(24 * 3600000, (ms || 30 * 60000) + 60000);
}

async function bodyCommand(type) {
    try {
        await DeviceCommand.create({ type, expiresAt: new Date(Date.now() + 10 * 60 * 1000) });
    } catch (error) {
        console.error("[BRAIN] Could not queue body command:", error.message);
    }
}

async function load() {
    const doc = await BrainState.findOne({ key: "brain" }).lean();
    if (doc?.asleep) cache = { asleep: true, resumeAt: doc.resumeAt };
}

const isAsleep = () => cache.asleep;
const status = () => ({ asleep: cache.asleep, resumeAt: cache.resumeAt });

async function notify(subject, text) {
    if (!emailEnabled() || process.env.EMAIL_BRAIN_STATUS === "false") return;

    try {
        await sendNotificationEmail(subject, text);
        journal.record("email", `Status email sent: ${subject}`);
    } catch (error) {
        console.error("[BRAIN EMAIL ERROR]", error.message);
        journal.record("email", "Status email failed", { status: "failed", detail: error.message });
    }
}

async function sleepFor(waitMs, reason = "Daily token limit reached") {
    const wasAsleep = cache.asleep;
    const resumeAt = new Date(Date.now() + waitMs);
    cache = { asleep: true, resumeAt };

    await BrainState.updateOne(
        { key: "brain" },
        {
            $set: {
                asleep: true,
                resumeAt,
                reason,
                ...(wasAsleep ? {} : { sleptAt: new Date() })
            }
        },
        { upsert: true }
    );

    if (!wasAsleep) {
        console.warn(`[BRAIN] Sleeping until ${clock(resumeAt)}`);
        journal.record("system", "ECHO fell asleep (token limit)", {
            detail: `${reason}. Expected back around ${clock(resumeAt)}.`
        });
        await bodyCommand("SLEEP");
        notify(
            "ECHO fell asleep",
            `ECHO hit the free daily token limit and went to sleep.\nExpected back around ${clock(resumeAt)} (Karachi).\n\nMessages you send meanwhile are queued. Reminders still fire on time.`
        );
    }
}

function noteRateLimit(error) {
    const message = error?.message || "";

    if (error?.status !== 429 || !/tokens per day|TPD/i.test(message)) return false;

    sleepFor(parseWait(message)).catch((e) => console.error("[BRAIN ERROR]", e.message));
    return true;
}

async function checkWake() {
    if (!cache.asleep) return false;
    if (Date.now() < new Date(cache.resumeAt).getTime()) return false;

    cache = { asleep: false, resumeAt: null };
    await BrainState.updateOne({ key: "brain" }, { $set: { asleep: false, resumeAt: null } });

    console.log("[BRAIN] Waking up.");
    journal.record("system", "ECHO woke up", { detail: "Token window has passed. Processing queued messages." });
    await bodyCommand("WAKE");
    notify(
        "ECHO woke up",
        `Her token window has passed and she's awake again.\nQueued messages are being answered now.`
    );
    return true;
}

module.exports = { load, isAsleep, status, sleepFor, noteRateLimit, checkWake };