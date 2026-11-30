const mongoose = require("mongoose");

const deviceEventSchema = new mongoose.Schema({
  deviceId: {
    type: String,
    default: "resident-esp32"
  },
  type: {
    type: String,
    enum: [
      "FIRST_CONTACT",
      "STATE_CHANGED",
      "WENT_OFFLINE",
      "CAME_ONLINE",
      "REBOOTED",
      "COMMAND_DELIVERED"
    ],
    required: true
  },
  fromState: { type: String, default: null },
  toState: { type: String, default: null },
  details: { type: String, default: "" },
  at: { type: Date, required: true }
});

deviceEventSchema.index({ at: -1 });
deviceEventSchema.index({ at: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

module.exports = mongoose.model("DeviceEvent", deviceEventSchema);