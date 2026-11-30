const { getDeviceStatus, describeDeviceStatus } = require("./deviceStatus");

async function getWorldState() {
  let status = { known: false, online: false };

  try {
    status = await getDeviceStatus();
  } catch (error) {
    console.error("[DEVICE STATUS ERROR]", error.message);
  }

  let state = "unknown";

  if (status.known) {
    state = status.online ? status.state : `offline (last known: ${status.lastKnownState})`;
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

module.exports = { getWorldState };