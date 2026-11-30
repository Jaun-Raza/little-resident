const DeviceEvent = require("../models/DeviceEvent");
const journal = require("./journal");

const OFFLINE_GAP_MS = 90 * 1000;

const NOTABLE = ["WENT_OFFLINE", "CAME_ONLINE", "REBOOTED", "COMMAND_DELIVERED"];

async function logEvent(type, data = {}) {
  try {
    await DeviceEvent.create({
      type,
      fromState: data.fromState || null,
      toState: data.toState || null,
      details: data.details || "",
      at: data.at || new Date()
    });
  } catch (error) {
    console.error("[DEVICE EVENT ERROR]", error.message);
    return;
  }

  const sleepChange =
    type === "STATE_CHANGED" &&
    (data.fromState === "SLEEPING" || data.toState === "SLEEPING");

  if (NOTABLE.includes(type) || sleepChange) {
    const title = sleepChange
      ? data.toState === "SLEEPING" ? "Body fell asleep" : "Body woke up"
      : `Body event: ${type.toLowerCase().replace(/_/g, " ")}`;

    journal.record("device", title, { detail: data.details || "" });
  }
}                                                                       

async function recordHeartbeatEvents(previous, current, now) {
  if (!previous) {
    await logEvent("FIRST_CONTACT", {
      toState: current.state,
      details: "The body reported to the backend for the first time.",
      at: now
    });
    return;
  }

  const gapMs = now.getTime() - new Date(previous.lastSeenAt).getTime();

  if (gapMs > OFFLINE_GAP_MS) {
    await logEvent("WENT_OFFLINE", {
      fromState: previous.state,
      details: `No heartbeat for ${Math.round(gapMs / 1000)} seconds.`,
      at: new Date(new Date(previous.lastSeenAt).getTime() + OFFLINE_GAP_MS)
    });

    await logEvent("CAME_ONLINE", {
      toState: current.state,
      at: now
    });
  }

  if (current.uptimeSeconds < previous.uptimeSeconds) {
    await logEvent("REBOOTED", {
      toState: current.state,
      details: "Uptime reset, so the body restarted.",
      at: now
    });
  }

  if (previous.state !== current.state) {
    await logEvent("STATE_CHANGED", {
      fromState: previous.state,
      toState: current.state,
      at: now
    });
  }
}

async function getRecentEvents(limit = 20) {
  return DeviceEvent.find().sort({ at: -1 }).limit(limit).lean();
}

async function getLastEntered(state) {
  return DeviceEvent.findOne({ type: "STATE_CHANGED", toState: state })
    .sort({ at: -1 })
    .lean();
}

module.exports = {
  logEvent,
  recordHeartbeatEvents,
  getRecentEvents,
  getLastEntered
};