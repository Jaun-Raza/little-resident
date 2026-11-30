const { parseKarachiLocal } = require("./reminderService");

const MIN_MS = 60 * 1000;

function karachiParts(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);

  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}` };
}

const pad = (n) => String(n).padStart(2, "0");

const RELATIVE = /\bin\s+(\d{1,4})\s*(minutes?|mins?|hours?|hrs?|days?)\b/i;
const CLOCK = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b(\d{1,2}):(\d{2})\b/i;
const DAY_WORD = /\b(tomorrow|today|tonight)\b/i;

function parseWhen(text, now = new Date()) {
  const rel = RELATIVE.exec(text);

  if (rel) {
    const n = Number(rel[1]);
    const unit = rel[2].toLowerCase();
    const minutes = unit.startsWith("h") ? n * 60 : unit.startsWith("d") ? n * 1440 : n;
    return new Date(now.getTime() + minutes * MIN_MS);
  }

  const clock = CLOCK.exec(text);
  if (!clock) return null;

  const hour = Number(clock[1] ?? clock[4]);
  const minute = Number(clock[2] ?? clock[5] ?? 0);
  const meridiem = clock[3] ? clock[3].toLowerCase() : null;

  if (minute > 59 || hour > 23) return null;
  if (meridiem && (hour < 1 || hour > 12)) return null;

  let hours;

  if (meridiem) {
    hours = [(hour % 12) + (meridiem === "pm" ? 12 : 0)];
  } else if (hour === 0 || hour >= 13) {
    hours = [hour];
  } else {
    hours = [hour % 12, (hour % 12) + 12];
  }

  const day = (DAY_WORD.exec(text)?.[1] || "").toLowerCase();
  const today = karachiParts(now).date;
  const tomorrow = karachiParts(new Date(now.getTime() + 24 * 60 * MIN_MS)).date;

  const build = (date, h) => parseKarachiLocal(`${date}T${pad(h)}:${pad(minute)}`);

  if (day === "tomorrow") return build(tomorrow, hours[0]);

  const candidates = [];

  for (const date of day ? [today] : [today, tomorrow]) {
    for (const h of hours) {
      const when = build(date, h);
      if (when && when.getTime() > now.getTime() + MIN_MS) candidates.push(when);
    }
  }

  if (!candidates.length && !day) return null;
  if (!candidates.length) return build(today, hours[0]);

  return candidates.sort((a, b) => a - b)[0];
}

const FILLER = new Set([
  "let's", "lets", "let", "us", "do", "make", "it", "its", "it's", "set", "change", "the", "time",
  "to", "at", "send", "sending", "schedule", "scheduled", "reschedule", "move", "for", "please",
  "pls", "update", "now", "then", "instead", "can", "you", "we", "a", "an", "rather", "in", "on",
  "by", "and", "mail", "email", "e-mail", "edit", "go", "with", "this", "that", "just"
]);

function leftoverWords(text) {
  return text
    .replace(RELATIVE, " ")
    .replace(CLOCK, " ")
    .replace(DAY_WORD, " ")
    .toLowerCase()
    .replace(/[^a-z'\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !FILLER.has(w));
}

const CANCEL_EMAIL =
  /^\s*(?:please\s+)?(?:cancel|stop|abort|delete|discard)\s+(?:the\s+|that\s+|my\s+|this\s+)?(?:scheduled\s+)?(?:e-?mail|mail|draft)(?:\s+(?:please|pls|now))?[\s.!]*$/i;

function classifyQuickEmail(text, now = new Date()) {
  const t = typeof text === "string" ? text.trim() : "";

  if (!t || t.length > 80) return null;
  if (CANCEL_EMAIL.test(t)) return { type: "cancel" };

  const when = parseWhen(t, now);
  if (when && leftoverWords(t).length === 0) return { type: "time", when };

  return null;
}

const TIME_HINT =
  /\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|\b\d{1,2}:\d{2}\b|\bin\s+\d+\s*(?:min|minute|minutes|hour|hours|hr|hrs)\b|\btomorrow\b/i;

module.exports = { parseWhen, classifyQuickEmail, TIME_HINT };