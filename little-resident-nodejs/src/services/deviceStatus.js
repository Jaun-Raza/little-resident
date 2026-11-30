const DeviceState = require("../models/DeviceState");

const ONLINE_THRESHOLD_MS = 90 * 1000;

async function getDeviceStatus() {
  const device = await DeviceState.findOne({ deviceId: "resident-esp32" }).lean();

  if (!device) {
    return { known: false, online: false };
  }

  const ageMs = Date.now() - new Date(device.lastSeenAt).getTime();
  const online = ageMs <= ONLINE_THRESHOLD_MS;

  return {
    known: true,
    online,
    state: online ? device.state : null,
    lastKnownState: device.state,
    lastSeenAt: device.lastSeenAt,
    secondsSinceLastSeen: Math.round(ageMs / 1000),
    uptimeSeconds: device.uptimeSeconds,
    wifiRssi: device.wifiRssi,
    bootCount: device.bootCount,
    firmwareVersion: device.firmwareVersion,
    energy: device.energy ?? null,
    curiosity: device.curiosity ?? null
  };
}

function describeDeviceStatus(status) {
  if (!status.known) {
    return "The physical body has never reported in, so its status is unknown.";
  }

  if (!status.online) {
    return `The physical body is offline. It last checked in ${status.secondsSinceLastSeen} seconds ago, and its last known state was ${status.lastKnownState}. Do not claim it is awake or asleep right now, and do not state energy or curiosity levels.`;
  }

  const awake = status.state === "SLEEPING" ? "asleep" : "awake";
  let text = `The physical body is online and ${awake} (state: ${status.state}). Uptime: ${Math.round(status.uptimeSeconds / 60)} minutes.`;

  if (status.energy != null) {
    text += ` Energy: ${status.energy}/100.`;
  }

  if (status.curiosity != null) {
    text += ` Curiosity: ${status.curiosity}/100.`;
  }

  return text;
}

module.exports = { getDeviceStatus, describeDeviceStatus };